import { IsDefined, IsIn } from 'class-validator';

export class UpdateMyAvailabilityDto {
  @IsDefined({ message: 'Le statut est obligatoire.' })
  @IsIn(['available', 'absent'], {
    message: "Le statut doit être l'une des valeurs suivantes : 'available', 'absent'.",
  })
  status!: string;
}