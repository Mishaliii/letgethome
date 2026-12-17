import { IsBoolean, IsEnum, IsString, MinLength } from 'class-validator';

export class RejectReasonDto {
  @IsString()
  @MinLength(3)
  reason!: string;
}

export class VerifyPropertyDto {
  @IsBoolean()
  verified!: boolean;
}

export class VerifyDocumentDto {
  @IsEnum(['VERIFIED', 'REJECTED'])
  status!: 'VERIFIED' | 'REJECTED';
}
