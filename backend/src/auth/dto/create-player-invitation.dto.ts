import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreatePlayerInvitationDto {
  @ApiProperty({ example: 'joueur@example.org' })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ example: 'joueur-01' })
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  username: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  lastName?: string;

  @ApiPropertyOptional({ enum: ['goalkeeper', 'defender', 'winger', 'pivot'] })
  @IsOptional()
  @IsString()
  @IsIn(['goalkeeper', 'defender', 'winger', 'pivot'])
  position?: string;
}
