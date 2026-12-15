import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService, Plot, PlotStatus } from '../../services/api.service';

@Component({
  imports: [DecimalPipe, RouterLink],
  selector: 'app-plots',
  template: `
    <section class="container">
      <h1>Resale plots</h1>
      <div class="filters" role="group" aria-label="Filter by status">
        @for (f of filters; track f.label) {
          <button
            type="button"
            [class.active]="selected() === f.value"
            (click)="select(f.value)"
          >
            {{ f.label }}
          </button>
        }
      </div>

      @if (loading()) {
        <p class="muted">Loading plots…</p>
      } @else if (error()) {
        <p class="error">Could not load plots. Please try again later.</p>
      } @else if (plots().length === 0) {
        <p class="muted">No plots match this filter right now. <a routerLink="/contact">Ask us</a> about what is coming up.</p>
      } @else {
        <div class="grid three">
          @for (p of plots(); track p.id) {
            <a class="card plot-card" [routerLink]="['/plots', p.id]">
              @if (p.images[0]; as img) {
                <img class="plot-thumb" [src]="img" [alt]="p.title" loading="lazy" />
              }
              <span class="badge" [class.reserved]="p.status === 'Reserved'">{{ p.status }}</span>
              <h3>{{ p.title }}</h3>
              <p class="muted">{{ p.locality }} · {{ p.approval }}</p>
              <p>{{ p.area_sqft | number }} sq ft · ₹{{ p.price_lakhs }} lakh</p>
            </a>
          }
        </div>
      }
    </section>
  `,
})
export class PlotsComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly filters: { label: string; value: PlotStatus | undefined }[] = [
    { label: 'All', value: undefined },
    { label: 'Available', value: 'Available' },
    { label: 'Reserved', value: 'Reserved' },
  ];
  protected readonly selected = signal<PlotStatus | undefined>(undefined);
  protected readonly plots = signal<Plot[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected select(status: PlotStatus | undefined): void {
    this.selected.set(status);
    this.load();
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.api.plots(this.selected()).subscribe({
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
