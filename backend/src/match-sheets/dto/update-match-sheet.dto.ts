import { PartialType } from '@nestjs/swagger';
import { CreateMatchSheetDto } from './create-match-sheet.dto.js';

export class UpdateMatchSheetDto extends PartialType(CreateMatchSheetDto) {}
