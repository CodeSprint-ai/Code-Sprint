import { Body, Controller, Get, Header, Param, Post, BadRequestException, HttpCode } from '@nestjs/common';
import { Roles } from '../common/decorators/roleDecorater';
import { SocialAnalyticsService } from './social-analytics.service';
import { isProvider } from './social-catalog';

@Controller('analytics/social')
@Roles('ADMIN')
export class SocialAnalyticsController {
  constructor(private readonly service: SocialAnalyticsService) {}
  @Get()
  @Header('Cache-Control','no-store')
  channels(){return this.service.getChannels();}
  @Post(':provider')
  @HttpCode(200)
  @Header('Cache-Control','no-store')
  manual(@Param('provider') provider:string,@Body() body:unknown){
    if(!isProvider(provider))throw new BadRequestException('Unknown analytics channel.');
    return this.service.saveManual(provider,body);
  }
  @Post('github/refresh')
  @HttpCode(200)
  @Header('Cache-Control','no-store')
  sync(){return this.service.refreshGithub();}
}
