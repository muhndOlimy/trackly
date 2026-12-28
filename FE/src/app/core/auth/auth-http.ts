import { HttpContextToken } from '@angular/common/http';

/** Set on requests whose 401 must reach the caller instead of opening the sign-in overlay. */
export const SKIP_REAUTH = new HttpContextToken<boolean>(() => false);

/** Sent by the API when the current token is past half its lifetime. */
export const REFRESHED_TOKEN_HEADER = 'X-Refreshed-Token';
