import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { GoogleIdentityService } from '../../core/auth/google-identity.service';
import { GoogleSignInButton } from '../../core/auth/google-sign-in-button';
import { SignInPage } from './sign-in-page';

describe('SignInPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: GoogleIdentityService,
          useValue: { renderButton: vi.fn().mockResolvedValue(undefined) },
        },
        { provide: AuthService, useValue: { signInWithGoogle: vi.fn() } },
      ],
    });
  });

  async function signInWith(returnUrl: string | undefined): Promise<ReturnType<typeof vi.fn>> {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SignInPage);
    fixture.componentRef.setInput('returnUrl', returnUrl);
    await fixture.whenStable();

    fixture.debugElement.query(By.directive(GoogleSignInButton)).triggerEventHandler('signedIn');

    return navigate as unknown as ReturnType<typeof vi.fn>;
  }

  it('returns to the requested in-app URL after sign-in', async () => {
    expect(await signInWith('/expenses')).toHaveBeenCalledWith('/expenses');
  });

  it('goes home when there is no return URL', async () => {
    expect(await signInWith(undefined)).toHaveBeenCalledWith('/');
  });

  it('ignores protocol-relative return URLs', async () => {
    expect(await signInWith('//evil.example.com')).toHaveBeenCalledWith('/');
  });
});
