import { TestBed } from '@angular/core/testing';
import { GoogleAccountsId, GoogleIdentityService } from './google-identity.service';

describe('GoogleIdentityService', () => {
  let scripts: HTMLScriptElement[];
  let accountsId: { [K in keyof GoogleAccountsId]: ReturnType<typeof vi.fn> };
  let service: GoogleIdentityService;

  beforeEach(() => {
    scripts = [];
    accountsId = { initialize: vi.fn(), renderButton: vi.fn(), disableAutoSelect: vi.fn() };
    // jsdom never loads external scripts, so the test fires the load events itself.
    vi.spyOn(document.head, 'appendChild').mockImplementation((node) => {
      scripts.push(node as HTMLScriptElement);
      return node;
    });
    service = TestBed.inject(GoogleIdentityService);
  });

  afterEach(() => {
    delete window.google;
    vi.restoreAllMocks();
  });

  function loadScript(index: number, withGoogle: boolean): void {
    if (withGoogle) {
      window.google = { accounts: { id: accountsId as unknown as GoogleAccountsId } };
    }
    scripts[index].onload?.(new Event('load'));
  }

  it('initializes Google once and sends credentials to the latest button', async () => {
    const firstCallback = vi.fn();
    const secondCallback = vi.fn();
    const first = service.renderButton(document.createElement('div'), firstCallback);
    loadScript(0, true);
    await first;
    await service.renderButton(document.createElement('div'), secondCallback);

    expect(scripts).toHaveLength(1);
    expect(accountsId.initialize).toHaveBeenCalledTimes(1);
    expect(accountsId.renderButton).toHaveBeenCalledTimes(2);
    accountsId.initialize.mock.calls[0][0].callback({ credential: 'google-id-token' });
    expect(firstCallback).not.toHaveBeenCalled();
    expect(secondCallback).toHaveBeenCalledWith('google-id-token');
  });

  it('can retry after the script fails to load', async () => {
    const failed = service.renderButton(document.createElement('div'), vi.fn());
    scripts[0].onerror?.(new Event('error'));
    await expect(failed).rejects.toThrow('Could not load');

    const retried = service.renderButton(document.createElement('div'), vi.fn());
    loadScript(1, true);

    await expect(retried).resolves.toBeTypeOf('function');
    expect(scripts).toHaveLength(2);
  });

  it('can retry after the script loads without google.accounts.id', async () => {
    const failed = service.renderButton(document.createElement('div'), vi.fn());
    loadScript(0, false);
    await expect(failed).rejects.toThrow('without google.accounts.id');

    const retried = service.renderButton(document.createElement('div'), vi.fn());
    loadScript(1, true);

    await expect(retried).resolves.toBeTypeOf('function');
    expect(scripts).toHaveLength(2);
  });

  it('stops sending credentials to a button that unregistered', async () => {
    const destroyedCallback = vi.fn();
    const first = service.renderButton(document.createElement('div'), destroyedCallback);
    loadScript(0, true);
    const unregister = await first;

    unregister();
    accountsId.initialize.mock.calls[0][0].callback({ credential: 'google-id-token' });

    expect(destroyedCallback).not.toHaveBeenCalled();
  });

  it('keeps the newer button when an older one unregisters late', async () => {
    const olderCallback = vi.fn();
    const newerCallback = vi.fn();
    const first = service.renderButton(document.createElement('div'), olderCallback);
    loadScript(0, true);
    const unregisterOlder = await first;
    await service.renderButton(document.createElement('div'), newerCallback);

    unregisterOlder();
    accountsId.initialize.mock.calls[0][0].callback({ credential: 'google-id-token' });

    expect(newerCallback).toHaveBeenCalledWith('google-id-token');
  });
});
