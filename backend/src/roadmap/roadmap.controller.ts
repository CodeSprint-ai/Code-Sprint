import { Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RoadmapService } from './roadmap.service';

@Controller('roadmap')
export class RoadmapController {
    constructor(private readonly roadmapService: RoadmapService) { }

    @UseGuards(AuthGuard('jwt'))
    @Get(':userUuid')
    async getRoadmap(@Param('userUuid', ParseUUIDPipe) userUuid: string, @Req() req: { user: { uuid: string } }) {
        if (req.user.uuid !== userUuid) throw new ForbiddenException();
        return this.roadmapService.getRoadmapForUser(req.user.uuid);
    }
}
