import { AnalyticsModule } from './analytics/analytics.module';
import { UsageModule } from './usage/usage.module';
import { EngagementModule } from './engagement/engagement.module';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { postgresConnectionOptions } from './common/database/postgres-connection';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user/entities/user.model';
import { ProblemModule } from './problem/problem.module';
import { SubmissionModule } from './submission/submission.module';
import { SprintModule } from './sprint/sprint.module';
import { ProfileModule } from './profile/profile.module';
import { ContestModule } from './contest/contest.module';
import { CloudinaryModule } from './common/cloudinary';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from './auth/guard/role.guard';
import { JwtAuthGuard } from './auth/guard/jwt.guard';
import { BullModule } from '@nestjs/bull';
import { SubmissionProcessor } from './submission/processor/submissionProcessor';
import { RedisModule } from './common/redis/redis.module';
import { PostSubmissionModule } from './ai/post-submission/post-submission.module';
import { HintModule } from './ai/hints/hint.module';
import { RoadmapModule } from './roadmap/roadmap.module';

@Module({
  imports: [
    UsageModule,
    EngagementModule,
    AnalyticsModule,
    ConfigModule.forRoot({
      isGlobal: true, // Makes env available globally
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        ...postgresConnectionOptions(
          configService.get<string>('DATABASE_URL'),
          configService.get<string>('NODE_ENV'),
        ),
        autoLoadEntities: true,
        synchronize: false, // Disabled - using migrations instead
        migrationsRun: true, // Auto-run migrations on startup
        migrations: ['dist/migrations/*.js'],
      }),
      inject: [ConfigService],
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        redis: {
          host: configService.get<string>('REDIS_HOST'),
          port: parseInt(configService.get<string>('REDIS_PORT') || '6379'),
          password: configService.get<string>('REDIS_PASSWORD'),
        },
      }),
    }),
    BullModule.registerQueue({ name: 'submissions' }),
    AuthModule,
    UserModule,
    ProblemModule,
    SubmissionModule,
    SprintModule,
    ProfileModule,
    ContestModule,
    CloudinaryModule,
    RedisModule,
    PostSubmissionModule,
    HintModule,
    RoadmapModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard, //, // First: always check JWT
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard, // Then: always check roles if @Roles() is present
    },
  ],
})
export class AppModule { }
