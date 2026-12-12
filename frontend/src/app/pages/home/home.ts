import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, Plot } from '../../services/api.service';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-home',
  template: `
    <section class="hero">
      <p class="eyebrow">Resale plots · Abdul Rahman</p>
      <h1>Buy a resale plot with clear papers and a straight answer.</h1>
      <p>
        Browse available plots, check their approval status and locality, then speak directly to
        Abdul Rahman before you decide.
      </p>
      <div class="actions">
        <a class="btn primary" routerLink="/plots">Browse plots</a>
        <a class="btn" routerLink="/contact">Send an enquiry</a>
      </div>
    </section>

    <section class="container">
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

    <section class="container">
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
  `,
})
export class HomeComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly featured = signal<Plot[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);

  ngOnInit(): void {
    this.api.plots().subscribe({
      next: (plots) => {
        this.featured.set(plots.slice(0, 3));
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }
}
