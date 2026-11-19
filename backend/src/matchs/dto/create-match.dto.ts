import { IsNotEmpty, IsInt, IsPositive, IsString, IsIn, IsOptional, IsDateString, Min, Max, Matches } from 'class-validator';

export class CreateMatchDto {
  @IsOptional()
  @IsIn(['league', 'cup'])
  competition?: 'league' | 'cup';

  @IsNotEmpty({ message: "La date du match est obligatoire." })
  @IsDateString({ strict: true }, { message: "La date du match doit être au format valide (ISO)." })
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, {
    message: "La date du match doit contenir une date et une heure au format AAAA-MM-JJTHH:mm:ss.",
  })
  dateM!: string;

  @IsNotEmpty({ message: "L'identifiant de la saison est obligatoire." })
  @IsInt({ message: "L'identifiant de la saison doit être un nombre entier." })
  @IsPositive({ message: "L'identifiant de la saison doit être un entier positif." })
  @Max(2147483647, { message: "L'identifiant de la saison est trop grand." })
  idSaison!: number;

  @IsNotEmpty({ message: "L'identifiant de l'adversaire est obligatoire." })
  @IsInt({ message: "L'identifiant de l'adversaire doit être un nombre entier." })
  @IsPositive({ message: "L'identifiant de l'adversaire doit être un entier positif." })
  @Max(2147483647, { message: "L'identifiant de l'adversaire est trop grand." })
  idOpp!: number;

  @IsNotEmpty({ message: "L'identifiant du stade est obligatoire." })
  @IsInt({ message: "L'identifiant du stade doit être un nombre entier." })
  @IsPositive({ message: "L'identifiant du stade doit être un entier positif." })
  @Max(2147483647, { message: "L'identifiant du stade est trop grand." })
  idStadium!: number;

  @IsNotEmpty({ message: "La localisation (domicile/extérieur) est obligatoire." })
  @IsString()
  @IsIn(['home', 'away'], {
    message: "La localisation doit être l'une des valeurs suivantes : 'home', 'away'."
  })
  homeAway!: string;

  @IsNotEmpty({ message: "Le statut du match est obligatoire." })
  @IsString()
  @IsIn(['scheduled', 'in_progress', 'played', 'postponed', 'cancelled'], {
    message: "Le statut du match doit être l'une des valeurs suivantes : 'scheduled', 'in_progress', 'played', 'postponed', 'cancelled'."
  })
  matchStatus!: string;

  @IsOptional()
  @IsInt({ message: "Le score du club doit être un nombre entier." })
  @Min(0, { message: "Le score du club ne peut pas être négatif." })
  @Max(2147483647, { message: "Le score du club est trop grand." })
  scoreClub?: number | null;

  @IsOptional()
  @IsInt({ message: "Le score de l'adversaire doit être un nombre entier." })
  @Min(0, { message: "Le score de l'adversaire ne peut pas être négatif." })
  @Max(2147483647, { message: "Le score de l'adversaire est trop grand." })
  scoreOpp?: number | null;
}