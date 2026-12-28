import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './core/auth/auth.service';
import { GoogleIdentityService } from './core/auth/google-identity.service';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: GoogleIdentityService,
          useValue: {
            renderButton: vi.fn().mockResolvedValue(undefined),
            disableAutoSelect: vi.fn(),
          },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the sign-in overlay over the current screen when re-auth is required', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('app-sign-in-overlay')).toBeNull();

    void TestBed.inject(AuthService).requestReauth();
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('app-sign-in-overlay')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
  });
});
