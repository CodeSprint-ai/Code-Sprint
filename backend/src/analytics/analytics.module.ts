import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { SocialAnalyticsController } from './social-analytics.controller';
import { SocialAnalyticsService } from './social-analytics.service';

@Module({ controllers: [AnalyticsController, SocialAnalyticsController], providers: [AnalyticsService, SocialAnalyticsService] })
export class AnalyticsModule {}
