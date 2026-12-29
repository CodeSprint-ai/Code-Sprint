import { Submission } from '../entities/Submission';
import { sanitizeTestResults } from './sanitize-test-results';
import { AnalysisResult } from '../../ai/post-submission/schema/analysis.schema';

export class SubmissionDto {
  uuid: string;
  userId: string;
  problemId: string;
  sprintSessionId?: string;
  code: string;
  language: string;
  status: string;
  executionTime?: number;
  memoryUsage?: number;
  createdAt: Date;
  problemTitle?: string;
  userName?: string;
  testResults?: any;
  compileOutput?: string;
  aiAnalysis?: AnalysisResult | null;
  finishedAt?: Date;
  timeSpentMs?: number;
  hintsUsedCount?: number;
  attemptNumber?: number;

  static toDto(submission: Submission): SubmissionDto {
    return {
      uuid: submission.uuid,
      userId: submission.user.uuid,
      problemId: submission.problem.uuid,
      sprintSessionId: submission.sprintSession?.uuid,
      code: submission.code,
      language: submission.language,
      status: submission.status,
      executionTime: submission.executionTime,
      memoryUsage: submission.memoryUsage,
      createdAt: submission.createdAt,
      problemTitle: submission.problem?.title,
      userName: submission.user?.name,
      testResults: sanitizeTestResults(submission.testResults),
      compileOutput: submission.problem?.testCases?.every(tc => !tc.isHidden) ? submission.compileOutput : undefined,
      aiAnalysis: submission.aiAnalysis,
      finishedAt: submission.finishedAt,
      timeSpentMs: submission.timeSpentMs,
      hintsUsedCount: submission.hintsUsedCount,
      attemptNumber: submission.attemptNumber,
    };
  }
}
