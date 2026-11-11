import { IsString, IsNotEmpty, MaxLength, IsBoolean, ValidateIf, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateSaisonDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @Matches(/^\d{4}-\d{4}$/, { message: 'Le format de saison attendu est AAAA-AAAA.' })
  @IsString({ message: "Le libellé de la saison (year) doit être une chaîne de caractères." })
  @IsNotEmpty({ message: "Le libellé de la saison (year) est obligatoire." })
  @MaxLength(15, { message: "Le libellé de la saison (year) ne doit pas dépasser 15 caractères." })
  year: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean({ message: "Le paramètre isCurrent doit être un booléen." })
  isCurrent?: boolean;
}
