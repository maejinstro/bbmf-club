import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateMatchDto } from './dto/create-match.dto.js';
import { UpdateMatchDto } from './dto/update-match.dto.js';
import { MatchResponseDto } from './dto/response-match.dto.js';
import { Matchs } from '../entities/Matchs.js';
import { Opponents } from '../entities/Opponents.js';
import { Stadium } from '../entities/Stadium.js';
import { SaisonsService } from '../saisons/saisons.service.js';

@Injectable()
export class MatchsService {
  private readonly ALLOWED_STATUSES = [
    'played',
    'scheduled',
    'in_progress',
    'postponed',
    'cancelled',
  ];

  constructor(
    @InjectRepository(Matchs)
    private readonly matchsRepository: Repository<Matchs>,

    @InjectRepository(Opponents)
    private readonly opponentsRepository: Repository<Opponents>,

    @InjectRepository(Stadium)
    private readonly stadiumRepository: Repository<Stadium>,

    private readonly saisonsService: SaisonsService,
  ) {}

  private validateRole(userRole: string): void {

    const allowedRoles = ['admin', 'coach', 'staff', 'coach_player'];

    if (!userRole || !allowedRoles.includes(userRole)) {
      throw new ForbiddenException("Rôle utilisateur non spécifié ou non autorisé.");
    }
  }

  private parseAndValidateDate(dateStr: string): Date {

    const parsedDate = new Date(dateStr);

    if (isNaN(parsedDate.getTime())) {
      throw new BadRequestException("La date du match est invalide.");
    }

    const matchRegex = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

    const match = dateStr.match(matchRegex);

    if (!match) {
      throw new BadRequestException("Format de date et heure invalide.");
    }

    const [_, y, m, d, h, min, s] = match.map(Number);

    if (
      parsedDate.getFullYear() !== y ||
      parsedDate.getMonth() + 1 !== m ||
      parsedDate.getDate() !== d ||
      parsedDate.getHours() !== h ||
      parsedDate.getMinutes() !== min ||
      parsedDate.getSeconds() !== s
    ) {
      throw new BadRequestException("La date ou l'heure locale spécifiée n'existe pas.");
    }

    return parsedDate;
  }

  private validateStatusAndScores(status: string, scoreClub: number | null | undefined, scoreOpp: number | null | undefined): void {
    if (!this.ALLOWED_STATUSES.includes(status)) {
      throw new BadRequestException(
        `Le statut '${status}' est invalide. Les statuts autorisés sont : ${this.ALLOWED_STATUSES.join(', ')}`,
      );
    }

    if (['scheduled', 'postponed', 'cancelled'].includes(status)) {
      if ((scoreClub !== null && scoreClub !== undefined) || (scoreOpp !== null && scoreOpp !== undefined)) {
        throw new BadRequestException(`Le statut '${status}' ne doit pas avoir de scores renseignés.`);
      }

    } else if (status === 'played') {
      if (scoreClub === null || scoreClub === undefined || scoreOpp === null || scoreOpp === undefined) {
        throw new BadRequestException(`Le statut 'played' exige que les deux scores soient renseignés.`);
      }

    } else if (status === 'in_progress') {

      const hasClub = scoreClub !== null && scoreClub !== undefined;

      const hasOpp = scoreOpp !== null && scoreOpp !== undefined;

      if (hasClub !== hasOpp) {
        throw new BadRequestException(`Le statut 'in_progress' exige soit deux scores renseignés, soit aucun score.`);
      }
    }
  }

  async create(createMatchDto: CreateMatchDto, userRole: string): Promise<MatchResponseDto> {
    this.validateRole(userRole);

    const seasonId = createMatchDto.idSaison;

    const opponentId = createMatchDto.idOpp;

    const stadiumId = createMatchDto.idStadium;

    const status = createMatchDto.matchStatus;

    this.validateStatusAndScores(status, createMatchDto.scoreClub, createMatchDto.scoreOpp);

    const season = await this.saisonsService.verifySeasonAccess(seasonId, userRole);

    const opponent = await this.opponentsRepository.findOneBy({ idOpp: opponentId });

    if (!opponent) {
      throw new NotFoundException(`Adversaire avec l'ID ${opponentId} introuvable.`);
    }

    const stadium = await this.stadiumRepository.findOneBy({ idStadium: stadiumId });

    if (!stadium) {
      throw new NotFoundException(`Stade avec l'ID ${stadiumId} introuvable.`);
    }

    const validDate = this.parseAndValidateDate(createMatchDto.dateM);

    const matchEntity = this.matchsRepository.create({
      dateM: validDate,
      scoreClub: createMatchDto.scoreClub ?? null,
      scoreOpp: createMatchDto.scoreOpp ?? null,
      matchStatus: status,
      competition: createMatchDto.competition ?? 'league',
      homeAway: createMatchDto.homeAway,
      idSaison: season,
      idOpp: opponent,
      idStadium: stadium,
    });

    try {
      const savedMatch = await this.matchsRepository.save(matchEntity);

      const fullMatch = await this.matchsRepository.findOne({
        where: { idMatch: savedMatch.idMatch },
        relations: { idSaison: true, idOpp: true, idStadium: true },
      });

      if (!fullMatch) {
        throw new NotFoundException("Match non trouvé après enregistrement.");
      }

      return this.formatMatchResponse(fullMatch);

    } 
    
    catch (error: any) {
      if (error instanceof BadRequestException || error instanceof NotFoundException || error instanceof ForbiddenException || error instanceof ConflictException) {
        throw error;
      }

      if (error?.code === '23503') {
        throw new BadRequestException("Une référence spécifiée (saison, adversaire ou stade) est invalide.");
      }

      if (error?.code === '23505') {
        throw new ConflictException("Un match similaire existe déjà dans la base de données.");
      }

      if (error?.code === '23514') {
        throw new BadRequestException("Les données du match ne respectent pas les règles métier. Vérifiez le statut, les scores et le lieu.");
      }

      throw new InternalServerErrorException("Erreur lors de la sauvegarde du match.");
    }
  }

  async findAll(seasonId: number, status?: string): Promise<MatchResponseDto[]> {
    if (status !== undefined) {
      if (typeof status !== 'string' || status.trim() === '' || !this.ALLOWED_STATUSES.includes(status)) {
        throw new BadRequestException(`Le statut '${status}' est invalide. Les statuts autorisés sont : ${this.ALLOWED_STATUSES.join(', ')}`);
      }
    }

    const query = this.matchsRepository
      .createQueryBuilder('match')
      .leftJoinAndSelect('match.idSaison', 'saison')
      .leftJoinAndSelect('match.idOpp', 'opponent')
      .leftJoinAndSelect('match.idStadium', 'stadium')
      .where('saison.idSaison = :seasonId', { seasonId });

    if (status) {
      query.andWhere('match.matchStatus = :status', { status });
    }

    query.orderBy('match.dateM', 'DESC');

    const matchs = await query.getMany();

    return matchs.map((match) => this.formatMatchResponse(match));
  }

  async findPublicMatches() {
    const matches = await this.matchsRepository
      .createQueryBuilder('match')
      .leftJoinAndSelect('match.idSaison', 'season')
      .leftJoinAndSelect('match.idOpp', 'opponent')
      .leftJoinAndSelect('match.idStadium', 'stadium')
      .orderBy('match.dateM', 'ASC')
      .getMany();

    return matches.map((match) => {
      const opponent = match.idOpp?.name ?? 'Adversaire';
      const home = match.homeAway === 'home';

      return {
        idMatch: match.idMatch,
        date: new Date(match.dateM).toISOString(),
        homeTeam: home ? 'BMF Bruxelles' : opponent,
        awayTeam: home ? opponent : 'BMF Bruxelles',
        venue: match.idStadium?.name ?? null,
        address: match.idStadium
          ? [match.idStadium.street, match.idStadium.town].filter(Boolean).join(', ')
          : null,
        homeAway: match.homeAway,
        status: match.matchStatus,
        homeScore:
          match.matchStatus === 'played' && match.scoreClub !== null && match.scoreOpp !== null
            ? (home ? match.scoreClub : match.scoreOpp)
            : null,
        awayScore:
          match.matchStatus === 'played' && match.scoreClub !== null && match.scoreOpp !== null
            ? (home ? match.scoreOpp : match.scoreClub)
            : null,
        season: match.idSaison?.year ?? null,
      };
    });
  }

  async findOne(id: number, userRole: string): Promise<MatchResponseDto> {
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      throw new BadRequestException("Identifiant de match invalide ou trop grand.");
    }

    const match = await this.matchsRepository.findOne({
      where: { idMatch: id },
      relations: { idSaison: true, idOpp: true, idStadium: true },
    });

    if (!match) {
      throw new NotFoundException(`Match ${id} introuvable.`);
    }

    await this.saisonsService.verifySeasonAccess(match.idSaison.idSaison, userRole);

    return this.formatMatchResponse(match);
  }

  async update(id: number, updateMatchDto: UpdateMatchDto, userRole: string): Promise<MatchResponseDto> {
    this.validateRole(userRole);

    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      throw new BadRequestException("Identifiant de match invalide ou trop grand.");
    }

    if (Object.keys(updateMatchDto).length === 0) {
      throw new BadRequestException("Requête PATCH vide non autorisée.");
    }

    return this.matchsRepository.manager.transaction(async manager => {

    //  verrou sur le match

    const locked = await manager.findOne(Matchs, { where: { idMatch: id }, lock: { mode: 'pessimistic_write' } });

    // Ce verrou vise à éviter que plusieurs modifications concurrentes écrasent les décisions prises sur le même match.

    if (!locked) throw new NotFoundException(`Match ${id} introuvable.`);

    // interdit ensuite de repasser un match déjà joué vers un autre statut

    if (locked.matchStatus === 'played' && updateMatchDto.matchStatus !== undefined && updateMatchDto.matchStatus !== 'played') {
      throw new ForbiddenException('Un match joué ne peut plus être rouvert.');
    }

    const match = await manager.getRepository(Matchs).findOne({
      where: { idMatch: id },
      relations: { idSaison: true, idOpp: true, idStadium: true },
    });

    if (!match) {
      throw new NotFoundException(`Match ${id} introuvable.`);
    }

    await this.saisonsService.verifySeasonAccess(match.idSaison.idSaison, userRole);

    if (updateMatchDto.idSaison !== undefined) {
      if (updateMatchDto.idSaison === null) {
        throw new BadRequestException("L'identifiant de la saison ne peut pas être nul.");
      }

      if (updateMatchDto.idSaison !== match.idSaison.idSaison) {
        throw new BadRequestException("Le déplacement d'un match vers une autre saison n'est pas autorisé pour préserver l'intégrité de l'historique.");
      }
    }

    if (updateMatchDto.dateM !== undefined) {
      if (updateMatchDto.dateM === null) {
        throw new BadRequestException("La date du match ne peut pas être nulle.");
      }

      match.dateM = this.parseAndValidateDate(updateMatchDto.dateM);
    }

    if (updateMatchDto.competition != null) {
      match.competition = updateMatchDto.competition;
    }

    if (updateMatchDto.homeAway !== undefined) {
      if (updateMatchDto.homeAway === null) {
        throw new BadRequestException("La localisation ne peut pas être nulle.");
      }

      match.homeAway = updateMatchDto.homeAway;
    }

    if (updateMatchDto.matchStatus !== undefined) {
      if (updateMatchDto.matchStatus === null) {
        throw new BadRequestException("Le statut ne peut pas être nul.");
      }

      match.matchStatus = updateMatchDto.matchStatus;
    }

    if (updateMatchDto.idOpp !== undefined) {
      if (updateMatchDto.idOpp === null) {
        throw new BadRequestException("L'identifiant de l'adversaire ne peut pas être nul.");
      }

      const opponent = await this.opponentsRepository.findOneBy({ idOpp: updateMatchDto.idOpp });

      if (!opponent) {
        throw new NotFoundException(`Adversaire ${updateMatchDto.idOpp} introuvable.`);
      }
      match.idOpp = opponent;
    }

    if (updateMatchDto.idStadium !== undefined) {
      if (updateMatchDto.idStadium === null) {
        throw new BadRequestException("L'identifiant du stade ne peut pas être nul.");
      }

      const stadium = await this.stadiumRepository.findOneBy({ idStadium: updateMatchDto.idStadium });

      if (!stadium) {
        throw new NotFoundException(`Stade ${updateMatchDto.idStadium} introuvable.`);
      }

      match.idStadium = stadium;
    }

    if (updateMatchDto.scoreClub !== undefined) {
      match.scoreClub = updateMatchDto.scoreClub;
    }

    if (updateMatchDto.scoreOpp !== undefined) {
      match.scoreOpp = updateMatchDto.scoreOpp;
    }

    this.validateStatusAndScores(match.matchStatus, match.scoreClub, match.scoreOpp);

    try {
      const savedMatch = await manager.getRepository(Matchs).save(match);

      const fullMatch = await manager.getRepository(Matchs).findOne({
        where: { idMatch: savedMatch.idMatch },
        relations: { idSaison: true, idOpp: true, idStadium: true },
      });

      if (!fullMatch) {
        throw new NotFoundException("Match non trouvé après modification.");
      }

      return this.formatMatchResponse(fullMatch);
    } 
    
    catch (error: any) {
      if (error instanceof BadRequestException || error instanceof NotFoundException || error instanceof ForbiddenException || error instanceof ConflictException) {
        throw error;
      }

      if (error?.code === '23503') {
        throw new BadRequestException("Une référence spécifiée (saison, adversaire ou stade) est invalide.");
      }

      if (error?.code === '23505') {
        throw new ConflictException("Un conflit est survenu lors de la modification du match.");
      }

      if (error?.code === '23514') {
        throw new BadRequestException("Les données du match ne respectent pas les règles métier. Vérifiez le statut, les scores et le lieu.");
      }

      throw new InternalServerErrorException("Erreur lors de la modification du match.");
    }
    });
  }

  remove(_id: number) {
    throw new ForbiddenException("La suppression des matchs est définitivement désactivée.");
  }

  private formatMatchResponse(match: Matchs): MatchResponseDto {

    const dateObj = new Date(match.dateM);

    const localString = isNaN(dateObj.getTime()) ? '' : new Intl.DateTimeFormat('sv-SE', {
          timeZone: 'Europe/Brussels',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(dateObj).replace(' ', 'T');

    return {
      idMatch: match.idMatch,
      date: localString,
      seasonId: match.idSaison?.idSaison,
      opponentId: match.idOpp?.idOpp,
      opponent: match.idOpp?.name ?? '',
      stadiumId: match.idStadium?.idStadium,
      stadium: match.idStadium?.name ?? '',
      location: match.homeAway ?? '',
      scoreClub: match.scoreClub,
      scoreOpp: match.scoreOpp,
      status: match.matchStatus,
      competition: match.competition ?? 'league',
      result: this.calculateResult(match),
    };
  }

  private calculateResult(match: Matchs): 'victoire' | 'nul' | 'défaite' | null {
    if (match.matchStatus !== 'played' || match.scoreClub === null || match.scoreOpp === null) {
      return null;
    }

    if (match.scoreClub > match.scoreOpp) {
      return 'victoire';

    } else if (match.scoreClub === match.scoreOpp) {
      return 'nul';

    } else {
      return 'défaite';
    }
  }
}
