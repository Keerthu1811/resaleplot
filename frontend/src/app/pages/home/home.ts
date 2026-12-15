import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, Plot } from '../../services/api.service';
import { ContentService } from '../../services/content.service';
import { RevealDirective } from '../../shared/reveal.directive';

@Component({
  imports: [DecimalPipe, RouterLink, RevealDirective],
  selector: 'app-home',
  template: `
    <section class="hero-wrap" [style.--hero-image]="'url(' + content.get('home.hero_image') + ')'">
      <div class="hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">{{ content.get('home.eyebrow') }}</p>
          <h1>{{ content.get('home.title') }}</h1>
          <p>{{ content.get('home.subtitle') }}</p>
          <div class="actions">
            <a class="btn primary" routerLink="/plots">{{ content.get('home.cta_browse') }}</a>
            <a class="btn wa" [href]="content.whatsappLink()" target="_blank" rel="noopener">{{ content.get('home.cta_whatsapp') }}</a>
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
      <h2>{{ content.get('home.why_title') }}</h2>
      <div class="grid three">
        <article class="card">
          <h3>{{ content.get('home.why1_title') }}</h3>
          <p>{{ content.get('home.why1_text') }}</p>
        </article>
        <article class="card">
          <h3>{{ content.get('home.why2_title') }}</h3>
          <p>{{ content.get('home.why2_text') }}</p>
        </article>
        <article class="card">
          <h3>{{ content.get('home.why3_title') }}</h3>
          <p>{{ content.get('home.why3_text') }}</p>
        </article>
      </div>
    </section>

    <section class="container" appReveal>
      <div class="section-head">
        <h2>{{ content.get('home.featured_title') }}</h2>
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
              @if (p.images[0]; as img) {
                <img class="plot-thumb" [src]="img" [alt]="p.title" loading="lazy" />
              }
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
      <h2>{{ content.get('home.steps_title') }}</h2>
      <ol class="steps">
        <li><strong>{{ content.get('home.step1_title') }}</strong><span class="muted">{{ content.get('home.step1_text') }}</span></li>
        <li><strong>{{ content.get('home.step2_title') }}</strong><span class="muted">{{ content.get('home.step2_text') }}</span></li>
        <li><strong>{{ content.get('home.step3_title') }}</strong><span class="muted">{{ content.get('home.step3_text') }}</span></li>
      </ol>
    </section>

    <section class="cta-band" appReveal>
      <div>
        <h2>{{ content.get('home.cta_title') }}</h2>
        <p>{{ content.get('home.cta_text') }}</p>
      </div>
      <div class="actions">
        <a class="btn primary" routerLink="/contact">Send an enquiry</a>
        <a class="btn wa" [href]="content.whatsappLink()" target="_blank" rel="noopener">WhatsApp</a>
      </div>
    </section>
  `,
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly content = inject(ContentService);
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
