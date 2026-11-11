import { PartialType } from '@nestjs/swagger';
import { CreateSaisonDto } from './create-saison.dto.js';

export class UpdateSaisonDto extends PartialType(CreateSaisonDto, {
  skipNullProperties: false,
}) {}
