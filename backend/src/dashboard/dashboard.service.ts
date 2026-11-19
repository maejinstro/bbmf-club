import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Matchs } from '../entities/Matchs.js';
import { MatchSheets } from '../entities/MatchSheets.js';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Matchs)
    private readonly matchRepository: Repository<Matchs>,
    @InjectRepository(MatchSheets)
    private readonly matchSheetsRepository: Repository<MatchSheets>,
  ) {}

  private formatDateToLocal(dateInput: Date | string | null | undefined): string {
    if (!dateInput) return '';
    const dateObj = new Date(dateInput);
    if (isNaN(dateObj.getTime())) return '';
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Europe/Brussels',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(dateObj).replace(' ', 'T');
  }

  private parseLocation(homeAwayValue?: string | null): 'home' | 'away' | null {
    if (!homeAwayValue) return null;
    const value = homeAwayValue.toLowerCase().trim();
    if (value === 'home') return 'home';
    if (value === 'away') return 'away';
    return null;
  }

  async getTeamStats(seasonId: number) {
    if (!seasonId || !Number.isSafeInteger(Number(seasonId)) || Number(seasonId) <= 0 || Number(seasonId) > 2147483647) {
      throw new BadRequestException("L'identifiant de saison est invalide ou trop grand.");
    }

    const allMatches = await this.matchRepository
      .createQueryBuilder('match')
      .leftJoinAndSelect('match.idOpp', 'opp')
      .where('match.idSaison = :seasonId', { seasonId })
      .orderBy('match.dateM', 'DESC')
      .getMany();

    const validMatches = allMatches.filter((match) => {
      const isPlayed = match.matchStatus?.toLowerCase() === 'played';
      const hasScores =
        match.scoreClub !== null &&
        match.scoreClub !== undefined &&
        match.scoreOpp !== null &&
        match.scoreOpp !== undefined;
      return isPlayed && hasScores;
    });

    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;

    let cupMatchesPlayed = 0;

    validMatches.forEach((match) => {
      if (match.competition === 'cup') {
        cupMatchesPlayed += 1;
        return;
      }
      const gf = Number(match.scoreClub);
      const ga = Number(match.scoreOpp);
      goalsFor += gf;
      goalsAgainst += ga;

      if (gf > ga) wins += 1;
      else if (gf === ga) draws += 1;
      else losses += 1;
    });

    const matchesPlayed = validMatches.length - cupMatchesPlayed;
    const points = wins * 3 + draws * 1;
    const goalDifference = goalsFor - goalsAgainst;

    const recentMatches = validMatches.slice(0, 5);

    const lastMatches = recentMatches.map((match) => {
      const gf = Number(match.scoreClub);
      const ga = Number(match.scoreOpp);
      let result: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf === ga ? 'D' : 'L';

      return {
        id: match.idMatch,
        date: this.formatDateToLocal(match.dateM),
        opponent: match.idOpp?.name || 'Inconnu',
        location: this.parseLocation(match.homeAway),
        teamScore: gf,
        opponentScore: ga,
        result,
      };
    });

    return {
      seasonId,
      matchesPlayed,
      cupMatchesPlayed,
      wins,
      draws,
      losses,
      points,
      goalsFor,
      goalsAgainst,
      goalDifference,
      lastMatches,
    };
  }

  async getPlayerStats(userId: number, seasonId: number) {
    if (!userId || !Number.isSafeInteger(Number(userId)) || Number(userId) <= 0 || Number(userId) > 2147483647) {
      throw new BadRequestException("L'identifiant utilisateur est invalide ou trop grand.");
    }
    if (!seasonId || !Number.isSafeInteger(Number(seasonId)) || Number(seasonId) <= 0 || Number(seasonId) > 2147483647) {
      throw new BadRequestException("L'identifiant de saison est invalide ou trop grand.");
    }

    const queryResults = await this.matchSheetsRepository
      .createQueryBuilder('sheet')
      .innerJoin('matchs', 'match', 'match.id_match = sheet.id_match')
      .leftJoin('opponents', 'opp', 'opp.id_opp = match.id_opp')
      .select([
        'sheet.idUser AS "idUser"',
        'sheet.idMatch AS "idMatch"',
        'sheet.playtime AS "playtime"',
        'sheet.playerGoals AS "playerGoals"',
        'sheet.playerAssists AS "playerAssists"',
        'sheet.playerNote AS "playerNote"',
        'match.idMatch AS "matchId"',
        'match.dateM AS "dateM"',
        'match.matchStatus AS "matchStatus"',
        'match.scoreClub AS "scoreClub"',
        'match.scoreOpp AS "scoreOpp"',
        'match.homeAway AS "homeAway"',
        'match.idSaison AS "seasonId"',
        'opp.name AS "opponentName"',
      ])
      .where('sheet.idUser = :userId', { userId })
      .andWhere('match.idSaison = :seasonId', { seasonId })
      .orderBy('match.dateM', 'DESC')
      .addOrderBy('sheet.idMatch', 'DESC')
      .getRawMany();

    const validRows = queryResults.filter((row) => {
      const isPlayed = row.matchStatus?.toLowerCase() === 'played';
      const hasScores =
        row.scoreClub !== null &&
        row.scoreClub !== undefined &&
        row.scoreOpp !== null &&
        row.scoreOpp !== undefined;
      return isPlayed && hasScores;
    });

    let matchesPlayed = 0;
    let minutes = 0;
    let goals = 0;
    let assists = 0;
    let totalNotes = 0;
    let notesCount = 0;

    const matchHistory = validRows.map((row) => {
      const playtime = Number(row.playtime || 0);
      const playerGoals = Number(row.playerGoals || 0);
      const playerAssists = Number(row.playerAssists || 0);
      const playerNote =
        row.playerNote !== null && row.playerNote !== undefined
          ? Number(row.playerNote)
          : null;

      if (playtime > 0) {
        matchesPlayed += 1;
        minutes += playtime;
        goals += playerGoals;
        assists += playerAssists;

        if (playerNote !== null && !isNaN(playerNote)) {
          totalNotes += playerNote;
          notesCount += 1;
        }
      }

      const gf = Number(row.scoreClub);
      const ga = Number(row.scoreOpp);
      let result: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf === ga ? 'D' : 'L';

      return {
        idMatch: row.matchId,
        date: this.formatDateToLocal(row.dateM),
        opponent: row.opponentName || 'Inconnu',
        location: this.parseLocation(row.homeAway),
        result,
        playtime,
        goals: playerGoals,
        assists: playerAssists,
        note: playerNote,
      };
    });

    const averageNote =
      notesCount > 0 ? Number((totalNotes / notesCount).toFixed(2)) : null;

    return {
      seasonId,
      matchesPlayed,
      minutes,
      goals,
      assists,
      averageNote,
      matchHistory,
    };
  }
}