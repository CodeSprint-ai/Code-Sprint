// create-submission.dto.ts
import { IsNotEmpty, IsOptional, IsString, IsUUID, IsInt, Min, MaxLength, Matches } from 'class-validator';

export class SubmissionCommand {
  @IsOptional()
  @IsUUID()
  problemUuid?: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(50000)
  code: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^(java|python3?|cpp|c\+\+)$/i)
  language: string; // e.g. 'python', 'cpp', 'c++'

  @IsOptional()
  @IsInt()
  @Min(0)
  timeSpentMs?: number;

  @IsOptional()
  @IsUUID()
  sprintSessionId?: string;
}
