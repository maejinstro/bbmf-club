export function matchDateLabel(value: string, withTime = true): string {
  // The API returns the club's local Brussels date without an offset.
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!parts) return 'Date non renseignée';
  return `${parts[3]}/${parts[2]}/${parts[1]}` + (withTime ? ` à ${parts[4]} h ${parts[5]}` : '');
}
export function locationLabel(value: string | null): string {
  return value === 'home' ? 'Domicile' : value === 'away' ? 'Extérieur' : 'Non renseigné';
}
export function resultLabel(value: string | null): string {
  return ({ W: 'Victoire', D: 'Nul', L: 'Défaite', victoire: 'Victoire', nul: 'Nul', 'défaite': 'Défaite' } as Record<string, string>)[value ?? ''] ?? '—';
}
export function statusLabel(value: string): string {
  return ({ scheduled: 'Planifié', in_progress: 'En cours', played: 'Joué', postponed: 'Reporté', cancelled: 'Annulé' } as Record<string, string>)[value] ?? 'Non renseigné';
}
export function roleLabel(value: string): string {
  return ({ admin: 'Administrateur', coach: 'Entraîneur', coach_player: 'Entraîneur-joueur', staff: 'Encadrement', player: 'Joueur' } as Record<string, string>)[value] ?? 'Membre';
}

export function userDisplayName(user: { firstName?: string | null; lastName?: string | null; username?: string | null; idUser: number }): string {
  return [user.firstName?.trim(), user.lastName?.trim()].filter(Boolean).join(' ') || user.username?.trim() || `Joueur #${user.idUser}`;
}

export function validSeasonId(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}
