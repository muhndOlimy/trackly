import { UserProfile } from './auth.models';

export const TEST_USER: UserProfile = {
  id: '01940000-0000-7000-8000-000000000001',
  email: 'owner@example.com',
  displayName: 'Owner',
};

const encode = (value: object): string =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** An unsigned JWT-shaped token; the frontend only reads `exp`. */
export function createTestToken(expiresAtMs: number, sub = TEST_USER.id): string {
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub, exp: Math.floor(expiresAtMs / 1000) })}.signature`;
}
