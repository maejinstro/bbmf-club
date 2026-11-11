import { IsBoolean, IsDefined, IsInt, IsNumber, Max, Min, ValidateIf } from 'class-validator';

export class UpdatePlayerStatisticsDto {
  @IsDefined()
  @IsInt()
  @Min(0)
  @Max(90)
  playtime!: number;

  @IsDefined()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  playerGoals!: number;

  @IsDefined() 
  @IsInt() 
  @Min(0) 
  @Max(2147483647)
  playerAssists!: number;

  @IsDefined() 
  @IsInt() 
  @Min(0) 
  @Max(2)
  cYellow!: number;

  @IsDefined() 
  @IsInt() 
  @Min(0) 
  @Max(1)
  cRed!: number;

  @IsDefined() 
  @IsBoolean()
  injury!: boolean;

  @ValidateIf((_object, value) => value !== null)
  @IsDefined() 
  @IsNumber({ maxDecimalPlaces: 2 }) 
  @Min(0) 
  @Max(5)
  playerNote!: number | null;

  @ValidateIf((_object, value) => value !== null)
  @IsDefined() 
  @IsInt() 
  @Min(1) 
  @Max(3)
  mvpRank!: number | null;
}
