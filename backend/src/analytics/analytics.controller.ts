import { Body, Controller, Get, Header, Headers, HttpCode, Post } from '@nestjs/common';
import { Roles } from '../common/decorators/roleDecorater';
import { Public } from '../common/decorators/publicDecorator';
import { isAnalyticsEvent } from './analytics-events';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Public()
  @Post('event')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async event(@Body() body: unknown, @Headers('origin') origin?: string) {
    // No authorization header, cookie, session ID, IP or body fields are retained.
    // Consent and source are untrusted counters, not user identity or business truth.
    if (origin !== 'https://code-sprint.com' &&
      !(process.env.NODE_ENV !== 'production' && origin === 'http://localhost:3000')) {
      return { recorded: false };
    }
    if (!isAnalyticsEvent(body)) return { recorded: false };
    return { recorded: await this.analytics.record(body) };
  }

  @Get('summary')
  @Roles('ADMIN')
  @Header('Cache-Control', 'no-store')
  summary() {
    return this.analytics.summary();
  }
}
