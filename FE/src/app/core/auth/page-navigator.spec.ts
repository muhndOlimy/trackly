import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageNavigator } from './page-navigator';

describe('PageNavigator', () => {
  it('loads the app root with a full page load', () => {
    const assign = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { defaultView: { location: { assign } } } }],
    });

    TestBed.inject(PageNavigator).reloadAtHome();

    expect(assign).toHaveBeenCalledWith('/');
  });
});
