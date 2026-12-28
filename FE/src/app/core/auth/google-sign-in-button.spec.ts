import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { GoogleIdentityService } from './google-identity.service';
import { GoogleSignInButton } from './google-sign-in-button';

describe('GoogleSignInButton', () => {
  let renderButton: ReturnType<typeof vi.fn>;
  let signInWithGoogle: ReturnType<typeof vi.fn>;
  let handleError: ReturnType<typeof vi.fn>;
  let onCredential: ((idToken: string) => void) | undefined;

  beforeEach(() => {
    onCredential = undefined;
    renderButton = vi.fn(async (_parent: HTMLElement, callback: (idToken: string) => void) => {
      onCredential = callback;
    });
    signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    handleError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: GoogleIdentityService, useValue: { renderButton } },
        { provide: AuthService, useValue: { signInWithGoogle } },
        { provide: ErrorHandler, useValue: { handleError } },
      ],
    });
  });

  async function create() {
    const fixture = TestBed.createComponent(GoogleSignInButton);
    await fixture.whenStable();
    return fixture;
  }

  it('renders the Google button and clears the loading state', async () => {
    const fixture = await create();

    expect(renderButton).toHaveBeenCalledWith(expect.any(HTMLElement), expect.any(Function));
    expect(fixture.nativeElement.textContent).not.toContain('Loading Google Sign-In');
  });

  it('shows an error with retry when Google fails to load', async () => {
    const failure = new Error('offline');
    renderButton.mockRejectedValueOnce(failure);
    const fixture = await create();

    expect(handleError).toHaveBeenCalledWith(failure);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'could not load',
    );
    fixture.nativeElement.querySelector('button.retry').click();
    await fixture.whenStable();

    expect(renderButton).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('signs in with the Google credential and emits signedIn', async () => {
    const fixture = await create();
    const signedIn = vi.fn();
    fixture.componentInstance.signedIn.subscribe(signedIn);

    onCredential?.('google-id-token');
    await fixture.whenStable();

    expect(signInWithGoogle).toHaveBeenCalledWith('google-id-token');
    expect(signedIn).toHaveBeenCalled();
  });

  it('shows an error when the backend rejects the sign-in', async () => {
    const failure = new Error('401');
    signInWithGoogle.mockRejectedValueOnce(failure);
    const fixture = await create();

    onCredential?.('google-id-token');
    await fixture.whenStable();

    expect(handleError).toHaveBeenCalledWith(failure);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Sign-in failed',
    );
  });

  it('unregisters its credential callback when destroyed', async () => {
    const unregister = vi.fn();
    renderButton.mockResolvedValueOnce(unregister);
    const fixture = await create();

    fixture.destroy();

    expect(unregister).toHaveBeenCalledTimes(1);
  });
});
