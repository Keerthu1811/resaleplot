import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, Plot } from '../../services/api.service';
import { RevealDirective } from '../../shared/reveal.directive';

@Component({
  imports: [DecimalPipe, RouterLink, RevealDirective],
  selector: 'app-home',
  template: `
    <section class="hero-wrap">
      <div class="hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">Resale plots · Abdul Rahman</p>
          <h1>Buy a resale plot with clear papers and a straight answer.</h1>
          <p>
            Browse available plots, check their approval status and locality, then speak directly to
            Abdul Rahman before you decide.
          </p>
          <div class="actions">
            <a class="btn primary" routerLink="/plots">Browse plots</a>
            <a class="btn wa" href="https://wa.me/919566153531" target="_blank" rel="noopener">WhatsApp Abdul Rahman</a>
          </div>
        </div>
        <aside class="hero-panel">
          <div class="stat">
            <span class="stat-value">{{ totalCount() }}</span>
            <span class="muted">plots listed</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ availableCount() }}</span>
            <span class="muted">available now</span>
          </div>
          <div class="stat">
            <span class="stat-value">{{ localityCount() }}</span>
            <span class="muted">localities covered</span>
          </div>
        </aside>
      </div>
    </section>

    <section class="container" appReveal>
      <h2>Why buy through Resaleplot</h2>
      <div class="grid three">
        <article class="card">
          <h3>Check the papers first</h3>
          <p>Every listing states its approval status. Ask for the sale deed and encumbrance certificate before you commit.</p>
        </article>
        <article class="card">
          <h3>Know the locality</h3>
          <p>Each plot names its locality so you can judge access and growth for yourself.</p>
        </article>
        <article class="card">
          <h3>Talk to the owner</h3>
          <p>Call or WhatsApp +91 95661 53531 to get a direct answer on any plot.</p>
        </article>
      </div>
    </section>

    <section class="container" appReveal>
      <div class="section-head">
        <h2>Featured plots</h2>
        <a routerLink="/plots">View all</a>
      </div>
      @if (loading()) {
        <p class="muted">Loading plots…</p>
      } @else if (error()) {
        <p class="error">Could not load plots. Please try again later.</p>
      } @else {
        <div class="grid three">
          @for (p of featured(); track p.id) {
            <a class="card plot-card" [routerLink]="['/plots', p.id]">
              <span class="badge" [class.reserved]="p.status === 'Reserved'">{{ p.status }}</span>
              <h3>{{ p.title }}</h3>
              <p class="muted">{{ p.locality }}</p>
              <p>{{ p.area_sqft | number }} sq ft · ₹{{ p.price_lakhs }} lakh</p>
            </a>
          }
        </div>
      }
    </section>

    <section class="container" appReveal>
      <h2>How it works</h2>
      <ol class="steps">
        <li><strong>Pick a plot</strong><span class="muted">Compare size, price and locality.</span></li>
        <li><strong>Send an enquiry</strong><span class="muted">Tell us what you need. It goes straight to Abdul Rahman.</span></li>
        <li><strong>Visit and verify</strong><span class="muted">See the land and check the papers before you pay.</span></li>
      </ol>
    </section>

    <section class="cta-band" appReveal>
      <div>
        <h2>Ready to talk about a plot?</h2>
        <p>Send an enquiry or message Abdul Rahman on WhatsApp.</p>
      </div>
      <div class="actions">
        <a class="btn primary" routerLink="/contact">Send an enquiry</a>
        <a class="btn wa" href="https://wa.me/919566153531" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    </section>
  `,
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly plots = signal<Plot[]>([]);
  protected readonly featured = computed(() => this.plots().slice(0, 3));
  protected readonly totalCount = computed(() => this.plots().length);
  protected readonly availableCount = computed(
    () => this.plots().filter((p) => p.status === 'Available').length,
  );
  protected readonly localityCount = computed(
    () => new Set(this.plots().map((p) => p.locality)).size,
  );
  protected readonly loading = signal(true);
  protected readonly error = signal(false);

  ngOnInit(): void {
    this.api.plots().subscribe({
      next: (plots) => {
        this.plots.set(plots);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }
}
