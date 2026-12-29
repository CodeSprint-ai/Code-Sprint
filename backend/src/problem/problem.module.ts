import { Module } from '@nestjs/common';
import { ProblemService } from './problem.service';
import { ProblemController } from './problem.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Problem } from './entities/Problem';
import { TestCase } from './entities/TestCase';
import { UserModule } from '../user/user.module';
import { JudgeModule } from '../judge/judge.module';
import { CommonModule } from '../common/common.module';
import { RateLimiterGuard } from '../auth/guards/rate-limiter.guard';

@Module({
  providers: [ProblemService, RateLimiterGuard],
  controllers: [ProblemController],
  imports: [TypeOrmModule.forFeature([Problem, TestCase]), UserModule, JudgeModule, CommonModule],
})
export class ProblemModule {}
