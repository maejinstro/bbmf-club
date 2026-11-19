export interface MatchModel {
  idMatch: number;
  date: string;
  seasonId: number;
  opponentId: number;
  opponent: string;
  stadiumId: number;
  stadium: string;
  location: string;
  competition?: 'league' | 'cup';
  scoreClub: number | null;
  scoreOpp: number | null;
  status: string;
  result: 'victoire' | 'nul' | 'défaite' | null;
}

export interface PublicMatchModel {
  idMatch: number;
  date: string;
  homeTeam: string;
  awayTeam: string;
  venue: string | null;
  address: string | null;
  homeAway: string | null;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  season: string | null;
}

export interface CreateMatchPayload {
  dateM: string;
  idSaison: number;
  idOpp: number;
  idStadium: number;
  homeAway: string;
  competition?: 'league' | 'cup';
  matchStatus: string;
  scoreClub?: number | null;
  scoreOpp?: number | null;
}

export interface UpdateMatchPayload {
  dateM?: string;
  idSaison?: number;
  idOpp?: number;
  idStadium?: number;
  homeAway?: string;
  matchStatus?: string;
  scoreClub?: number | null;
  scoreOpp?: number | null;
}
