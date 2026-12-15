import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService, Plot } from '../../services/api.service';
import { ContentService } from '../../services/content.service';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-plot-detail',
  template: `
    <section class="container narrow">
      <a routerLink="/plots">← All plots</a>

      @if (loading()) {
        <p class="muted">Loading…</p>
      } @else if (notFound()) {
        <h1>Plot not found</h1>
        <p>This plot may have been sold. <a routerLink="/plots">See available plots</a>.</p>
      } @else if (plot(); as p) {
        <span class="badge" [class.reserved]="p.status === 'Reserved'">{{ p.status }}</span>
        <h1>{{ p.title }}</h1>
        <p class="muted">{{ p.locality }}</p>

        <dl class="facts">
          <dt>Area</dt><dd>{{ p.area_sqft | number }} sq ft</dd>
          <dt>Price</dt><dd>₹{{ p.price_lakhs }} lakh</dd>
          <dt>Approval</dt><dd>{{ p.approval }}</dd>
          <dt>Status</dt><dd>{{ p.status }}</dd>
        </dl>

        <p>{{ p.description }}</p>

        @if (p.images.length) {
          <div class="gallery">
            @for (img of p.images; track img) {
              <img [src]="img" [alt]="p.title" loading="lazy" />
            }
          </div>
        }

        <div class="actions">
          <a class="btn primary" [routerLink]="['/contact']" [queryParams]="{ plot: p.id }">Enquire about this plot</a>
          <a class="btn" [href]="content.whatsappLink()">WhatsApp</a>
        </div>
      } @else {
        <p class="error">Could not load this plot. Please try again later.</p>
      }
    </section>
  `,
})
export class PlotDetailComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly content = inject(ContentService);
  protected readonly plot = signal<Plot | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.api.plot(id).subscribe({
      next: (plot) => {
        this.plot.set(plot);
        this.loading.set(false);
      },
      error: (err) => {
        this.notFound.set(err.status === 404);
        this.loading.set(false);
      },
    });
  }
}
