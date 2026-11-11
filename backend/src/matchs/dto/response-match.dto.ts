export interface MatchResponseDto {
  idMatch: number;
  date: string;
  seasonId: number;
  opponentId: number;
  opponent: string;
  stadiumId: number;
  stadium: string;
  location: string;
  scoreClub: number | null;
  scoreOpp: number | null;
  status: string;
  result: 'victoire' | 'nul' | 'défaite' | null;
}