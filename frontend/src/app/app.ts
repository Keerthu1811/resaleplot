import { Component, DOCUMENT, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

const SITE_ORIGIN = 'https://resaleplot.com';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly year = new Date().getFullYear();
  private readonly document = inject(DOCUMENT);

  constructor() {
    inject(Router)
      .events.pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event) => this.setCanonical(event.urlAfterRedirects));
  }

  private setCanonical(url: string): void {
    const path = url.split(/[?#]/)[0] || '/';
    this.document.querySelector('link[rel="canonical"]')?.setAttribute('href', `${SITE_ORIGIN}${path}`);
  }
}
