import { ArrayMaxSize, IsArray, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class SprintSolutionDto {
  @IsNotEmpty()
  @IsUUID()
  problemId: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(50000)
  code: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^(java|python3?|cpp|c\+\+)$/i)
  language: string;
}

export class FinishSprintDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => SprintSolutionDto)
  solutions?: SprintSolutionDto[];
}
