import { DOCUMENT, Injectable, inject } from '@angular/core';

// Wraps full page loads so they can be replaced in tests (jsdom cannot navigate).
@Injectable({ providedIn: 'root' })
export class PageNavigator {
  private readonly document = inject(DOCUMENT);

  /** Loads the app from scratch, dropping all in-memory state. */
  reloadAtHome(): void {
    this.document.defaultView?.location.assign('/');
  }
}
