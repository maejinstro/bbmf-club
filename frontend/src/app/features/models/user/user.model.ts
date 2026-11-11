import type { UserRole } from "../auth/auth.model";

export interface PlayerProfile {
  idUser: number;
  username: string;
  role: UserRole;
  email: string;
  firstName: string | null;
  lastName: string | null;
  birthdate: string | null;
  position: string | null;
  phone: string | null;
}

export interface UpdatePlayerDto {
  firstName?: string | null;
  lastName?: string | null;
  birthdate?: string | null;
  position?: string | null;
  phone?: string | null;
}