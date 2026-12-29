import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DataSource } from 'typeorm';
import { UserSession } from '../../profile/entities/UserSession';
import { AccountStatus } from '../../user/enum/AccountStatus';
import { isUUID } from 'class-validator';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly dataSource: DataSource) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET!,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: any) {
    if (!isUUID(payload?.sub) || !isUUID(payload?.sid)) throw new UnauthorizedException();
    const session = await this.dataSource.getRepository(UserSession).findOne({
      where: { uuid: payload.sid, userId: payload.sub, isRevoked: false },
      relations: ['user'],
    });
    if (!session || session.expiresAt <= new Date() || !session.user?.isVerified ||
        session.user.status !== AccountStatus.ACTIVE) throw new UnauthorizedException();
    return { uuid: session.user.uuid, email: session.user.email, role: session.user.role, sessionId: session.uuid };
  }
}
