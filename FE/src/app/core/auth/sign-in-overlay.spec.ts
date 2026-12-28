import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { GoogleIdentityService } from './google-identity.service';
import { SignInOverlay } from './sign-in-overlay';

describe('SignInOverlay', () => {
  it('cancels the re-auth when the user taps "Not now"', async () => {
    const cancelReauth = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { cancelReauth, signInWithGoogle: vi.fn() } },
        {
          provide: GoogleIdentityService,
          useValue: { renderButton: vi.fn().mockResolvedValue(undefined) },
        },
      ],
    });
    const fixture = TestBed.createComponent(SignInOverlay);
    await fixture.whenStable();

    fixture.nativeElement.querySelector('button.link').click();

    expect(cancelReauth).toHaveBeenCalledTimes(1);
  });
});
