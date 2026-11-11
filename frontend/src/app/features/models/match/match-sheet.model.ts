export type AvailabilityStatus = 'pending' | 'available' | 'absent' | 'injured' | 'suspended';
export interface PlayerStatistics {
  playtime: number;
  playerGoals: number;
  playerAssists: number;
  cYellow: number;
  cRed: number;
  injury: boolean;
  playerNote: number | null;
  mvpRank: number | null;
}
export interface MatchSheetPlayer {
  idUser: number;
  username?: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  status: AvailabilityStatus;
  statistics: PlayerStatistics | null;
  availabilityComment?: string | null;
  presenceSource?: 'historique' | 'utilisateur' | 'encadrement' | null;
  modifiedByUserId?: number | null;
  lockedByTrainer?: boolean;
  availabilityUpdatedAt?: string | null;
  canEditAvailability: boolean;
  canEditStatistics: boolean;
}
export interface MatchSheet {
  matchId: number;
  matchStatus: string;
  selfDeadline: string;
  players: MatchSheetPlayer[];
}
