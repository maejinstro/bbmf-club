import { Injectable, BadRequestException, ForbiddenException, NotFoundException, InternalServerErrorException,ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Saisons } from '../entities/Saisons.js';
import { CreateSaisonDto } from './dto/create-saison.dto.js';
import { UpdateSaisonDto } from './dto/update-saison.dto.js';

@Injectable()
export class SaisonsService {
  constructor(
    @InjectRepository(Saisons)
    private readonly saisonsRepository: Repository<Saisons>,
  ) {}

  public validateSeasonId(seasonIdRaw: string | number): number {
    if (seasonIdRaw === undefined || seasonIdRaw === null || seasonIdRaw === '') {
      throw new BadRequestException("L'identifiant de saison est requis.");
    }

    const seasonId = Number(seasonIdRaw);

    if (isNaN(seasonId) || !Number.isSafeInteger(seasonId) || seasonId <= 0 || seasonId > 2147483647) {
      throw new BadRequestException("L'identifiant de saison doit être un entier strictement positif.");
    }

    return seasonId;
  }

  async verifySeasonAccess(seasonIdRaw: string | number, userRole?: string): Promise<Saisons> {
    const allowedRoles = ['admin', 'coach', 'staff', 'coach_player', 'player'];
    
    if (!userRole || !allowedRoles.includes(userRole)) {
      throw new ForbiddenException("Rôle utilisateur non spécifié ou non autorisé.");
    }

    const seasonId = this.validateSeasonId(seasonIdRaw);

    const currentSeason = await this.saisonsRepository.findOne({
      where: { isCurrent: true },
    });

    if (!currentSeason) {
      throw new InternalServerErrorException("Aucune saison courante n'est configurée dans le système.");
    }

    const targetSeason = await this.saisonsRepository.findOne({
      where: { idSaison: seasonId },
    });

    const isPlayer = userRole === 'player';
    const isCurrent = currentSeason.idSaison === seasonId;

    if (isPlayer && !isCurrent) {
      throw new ForbiddenException("Les joueurs ne sont autorisés à consulter que la saison courante.");
    }

    if (!targetSeason) {
      if (userRole === 'admin') {
        throw new NotFoundException("La saison demandée n'existe pas.");
      }
      throw new ForbiddenException("Accès non autorisé à cette saison.");
    }

    return targetSeason;
  }

  async create(createSaisonDto: CreateSaisonDto, userRole?: string) {
    if (!userRole || !['admin', 'coach', 'staff', 'coach_player'].includes(userRole)) {
      throw new ForbiddenException("Création de saison réservée à l'encadrement.");
    }

    const year = createSaisonDto?.year;
    if (!year || typeof year !== 'string' || year.trim() === '') {
      throw new BadRequestException("Le libellé de la saison (year) est obligatoire.");
    }
    if (year.trim().length > 15) {
      throw new BadRequestException("Le libellé de la saison (year) ne doit pas dépasser 15 caractères.");
    }

    // Exigence d'un véritable booléen strict (refus de null ou de types non booléens)
    if (createSaisonDto.isCurrent !== undefined && typeof createSaisonDto.isCurrent !== 'boolean') {
      throw new BadRequestException("Le paramètre isCurrent doit être un booléen strict.");
    }
    const isCurrent = Boolean(createSaisonDto.isCurrent);
    if (!/^\d{4}-\d{4}$/.test(year.trim())) {
      throw new BadRequestException('Le format de saison attendu est AAAA-AAAA.');
    }

    // Si la nouvelle saison doit être courante, les anciennes saisons courantes sont d'abord désactivées. Puis la nouvelle est enregistrée.
    try {
      return await this.saisonsRepository.manager.transaction(async transactionalEntityManager => {
        await transactionalEntityManager.query('SELECT pg_advisory_xact_lock(716204, 2)');
        if (isCurrent) {
          await transactionalEntityManager.update(Saisons, { isCurrent: true }, { isCurrent: false });
        }

        const newSeason = transactionalEntityManager.create(Saisons, {
          year: year.trim(),
          isCurrent,
        });

        return await transactionalEntityManager.save(Saisons, newSeason);
      });


    } catch (error: any) {
      if (error instanceof BadRequestException || error instanceof ForbiddenException) {
        throw error;
      }
      if (error?.code === '23505') {
        throw new ConflictException("Une saison avec ce libellé existe déjà.");
      }
      throw new InternalServerErrorException("Erreur lors de la création de la saison.");
    }
  }

  async findAllSaisons(userRole?: string) {
    const allowedRoles = ['admin', 'coach', 'staff', 'coach_player', 'player'];

    if (!userRole || !allowedRoles.includes(userRole)) {
      throw new ForbiddenException("Rôle utilisateur non spécifié ou non autorisé.");
    }

    if (userRole === 'player') {
      const currentSeason = await this.saisonsRepository.findOne({
        where: { isCurrent: true },
      });

      if (!currentSeason) {
        throw new InternalServerErrorException("Aucune saison courante n'est configurée dans le système.");
      }

      return [currentSeason];
    }

    return await this.saisonsRepository.find();
  }

  async findOneSaison(id: number, userRole?: string) {
    const seasonId = this.validateSeasonId(id);

    return await this.verifySeasonAccess(seasonId, userRole);
  }

  async update(id: number, updateSaisonDto: UpdateSaisonDto, userRole?: string) {
    if (!userRole || !['admin', 'coach', 'staff', 'coach_player'].includes(userRole)) {
      throw new ForbiddenException("Modification de saison réservée à l'encadrement.");
    }

    if (!updateSaisonDto || !Object.values(updateSaisonDto).some(value => value !== undefined)) {
      throw new BadRequestException("Requête vide non autorisée.");
    }

    const seasonId = this.validateSeasonId(id);

    const season = await this.saisonsRepository.findOne({ where: { idSaison: seasonId } });

    if (!season) {
      throw new NotFoundException("La saison demandée n'existe pas.");
    }

    const { year, isCurrent } = updateSaisonDto;

    if (year !== undefined) {
      if (typeof year !== 'string' || year.trim() === '') {
        throw new BadRequestException("Le libellé de la saison ne peut pas être vide.");
      }

      if (year.trim().length > 15) {
        throw new BadRequestException("Le libellé de la saison ne doit pas dépasser 15 caractères.");
      }

      season.year = year.trim();
      if (!/^\d{4}-\d{4}$/.test(season.year)) {
        throw new BadRequestException('Le format de saison attendu est AAAA-AAAA.');
      }
    }

    if (isCurrent !== undefined && typeof isCurrent !== 'boolean') {
      throw new BadRequestException("Le paramètre doit être un booléen strict.");
    }

    try {
      return await this.saisonsRepository.manager.transaction(async transactionalEntityManager => {
        await transactionalEntityManager.query('SELECT pg_advisory_xact_lock(716204, 2)');

        const season = await transactionalEntityManager.findOne(Saisons, { 
          where: { idSaison: seasonId } 
        });

        if (!season) 
          throw new NotFoundException("La saison demandée n'existe pas.");

        if (year !== undefined) 
          season.year = year.trim();

        if (isCurrent === true) {
          await transactionalEntityManager.update(
            Saisons, 
            { isCurrent: true }, 
            { isCurrent: false }
          );
          
          season.isCurrent = true;

        } else if (isCurrent === false) {
          if (season.isCurrent) {
            throw new BadRequestException("Impossible de désactiver la saison courante sans en désigner une autre.");
          }

          season.isCurrent = false;
        }

        return await transactionalEntityManager.save(Saisons, season);
      });
    } 
    
    catch (error: any) {
      if (error instanceof BadRequestException || error instanceof NotFoundException || error instanceof ForbiddenException) {
        throw error;
      }

      if (error?.code === '23505') {
        throw new ConflictException("Une saison avec ce libellé existe déjà.");
      }
      
      throw new InternalServerErrorException("Erreur lors de la modification de la saison.");
    }
  }
}
