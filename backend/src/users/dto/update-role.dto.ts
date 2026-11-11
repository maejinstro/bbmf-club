import { IsIn } from 'class-validator';

export const USER_ROLES = ['admin', 'coach', 'coach_player', 'staff', 'player'] as const; // as const rend le tableau et ses valeurs non modifiables au niveau du typage TypeScript
export type UserRole = typeof USER_ROLES[number]; // construit automatiquement une union TypeScript

export class UpdateRoleDto {
  @IsIn(USER_ROLES, { message: 'Rôle invalide.' })
  role!: UserRole;
}
