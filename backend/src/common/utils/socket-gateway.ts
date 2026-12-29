import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { UserSession } from '../../profile/entities/UserSession';
import { AccountStatus } from '../../user/enum/AccountStatus';
import { isUUID } from 'class-validator';

@WebSocketGateway({ cors: { origin: ['http://localhost:3000', 'https://code-sprint.com'] } })
export class SubmissionGateway {
  constructor(private readonly jwtService: JwtService, private readonly dataSource: DataSource) {}
  @WebSocketServer() server: Server;

  async handleConnection(socket: Socket) {
    const token = socket.handshake.auth?.token;
    try {
      if (typeof token !== 'string') throw new Error('No token');
      const payload = this.jwtService.verify(token, {
        secret: process.env.JWT_ACCESS_SECRET,
        algorithms: ['HS256'],
      });
      if (!isUUID(payload.sub) || !isUUID(payload.sid)) throw new Error('Invalid session');
      const session = await this.dataSource.getRepository(UserSession).findOne({
        where: { uuid: payload.sid, userId: payload.sub, isRevoked: false },
        relations: ['user'],
      });
      if (!session || session.expiresAt <= new Date() || !session.user?.isVerified ||
          session.user.status !== AccountStatus.ACTIVE) throw new Error('Inactive session');
      await socket.join(`user_${session.userId}`);
      const expiresInMs = Math.max(0, Math.min(payload.exp * 1000, session.expiresAt.getTime()) - Date.now());
      const timer = setTimeout(() => socket.disconnect(true), expiresInMs);
      socket.once('disconnect', () => clearTimeout(timer));
    } catch {
      socket.disconnect(true);
    }
  }

  sendSubmissionUpdate(userId: string, update: any) {
    this.server.to(`user_${userId}`).emit('submission.update', update);
  }
}
