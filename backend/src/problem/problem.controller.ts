import { Public } from '../common/decorators/publicDecorator';
import { PublicProblemsQueryDto } from './dto/PublicProblemsQueryDto';
import { UsePipes, ValidationPipe } from '@nestjs/common';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ProblemService } from './problem.service';
import { ProblemDto } from './dto/ProblemDto';
import { CreateProblemCommand } from './command/ProblemCommand';
import { BulkCreateProblemCommand } from './command/BulkCreateProblemCommand';
import { UpdateProblemCommand } from './command/UpdateProblemCommand';
import { GetProblemsQueryDto } from './dto/GetProblemsQueryDto';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { ResponseWrapper } from '../common/dtos/ResponseWrapper';
import { Roles } from 'src/common/decorators/roleDecorater';
import { RateLimit, RateLimiterGuard } from '../auth/guards/rate-limiter.guard';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

class RunDemoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50000)
  code: string;

  @IsString()
  @Matches(/^(java|python3?|cpp|c\+\+)$/i)
  language: string;
}

@ApiTags('problems')
@Controller('problems')
export class ProblemController {
  constructor(private readonly problemService: ProblemService) { }

  @Public()
  @Get('public')
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
  publicCatalog(@Query() query: PublicProblemsQueryDto) {
    return this.problemService.getPublicCatalog(query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiResponse({
    status: 201,
    description: 'The problem has been successfully created.',
    type: ProblemDto,
  })
  async create(
    @Body() createProblemCommand: CreateProblemCommand,
    @Req() req: Request,
  ): Promise<ReturnType<typeof ResponseWrapper.success>> {
    const createdProblem =
      await this.problemService.create(createProblemCommand);
    return ResponseWrapper.success(
      createdProblem,
      'Problem created successfully',
    );
  }

  @Post('/bulk')
  @HttpCode(HttpStatus.CREATED)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiResponse({
    status: 201,
    description: 'The problems have been successfully created.',
    type: [ProblemDto],
  })
  async createBulk(
    @Body() bulkCreateProblemCommand: BulkCreateProblemCommand,
  ): Promise<ReturnType<typeof ResponseWrapper.success>> {
    const createdProblems =
      await this.problemService.createBulk(bulkCreateProblemCommand);
    return ResponseWrapper.success(
      createdProblems,
      'Problems created successfully',
    );
  }

  @Get()
  @ApiResponse({
    status: 200,
    description: 'Returns a paginated list of problems with filters.',
  })
  async findAll(
    @Query() query: GetProblemsQueryDto,
  ) {
    // If no query parameters provided, return all problems (backward compatibility)
    const hasQueryParams = Object.keys(query).length > 0;
    
    if (hasQueryParams) {
      const result = await this.problemService.getProblemsPaginated(query);
      return result;
    } else {
      const problems = await this.problemService.findAll();
      return ResponseWrapper.success(problems, 'Problems fetched successfully');
    }
  }

  // @Get(':slug')
  // @ApiResponse({
  //   status: 200,
  //   description: 'Returns a single problem by slug.',
  //   type: ProblemDto,
  // })
  // @ApiResponse({
  //   status: 404,
  //   description: 'Problem not found.',
  // })
  // async findOneBySlug(
  //   @Param('slug') slug: string,
  // ): Promise<ReturnType<typeof ResponseWrapper.success>> {
  //   const problem = await this.problemService.findOneBySlug(slug);
  //   return ResponseWrapper.success(problem, 'Problem fetched successfully');
  // }


  @Get(':uuid')
  @ApiResponse({
    status: 200,
    description: 'Returns a single problem by slug.',
    type: ProblemDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Problem not found.',
  })
  async findOneByUuid(
    @Param('uuid') uuid: string,
  ): Promise<ReturnType<typeof ResponseWrapper.success>> {
    const problem = await this.problemService.findOneByUuid(uuid);
    return ResponseWrapper.success(ProblemDto.toDto(problem), 'Problem fetched successfully');
  }

  @Post(':uuid/run-demo')
  @UseGuards(RateLimiterGuard)
  @RateLimit({ maxAttempts: 5, windowSeconds: 60, keyGenerator: (req: any) => `run-demo:${req.user.uuid}` })
  @HttpCode(HttpStatus.OK)
  @ApiResponse({
    status: 200,
    description: 'Runs code against a problem immediately (for landing page demo).',
  })
  async runDemo(
    @Param('uuid', ParseUUIDPipe) uuid: string,
    @Body() body: RunDemoDto
  ) {
    if (!body.code || !body.language) {
      throw new BadRequestException('Code and language are required');
    }
    const result = await this.problemService.runDemo(uuid, body.code, body.language);
    return ResponseWrapper.success(result, 'Demo execution completed');
  }


  @Post('/update')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 200,
    description: 'The problem has been successfully updated.',
    type: ProblemDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Problem not found.',
  })
  async update(
    @Body() updateProblemCommand: UpdateProblemCommand,
  ): Promise<ReturnType<typeof ResponseWrapper.success>> {
    const updatedProblem =
      await this.problemService.update(updateProblemCommand);
    return ResponseWrapper.success(
      updatedProblem,
      'Problem updated successfully',
    );
  }

  @Delete(':uuid')
  @Roles('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiResponse({
    status: 204,
    description: 'The problem has been successfully deleted.',
  })
  @ApiResponse({
    status: 404,
    description: 'Problem not found.',
  })
  async remove(
    @Param('uuid', ParseUUIDPipe) uuid: string,
  ): Promise<ReturnType<typeof ResponseWrapper.success>> {
    await this.problemService.remove(uuid);
    return ResponseWrapper.success(null, 'Problem deleted successfully');
  }
}
