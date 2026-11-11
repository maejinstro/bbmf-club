import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    example: 'joueurtest01',
  })
  @IsNotEmpty()
  @IsString()
  username: string;

  @ApiProperty({
    example: 'Test1234!',
  })
  @IsString()
  @IsNotEmpty()
  password: string;
}

// Sous-classe pour typer proprement l'objet user dans la réponse du login

export class UserLoginResponseDto {
  @ApiProperty({ example: 1 })
  idUser: number;

  @ApiProperty({ example: 'joueurtest01' })
  username: string;
}

export class LoginResponse {
  @ApiProperty({ type: UserLoginResponseDto })
  user: UserLoginResponseDto;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken: string;
}

export class ProfilResponse {
  @ApiProperty({ example: 1 })
  idUser: number;

  @ApiProperty({ example: 'joueurtest01' })
  username: string;

  @ApiProperty({ example: 'player' })
  role: string;

  @ApiProperty({ example: 'joueurtest01@example.com', required: false })
  email?: string;
}