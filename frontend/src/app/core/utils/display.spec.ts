import { describe, it, expect } from 'vitest';
import { userDisplayName, validSeasonId } from './display';
describe('User names', () => {
  it('uses a complete name when present', () => expect(userDisplayName({ idUser: 1, firstName: ' Jean ', lastName: 'Test', username: 'jt' })).toBe('Jean Test'));
  it('falls back to username', () => expect(userDisplayName({ idUser: 1, firstName: '', lastName: null, username: 'joueur33' })).toBe('joueur33'));
  it('always supplies an identifier', () => expect(userDisplayName({ idUser: 33 })).toBe('Joueur #33'));
});
describe('Season query parameters', () => {
  it.each(['1.5', 'abc', '0', '-1', '2147483648', '', null, ['1']])('rejects %s', value => expect(validSeasonId(value)).toBeNull());
  it.each(['1', '2147483647', 3])('accepts %s', value => expect(validSeasonId(value)).toBe(Number(value)));
});
