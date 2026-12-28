import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth/auth.service';
import { HomePage } from './home-page';

describe('HomePage', () => {
  const meUrl = `${environment.apiBaseUrl}/auth/me`;
  const signOut = vi.fn();
  let httpMock: HttpTestingController;

  beforeEach(() => {
    signOut.mockClear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { signOut } },
      ],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  // Not awaiting stability: the profile request stays pending until the test flushes it.
  function create() {
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    TestBed.tick();
    return fixture;
  }

  it('shows a loading state while the profile loads', () => {
    const fixture = create();

    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain('Loading');
    httpMock.expectOne(meUrl);
  });

  it('shows the profile once loaded', async () => {
    const fixture = create();

    httpMock.expectOne(meUrl).flush({ id: '1', email: 'owner@example.com', displayName: 'Owner' });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Owner');
    expect(fixture.nativeElement.querySelector('.email').textContent).toContain(
      'owner@example.com',
    );
  });

  it('shows an error and reloads on "Try again"', async () => {
    const fixture = create();
    httpMock.expectOne(meUrl).flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Could not load',
    );
    fixture.nativeElement.querySelector('button:not(.sign-out)').click();
    TestBed.tick();

    httpMock.expectOne(meUrl);
  });

  it('signs out', () => {
    const fixture = create();
    httpMock.expectOne(meUrl);

    fixture.nativeElement.querySelector('.sign-out').click();

    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
