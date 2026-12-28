import { UserProfile } from './auth.models';

export interface Session {
  token: string;
  user: UserProfile;
}

export const TOKEN_STORAGE_KEY = 'trackly.auth.token';
export const USER_STORAGE_KEY = 'trackly.auth.user';

// Treat a token as expired slightly early so no request leaves with a token that dies in flight.
const EXPIRY_SKEW_MS = 30_000;

export function readStoredSession(now = Date.now()): Session | null {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const user = parseUser(localStorage.getItem(USER_STORAGE_KEY));
  if (token && user && isTokenUnexpired(token, now)) {
    return { token, user };
  }
  clearStoredSession();
  return null;
}

export function writeStoredSession(session: Session): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, session.token);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(session.user));
}

export function clearStoredSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

export function isTokenUnexpired(token: string, now = Date.now()): boolean {
  const expiresAt = tokenExpiry(token);
  return expiresAt !== null && expiresAt - EXPIRY_SKEW_MS > now;
}

function tokenExpiry(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      exp?: unknown;
    };
    return typeof claims.exp === 'number' ? claims.exp * 1000 : null;
  } catch {
    // A token we cannot decode counts as expired, which sends the user to sign in again.
    return null;
  }
}

function parseUser(raw: string | null): UserProfile | null {
  if (!raw) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as Partial<UserProfile>;
    return typeof value.id === 'string' &&
      typeof value.email === 'string' &&
      typeof value.displayName === 'string'
      ? { id: value.id, email: value.email, displayName: value.displayName }
      : null;
  } catch {
    // Corrupt storage counts as signed out.
    return null;
  }
}
