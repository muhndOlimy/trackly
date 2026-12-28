import { DOCUMENT, Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

// Minimal typings for the parts of Google Identity Services we use (no @types dependency).
interface CredentialResponse {
  credential: string;
}

interface IdConfiguration {
  client_id: string;
  callback: (response: CredentialResponse) => void;
  ux_mode?: 'popup' | 'redirect';
  itp_support?: boolean;
}

interface GsiButtonConfiguration {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
}

export interface GoogleAccountsId {
  initialize(config: IdConfiguration): void;
  renderButton(parent: HTMLElement, options: GsiButtonConfiguration): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private readonly document = inject(DOCUMENT);
  private loading: Promise<GoogleAccountsId> | null = null;
  private initialized = false;
  private onCredential: ((idToken: string) => void) | null = null;

  /** Returns a function that stops sending credentials to `onCredential` (call it when the button is destroyed). */
  async renderButton(
    parent: HTMLElement,
    onCredential: (idToken: string) => void,
  ): Promise<() => void> {
    const accountsId = await this.load();
    // The latest rendered button receives the credential; Google is initialized only once.
    this.onCredential = onCredential;
    if (!this.initialized) {
      accountsId.initialize({
        client_id: environment.googleClientId,
        callback: (response) => this.onCredential?.(response.credential),
        ux_mode: 'popup',
        itp_support: true,
      });
      this.initialized = true;
    }
    accountsId.renderButton(parent, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
      shape: 'pill',
    });

    return () => {
      if (this.onCredential === onCredential) {
        this.onCredential = null;
      }
    };
  }

  async disableAutoSelect(): Promise<void> {
    (await this.load()).disableAutoSelect();
  }

  // Loaded on demand so the app shell does not wait on Google, and a failed load can be retried.
  private load(): Promise<GoogleAccountsId> {
    this.loading ??= new Promise<GoogleAccountsId>((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src = GSI_SCRIPT_URL;
      script.async = true;
      script.onload = () => {
        const accountsId = this.document.defaultView?.google?.accounts.id;
        if (accountsId) {
          resolve(accountsId);
        } else {
          script.remove();
          this.loading = null;
          reject(new Error('Google Identity Services loaded without google.accounts.id.'));
        }
      };
      script.onerror = () => {
        script.remove();
        this.loading = null;
        reject(new Error('Could not load Google Identity Services.'));
      };
      this.document.head.appendChild(script);
    });
    return this.loading;
  }
}
