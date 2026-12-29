// submission.service.ts
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Submission } from './entities/Submission';
import { Repository } from 'typeorm';
import { Problem } from '../problem/entities/Problem';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { SubmissionCommand } from './command/SubmissionCommand';
import { SubmissionStatus } from './enum/SubmissionStatus';
import { SprintSession } from '../sprint/entities/SprintSession';
import { SprintStatus } from '../sprint/enum/SprintStatus';
import { isUUID } from 'class-validator';
import { RoleEnum } from '../user/enum/RoleEnum';
import { SubmissionDto } from './dto/SubmissionDto';
import { GetSubmissionsQueryDto } from './dto/GetSubmissionsQueryDto';

type SubmissionViewer = { uuid: string; role: string };

@Injectable()
export class SubmissionService {
  constructor(
    @InjectRepository(Submission) private repo: Repository<Submission>,
    @InjectRepository(Problem) private problemRepo: Repository<Problem>,
    @InjectQueue('submissions') private submissionQueue: Queue
  ) { }

  async createSubmission(command: SubmissionCommand, user: any) {
    const problem = command.problemUuid ? await this.problemRepo.findOne({ where: { uuid: command.problemUuid }, relations: ['testCases'] })
      : await this.problemRepo.findOne({ where: { slug: command.slug }, relations: ['testCases'] });

    if (!problem) throw new NotFoundException('Problem not found');

    const submission = this.repo.create({
      user,
      problem,
      code: command.code,
      language: command.language,
      status: SubmissionStatus.PENDING,
      timeSpentMs: command.timeSpentMs,
    });

    // Link to sprint session if submitting during an active sprint
    if (command.sprintSessionId) {
      const sprint = await this.repo.manager.findOne(SprintSession, {
        where: { uuid: command.sprintSessionId, user: { uuid: user.uuid }, status: SprintStatus.ACTIVE },
        relations: ['sprintProblems', 'sprintProblems.problem'],
      });
      if (!sprint || !sprint.sprintProblems?.some(item => item.problem?.uuid === problem.uuid)) {
        throw new BadRequestException('Invalid sprint or problem for this user');
      }
      submission.sprintSession = sprint;
    }

    await this.repo.save(submission);

    // enqueue
    await this.submissionQueue.add('process', { submissionId: submission.uuid, userId: user.id }, { attempts: 3, backoff: 2000 });

    // mark queued
    submission.status = SubmissionStatus.QUEUED;
    await this.repo.save(submission);

    return submission;
  }

  async getSubmissionsByUuid(submissionUuid: string, viewer: SubmissionViewer): Promise<SubmissionDto> {
    const scope = this.ownerScope(viewer);
    this.requireUuid(submissionUuid, 'submission ID');
    const submissions = await this.repo.findOne({
      where: { uuid: submissionUuid, ...scope },
    });
    if (!submissions) throw new NotFoundException('Submission not found');
    return SubmissionDto.toDto(submissions);
  }

  // get submissions by problem UUID
  async getSubmissionsByProblemUuid(problemUuid: string, viewer: SubmissionViewer): Promise<SubmissionDto[]> {
    const scope = this.ownerScope(viewer);
    this.requireUuid(problemUuid, 'problem ID');
    const submissions = await this.repo.find({
      where: { problem: { uuid: problemUuid }, ...scope },
      order: { createdAt: 'DESC' },
    });
    return submissions.map(SubmissionDto.toDto);
  }

  // get submissions by problem UUID
  async getSubmissionsByUserUuid(userUuid: string, viewer: SubmissionViewer): Promise<SubmissionDto[]> {
    this.assertViewer(viewer);
    this.requireUuid(userUuid, 'user ID');
    if (viewer.role !== RoleEnum.ADMIN && viewer.uuid !== userUuid) throw new ForbiddenException();
    const submissions = await this.repo.find({
      where: { user: { uuid: userUuid } },
      order: { createdAt: 'DESC' },
    });
    return submissions.map(SubmissionDto.toDto);
  }

  // Validate at the service boundary as well as in the HTTP auth guard.
  // TypeORM may omit undefined filters, so never construct a scope without
  // a valid caller UUID (including administrators) and a recognized role.
  private assertViewer(viewer: SubmissionViewer): void {
    if (!viewer || typeof viewer.uuid !== 'string' || !isUUID(viewer.uuid) ||
        (viewer.role !== RoleEnum.USER && viewer.role !== RoleEnum.ADMIN)) {
      throw new ForbiddenException('Valid authenticated user identity required');
    }
  }

  private requireUuid(value: unknown, field: string): void {
    if (typeof value !== 'string' || !isUUID(value)) {
      throw new BadRequestException(`Invalid ${field}`);
    }
  }

  private ownerScope(viewer: SubmissionViewer) {
    this.assertViewer(viewer);
    return viewer.role === RoleEnum.ADMIN ? {} : { user: { uuid: viewer.uuid } };
  }

  /**
   * Get paginated submissions with filters
   * Supports filtering by status, search (problem title or user name), date range, and userId
   */
  async getSubmissionsPaginated(
    query: GetSubmissionsQueryDto,
    requestingUser: SubmissionViewer
  ): Promise<{
    data: SubmissionDto[];
    meta: {
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    };
  }> {
    this.assertViewer(requestingUser);
    const {
      page = 1,
      pageSize = 10,
      status,
      search,
      userId,
      fromDate,
      toDate,
    } = query;

    if (userId !== undefined) this.requireUuid(userId, 'user ID filter');
    if (requestingUser.role !== RoleEnum.ADMIN && userId && userId !== requestingUser.uuid) {
      throw new ForbiddenException();
    }

    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // Build query builder
    const queryBuilder = this.repo
      .createQueryBuilder('submission')
      .leftJoinAndSelect('submission.user', 'user')
      .leftJoinAndSelect('submission.problem', 'problem')
      .orderBy('submission.createdAt', 'DESC');

    // A client-provided filter must never override the authenticated owner's scope.
    if (requestingUser.role !== RoleEnum.ADMIN) {
      queryBuilder.andWhere('user.uuid = :requestingUserId', {
        requestingUserId: requestingUser.uuid,
      });
    } else if (userId) {
      queryBuilder.andWhere('user.uuid = :userId', { userId });
    }

    // Apply status filter
    if (status) {
      queryBuilder.andWhere('submission.status = :status', { status });
    }

    // Apply search filter (problem title or user name)
    if (search) {
      queryBuilder.andWhere(
        '(problem.title ILIKE :search OR user.name ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    // Apply date range filters
    if (fromDate) {
      queryBuilder.andWhere('submission.createdAt >= :fromDate', {
        fromDate: new Date(fromDate),
      });
    }
    if (toDate) {
      queryBuilder.andWhere('submission.createdAt <= :toDate', {
        toDate: new Date(toDate),
      });
    }

    // Get total count before pagination
    const total = await queryBuilder.getCount();

    // Apply pagination
    const submissions = await queryBuilder.skip(skip).take(take).getMany();

    // Calculate total pages
    const totalPages = Math.ceil(total / pageSize);

    return {
      data: submissions.map(SubmissionDto.toDto),
      meta: {
        total,
        page,
        pageSize,
        totalPages,
      },
    };
  }
}
