import { Injectable, BadRequestException, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, QueryFailedError } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { MatchSheets } from '../entities/MatchSheets.js';
import { Matchs } from '../entities/Matchs.js';
import { Users } from '../entities/Users.js';
import { SaisonsService } from '../saisons/saisons.service.js';
import { UpdateMyAvailabilityDto } from './dto/update-my-availability.dto.js';
import { UpdatePlayerAvailabilityDto } from './dto/update-player-availability.dto.js';
import { UpdatePlayerStatisticsDto } from './dto/update-player-statistics.dto.js';

@Injectable()
export class MatchSheetsService {
  private readonly managementRoles = ['coach', 'coach_player', 'staff', 'admin'];

  constructor(
    @InjectRepository(MatchSheets) private readonly matchSheetsRepository: Repository<MatchSheets>,
    @InjectRepository(Matchs) private readonly matchsRepository: Repository<Matchs>,
    @InjectRepository(Users) private readonly usersRepository: Repository<Users>,
    private readonly saisonsService: SaisonsService,
  ) {}

  private validateId(id: number): void {
    if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
      throw new BadRequestException('Identifiant invalide ou trop grand.');
    }
  }

  private requireManagement(role: string): void {
    if (!this.managementRoles.includes(role)) {
      throw new ForbiddenException('Action réservée à l’encadrement.');
    }
  }

  private hasStatistics(sheet: MatchSheets): boolean {
    return sheet.playtime !== 0 || sheet.playerGoals !== 0 || sheet.playerAssists !== 0 ||
      sheet.cYellow !== 0 || sheet.cRed !== 0 || sheet.injury ||
      sheet.playerNote !== null || sheet.mvpRank !== null;
  }

  private statistics(sheet?: MatchSheets) {
    return {
      playtime: sheet?.playtime ?? 0,
      playerGoals: sheet?.playerGoals ?? 0,
      playerAssists: sheet?.playerAssists ?? 0,
      cYellow: sheet?.cYellow ?? 0,
      cRed: sheet?.cRed ?? 0,
      injury: sheet?.injury ?? false,
      playerNote: sheet?.playerNote == null ? null : Number(sheet.playerNote),
      mvpRank: sheet?.mvpRank ?? null,
    };
  }

  async findByMatch(matchId: number, idUser: number, role: string) {

    this.validateId(matchId);

    this.validateId(idUser);

    if (role !== 'player') this.requireManagement(role);

    const match = await this.matchsRepository.findOne({
      where: { idMatch: matchId }, relations: { idSaison: true },
    });

    if (!match) throw new NotFoundException(`Match ${matchId} introuvable.`);

    await this.saisonsService.verifySeasonAccess(match.idSaison.idSaison, role);

    const players = await this.usersRepository.find({
      where: role === 'player' ? { idUser } : { role: In(['player', 'coach_player']) },
      select: { idUser: true, username: true, firstName: true, lastName: true, role: true },
      order: { lastName: 'ASC', firstName: 'ASC' },
    });

    const sheets = await this.matchSheetsRepository.find({
      where: role === 'player' ? { idMatch: matchId, idUser } : { idMatch: matchId },
    });

    const byPlayer = new Map(sheets.map(sheet => [sheet.idUser, sheet]));

    const deadline = new Date(match.dateM).getTime() - 24 * 60 * 60 * 1000;

    const management = this.managementRoles.includes(role);

    const matchStartsAt = new Date(match.dateM).getTime();
    const canManage = management && match.matchStatus === 'scheduled' && Number.isFinite(matchStartsAt) && Date.now() < matchStartsAt;

    return {
      matchId,
      matchStatus: match.matchStatus,
      selfDeadline: new Date(deadline).toISOString(),
      players: players.map(player => {

        const sheet = byPlayer.get(player.idUser);

        const protectedSheet = !!sheet && (sheet.lockedByTrainer || ['injured', 'suspended'].includes(sheet.availabilityStatus) || this.hasStatistics(sheet));

        return {
          idUser: player.idUser,
          username: player.username,
          firstName: player.firstName,
          lastName: player.lastName,
          role: player.role,
          status: sheet?.availabilityStatus ?? 'pending',
          statistics: sheet ? this.statistics(sheet) : null,
          availabilityComment: sheet?.availabilityComment ?? null,
          presenceSource: sheet?.presenceSource ?? null,
          modifiedByUserId: sheet?.modifiedByUserId ?? null,
          lockedByTrainer: sheet?.lockedByTrainer ?? false,
          availabilityUpdatedAt: sheet?.availabilityUpdatedAt ?? null,
          canEditAvailability: canManage || (role === 'player' && player.idUser === idUser &&
            match.matchStatus === 'scheduled' && Date.now() < deadline && !protectedSheet),
          canEditStatistics: management && match.matchStatus === 'played' && sheet?.availabilityStatus === 'available',
        };
      }),
    };
  }

  private async write<T>(matchId: number, playerId: number, role: string,
    action: (manager: EntityManager, match: Matchs, sheet: MatchSheets | null) => Promise<T>): Promise<T> {

    this.validateId(matchId);

    this.validateId(playerId);

    try {
      return await this.matchSheetsRepository.manager.transaction(async manager => {

        // Même verrou que le changement de statut du match : aucune écriture après sa clôture.

        const match = await manager.findOne(Matchs, {
          where: { idMatch: matchId }, lock: { mode: 'pessimistic_write' },
        });

        if (!match) throw new NotFoundException(`Match ${matchId} introuvable.`);
        const withSeason = await manager.findOne(Matchs, {
          where: { idMatch: matchId }, relations: { idSaison: true },
        });

        if (!withSeason) throw new NotFoundException('Match introuvable.');
        await this.saisonsService.verifySeasonAccess(withSeason.idSaison.idSaison, role);

        const player = await manager.findOneBy(Users, { idUser: playerId });

        if (!player || !['player', 'coach_player'].includes(player.role)) {
          throw new BadRequestException('Le joueur doit avoir le rôle player ou coach_player.');
        }

        const sheet = await manager.findOne(MatchSheets, {
          where: { idMatch: matchId, idUser: playerId }, lock: { mode: 'pessimistic_write' },
        });

        return action(manager, match, sheet);
      });
    } 
    
    catch (error: unknown) {
      if (error instanceof QueryFailedError) {

        const code = (error.driverError as { code?: string }).code;

        if (code === '23514' || code === '23502' || code === '22003') {
          throw new BadRequestException('Ces valeurs ne respectent pas les contraintes de la feuille de match.');
        }

        if (code === '23505' || code === '23503') {
          throw new ConflictException('La feuille ou le joueur a changé. Rechargez le match.');
        }
      }

      throw error;
    }
  }

  async updateMyAvailability(matchId: number, dto: UpdateMyAvailabilityDto, idUser: number, role: string) {

    // coach_player utilise ses droits d’encadrement, y compris pour lui-même.

    if (role === 'coach_player') 
    return this.updatePlayerAvailability(matchId, idUser, dto, role, idUser);

    if (role !== 'player') 
      throw new ForbiddenException('Action réservée aux joueurs.');

    if (!dto || !['available', 'absent'].includes(dto.status)) 
      throw new BadRequestException('Statut invalide.');

    return this.write(matchId, idUser, role, async (manager, match, sheet) => {

      const deadline = new Date(match.dateM).getTime() - 24 * 60 * 60 * 1000;

      if (match.matchStatus !== 'scheduled' || !Number.isFinite(deadline) || Date.now() >= deadline) {
        throw new ForbiddenException('Confirmation fermée : uniquement avant les 24 heures précédant un match planifié.');
      }

      if (sheet && (['injured', 'suspended'].includes(sheet.availabilityStatus) || this.hasStatistics(sheet))) {
        throw new ForbiddenException('Cette feuille doit être corrigée par l’encadrement.');
      }

      if (sheet?.lockedByTrainer) {
        throw new ForbiddenException('Un entraîneur a verrouillé cette réponse. Contactez l’encadrement pour tout changement.');
      }
      await this.saveAvailability(manager, matchId, idUser, dto.status, sheet, 'utilisateur', idUser, null, false);

      return { matchId, idUser, status: dto.status };
    });
  }

  private async saveAvailability(
    manager: EntityManager,
    matchId: number,
    idUser: number,
    status: string,
    sheet: MatchSheets | null,
    source: 'utilisateur' | 'encadrement',
    modifiedByUserId: number,
    comment: string | null,
    lockedByTrainer: boolean,
  ) {
    if (sheet) {
      if (status === sheet.availabilityStatus) return;
      if (status !== sheet.availabilityStatus && this.hasStatistics(sheet)) {
        throw new ConflictException('Une feuille contenant des statistiques ne peut pas changer de présence.');
      }

      await manager.update(MatchSheets, { idMatch: matchId, idUser }, {
        availabilityStatus: status,
        availabilityComment: comment,
        modifiedByUserId,
        presenceSource: source,
        lockedByTrainer,
        availabilityUpdatedAt: new Date(),
      });
    } 
    
    else {
      await manager.insert(MatchSheets, {
        idMatch: matchId, idUser, availabilityStatus: status,
        availabilityComment: comment, modifiedByUserId, presenceSource: source,
        lockedByTrainer, availabilityUpdatedAt: new Date(),
      });
    }
  }

  async updatePlayerAvailability(matchId: number, playerId: number, dto: UpdatePlayerAvailabilityDto, role: string, actorId: number) {
    this.requireManagement(role);
    if (!dto || !['available', 'absent', 'injured', 'suspended'].includes(dto.status)) 
      throw new BadRequestException('Statut invalide.');

    return this.write(matchId, playerId, role, async (manager, match, sheet) => {
      const matchStartsAt = new Date(match.dateM).getTime();
      if (match.matchStatus !== 'scheduled' || !Number.isFinite(matchStartsAt) || Date.now() >= matchStartsAt) {
        throw new ForbiddenException('Une présence ne peut plus être modifiée après le début du match.');
      }

      const comment = dto.comment?.trim() || null;
      if (sheet && dto.status !== sheet.availabilityStatus && !comment) {
        throw new BadRequestException('Un commentaire est obligatoire lorsqu’un entraîneur remplace une réponse.');
      }

      await this.saveAvailability(manager, matchId, playerId, dto.status, sheet, 'encadrement',
        actorId, comment, true);

      return { matchId, idUser: playerId, status: dto.status };
    });
  }

  async updatePlayerStatistics(matchId: number, playerId: number, dto: UpdatePlayerStatisticsDto, role: string) {

    this.requireManagement(role);

    return this.write(matchId, playerId, role, async (manager, match, sheet) => {
      if (match.matchStatus !== 'played') throw new ForbiddenException('Les statistiques se saisissent après le passage du match à joué.');
      if (!sheet || sheet.availabilityStatus !== 'available') {
        throw new ConflictException('La présence devait être confirmée avant la clôture du match.');
      }

      if (dto.playtime === 0 && (dto.playerGoals !== 0 || dto.playerAssists !== 0 || dto.cYellow !== 0 ||
        dto.cRed !== 0 || dto.injury || dto.playerNote !== null || dto.mvpRank !== null)) {
        throw new BadRequestException('Sans temps de jeu, les compteurs doivent être à zéro, sans blessure, note ni rang MVP.');
      }

      if (dto.mvpRank !== null && dto.playerNote === null) {
        throw new BadRequestException('Un rang MVP exige une note.');
      }

      await manager.update(MatchSheets, { idMatch: matchId, idUser: playerId }, {
        playtime: dto.playtime, playerGoals: dto.playerGoals, playerAssists: dto.playerAssists,
        cYellow: dto.cYellow, cRed: dto.cRed, injury: dto.injury,
        playerNote: dto.playerNote === null ? null : dto.playerNote.toFixed(2), mvpRank: dto.mvpRank,
      });
      
      return { matchId, idUser: playerId, statistics: dto };
    });
  }
}
