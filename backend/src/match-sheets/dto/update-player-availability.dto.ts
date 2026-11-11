import { IsDefined, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdatePlayerAvailabilityDto {
  @IsDefined()
  @IsIn(['available', 'absent', 'injured', 'suspended'])
  status!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string | null;
}
