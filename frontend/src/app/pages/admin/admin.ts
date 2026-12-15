import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Meta } from '@angular/platform-browser';
import { ApiService, Content, Enquiry, Plot, PlotInput } from '../../services/api.service';
import { ContentService } from '../../services/content.service';

type Tab = 'plots' | 'content' | 'enquiries';

function emptyPlot(): PlotInput {
  return {
    title: '',
    locality: '',
    area_sqft: 0,
    price_lakhs: 0,
    approval: '',
    status: 'Available',
    description: '',
    images: [],
  };
}

@Component({
  imports: [DatePipe, DecimalPipe, FormsModule],
  selector: 'app-admin',
  template: `
    <section class="container admin">
      <h1>Admin</h1>

      @if (checking()) {
        <p class="muted">Checking session…</p>
      } @else if (!loggedIn()) {
        <form class="admin-panel narrow" (ngSubmit)="login()" novalidate>
          <label>
            Username
            <input name="username" [(ngModel)]="loginForm.username" required autocomplete="username" />
          </label>
          <label>
            Password
            <input name="password" type="password" [(ngModel)]="loginForm.password" required autocomplete="current-password" />
          </label>
          @if (loginError()) {
            <p class="error">{{ loginError() }}</p>
          }
          <button class="btn primary" type="submit" [disabled]="busy()">Log in</button>
        </form>
      } @else {
        <div class="admin-tabs">
          <button type="button" [class.active]="tab() === 'plots'" (click)="tab.set('plots')">Plots</button>
          <button type="button" [class.active]="tab() === 'content'" (click)="tab.set('content')">Website text &amp; photos</button>
          <button type="button" [class.active]="tab() === 'enquiries'" (click)="tab.set('enquiries')">Enquiries</button>
          <button type="button" class="btn" (click)="logout()">Log out</button>
        </div>

        @if (message()) {
          <p class="success">{{ message() }}</p>
        }
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }

        @if (tab() === 'plots') {
          <div class="admin-panel">
            <div class="admin-row">
              <strong>{{ plots().length }} plots</strong>
              <button class="btn primary" type="button" (click)="newPlot()" [disabled]="busy()">Add plot</button>
            </div>

            @if (showPlotForm()) {
              <form class="admin-form" (ngSubmit)="savePlot()" novalidate>
                <label>Title<input name="title" [(ngModel)]="plotForm.title" required maxlength="150" /></label>
                <label>Locality<input name="locality" [(ngModel)]="plotForm.locality" required maxlength="150" /></label>
                <label>Area (sq ft)<input name="area" type="number" min="1" [(ngModel)]="plotForm.area_sqft" /></label>
                <label>Price (₹ lakh)<input name="price" type="number" min="0" step="0.01" [(ngModel)]="plotForm.price_lakhs" /></label>
                <label>Approval<input name="approval" [(ngModel)]="plotForm.approval" maxlength="100" /></label>
                <label>
                  Status
                  <select name="status" [(ngModel)]="plotForm.status">
                    <option value="Available">Available</option>
                    <option value="Reserved">Reserved</option>
                  </select>
                </label>
                <label class="wide">
                  Description
                  <textarea name="description" rows="4" maxlength="3000" [(ngModel)]="plotForm.description"></textarea>
                </label>
                <div class="wide">
                  <label>
                    Photos (JPG, PNG or WebP, up to 5 MB each)
                    <input type="file" accept="image/jpeg,image/png,image/webp" (change)="uploadPlotPhoto($event)" [disabled]="busy()" />
                  </label>
                  <div class="image-strip">
                    @for (img of plotForm.images; track img; let i = $index) {
                      <figure>
                        <img [src]="img" alt="" />
                        <button type="button" (click)="removePhoto(i)" aria-label="Remove photo">✕</button>
                      </figure>
                    }
                  </div>
                </div>
                <div class="wide actions">
                  <button class="btn primary" type="submit" [disabled]="busy()">Save plot</button>
                  <button class="btn" type="button" (click)="cancelPlot()">Cancel</button>
                </div>
              </form>
            }

            @for (p of plots(); track p.id) {
              <div class="admin-row">
                <span><strong>{{ p.title }}</strong> · {{ p.locality }} · {{ p.area_sqft | number }} sq ft · ₹{{ p.price_lakhs }} lakh · {{ p.status }}</span>
                <span class="actions">
                  <button class="btn" type="button" (click)="editPlot(p)">Edit</button>
                  <button class="btn" type="button" (click)="removePlot(p)">Delete</button>
                </span>
              </div>
            }
          </div>
        }

        @if (tab() === 'content') {
          <div class="admin-panel">
            <div class="admin-row">
              <span>Hero background image (shown full screen on the home page)</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" (change)="uploadHero($event)" [disabled]="busy()" />
            </div>
            <div class="admin-row">
              <span class="muted">Current: {{ draft['home.hero_image'] }}</span>
            </div>
            <p class="muted">Edit the text shown on the website, then save.</p>
            @for (key of textKeys(); track key) {
              <label class="content-field">
                {{ key }}
                @if (draft[key].length > 90) {
                  <textarea rows="3" [(ngModel)]="draft[key]"></textarea>
                } @else {
                  <input [(ngModel)]="draft[key]" />
                }
              </label>
            }
            <div class="actions">
              <button class="btn primary" type="button" (click)="saveContent()" [disabled]="busy()">Save website text</button>
            </div>
          </div>
        }

        @if (tab() === 'enquiries') {
          <div class="admin-panel">
            <div class="admin-row">
              <strong>{{ enquiries().length }} enquiries</strong>
              <button class="btn" type="button" (click)="loadEnquiries()">Refresh</button>
            </div>
            @if (enquiries().length) {
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr><th>When</th><th>Name</th><th>Phone</th><th>Email</th><th>Plot</th><th>Message</th></tr>
                  </thead>
                  <tbody>
                    @for (e of enquiries(); track e.id) {
                      <tr>
                        <td>{{ e.created_at | date: 'medium' }}</td>
                        <td>{{ e.name }}</td>
                        <td>{{ e.phone }}</td>
                        <td>{{ e.email }}</td>
                        <td>{{ e.plot_id ?? '–' }}</td>
                        <td>{{ e.message }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="muted">No enquiries yet.</p>
            }
          </div>
        }
      }
    </section>
  `,
})
export class AdminComponent implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly contentService = inject(ContentService);
  private readonly meta = inject(Meta);

  protected readonly checking = signal(true);
  protected readonly loggedIn = signal(false);
  protected readonly busy = signal(false);
  protected readonly loginError = signal('');
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly tab = signal<Tab>('plots');
  protected readonly plots = signal<Plot[]>([]);
  protected readonly enquiries = signal<Enquiry[]>([]);
  protected readonly showPlotForm = signal(false);
  protected readonly editingId = signal<number | null>(null);

  protected loginForm = { username: '', password: '' };
  protected plotForm: PlotInput = emptyPlot();
  protected draft: Content = {};
  private original: Content = {};

  protected textKeys(): string[] {
    return Object.keys(this.draft).filter((key) => !key.endsWith('_image'));
  }

  ngOnInit(): void {
    this.meta.updateTag({ name: 'robots', content: 'noindex,nofollow' });
    this.api.adminMe().subscribe({
      next: (res) => {
        this.checking.set(false);
        if (res.admin) {
          this.onLoggedIn();
        }
      },
      error: () => this.checking.set(false),
    });
  }

  ngOnDestroy(): void {
    this.meta.removeTag('name="robots"');
  }

  protected login(): void {
    this.busy.set(true);
    this.loginError.set('');
    this.api.adminLogin(this.loginForm.username, this.loginForm.password).subscribe({
      next: () => {
        this.busy.set(false);
        this.loginForm.password = '';
        this.onLoggedIn();
      },
      error: (err: HttpErrorResponse) => {
        this.busy.set(false);
        this.loginError.set(err.error?.error ?? 'Login failed. Please try again.');
      },
    });
  }

  protected logout(): void {
    this.api.adminLogout().subscribe({
      next: () => this.resetSession(),
      error: () => this.resetSession(),
    });
  }

  protected loadPlots(): void {
    this.api.plots().subscribe({
      next: (plots) => this.plots.set(plots),
      error: (err) => this.fail(err),
    });
  }

  protected loadEnquiries(): void {
    this.api.enquiries().subscribe({
      next: (enquiries) => this.enquiries.set(enquiries),
      error: (err) => this.fail(err),
    });
  }

  protected newPlot(): void {
    this.plotForm = emptyPlot();
    this.editingId.set(null);
    this.showPlotForm.set(true);
    this.clearStatus();
  }

  protected editPlot(plot: Plot): void {
    this.plotForm = { ...plot, images: [...plot.images] };
    this.editingId.set(plot.id);
    this.showPlotForm.set(true);
    this.clearStatus();
  }

  protected cancelPlot(): void {
    this.showPlotForm.set(false);
    this.editingId.set(null);
  }

  protected savePlot(): void {
    const id = this.editingId();
    const request =
      id === null ? this.api.createPlot(this.plotForm) : this.api.updatePlot(id, this.plotForm);
    this.busy.set(true);
    this.clearStatus();
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.cancelPlot();
        this.flash('Plot saved.');
        this.loadPlots();
        this.contentService.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.fail(err);
      },
    });
  }

  protected removePlot(plot: Plot): void {
    if (!confirm(`Delete "${plot.title}"? This cannot be undone.`)) {
      return;
    }
    this.clearStatus();
    this.api.deletePlot(plot.id).subscribe({
      next: () => {
        this.flash('Plot deleted.');
        this.loadPlots();
      },
      error: (err) => this.fail(err),
    });
  }

  protected uploadPlotPhoto(event: Event): void {
    this.upload(event, (url) => {
      this.plotForm.images = [...this.plotForm.images, url];
    });
  }

  protected removePhoto(index: number): void {
    this.plotForm.images = this.plotForm.images.filter((_, i) => i !== index);
  }

  protected uploadHero(event: Event): void {
    this.upload(event, (url) => {
      this.api.saveContent({ 'home.hero_image': url }).subscribe({
        next: () => {
          this.draft['home.hero_image'] = url;
          this.original['home.hero_image'] = url;
          this.contentService.load();
          this.flash('Hero image updated.');
        },
        error: (err) => this.fail(err),
      });
    });
  }

  protected saveContent(): void {
    const updates: Content = {};
    for (const key of Object.keys(this.draft)) {
      if (this.draft[key] !== this.original[key]) {
        updates[key] = this.draft[key];
      }
    }
    if (Object.keys(updates).length === 0) {
      this.flash('No changes to save.');
      return;
    }
    this.busy.set(true);
    this.clearStatus();
    this.api.saveContent(updates).subscribe({
      next: () => {
        this.busy.set(false);
        this.original = { ...this.original, ...updates };
        this.contentService.load();
        this.flash('Website text saved.');
      },
      error: (err) => {
        this.busy.set(false);
        this.fail(err);
      },
    });
  }

  private onLoggedIn(): void {
    this.loggedIn.set(true);
    this.loadPlots();
    this.loadEnquiries();
    this.api.content().subscribe({
      next: (content) => {
        this.draft = { ...content };
        this.original = { ...content };
      },
      error: (err) => this.fail(err),
    });
  }

  private resetSession(): void {
    this.loggedIn.set(false);
    this.plots.set([]);
    this.enquiries.set([]);
    this.draft = {};
    this.original = {};
    this.showPlotForm.set(false);
    this.clearStatus();
  }

  private upload(event: Event, onUploaded: (url: string) => void): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    this.busy.set(true);
    this.clearStatus();
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.busy.set(false);
        onUploaded(res.url);
      },
      error: (err) => {
        this.busy.set(false);
        this.fail(err);
      },
    });
  }

  private fail(err: HttpErrorResponse): void {
    if (err.status === 401) {
      this.resetSession();
      this.loginError.set('Your session expired. Please log in again.');
      return;
    }
    const body = err.error;
    this.error.set(
      body?.errors ? Object.values(body.errors).join(' ') : (body?.error ?? 'Something went wrong. Please try again.'),
    );
  }

  private flash(text: string): void {
    this.message.set(text);
    this.error.set('');
  }

  private clearStatus(): void {
    this.message.set('');
    this.error.set('');
  }
}
