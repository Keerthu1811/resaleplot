import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ContentService } from '../../services/content.service';

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-contact',
  template: `
    <section class="container narrow">
      <h1>{{ content.get('contact.title') }}</h1>
      <p>Tell us what you are looking for. {{ content.get('site.owner_name') }} will reply directly.</p>
      <p>
        Call or WhatsApp: <a [href]="'tel:+' + content.get('site.whatsapp_number')">{{ content.get('site.phone_display') }}</a> ·
        <a [href]="content.whatsappLink()">WhatsApp</a>
      </p>

      @if (sent()) {
        <p class="success">{{ successMessage() }}</p>
        @if (whatsappUrl()) {
          <p>
            <a class="btn wa" [href]="whatsappUrl()" target="_blank" rel="noopener">
              Send on WhatsApp to Abdul Rahman
            </a>
          </p>
          <p class="muted">Your enquiry is already filled in. Tap the button and then Send in WhatsApp.</p>
        }
        <a routerLink="/plots">Browse more plots</a>
      } @else {
        <form (ngSubmit)="submit()" #form="ngForm" novalidate class="form">
          <label>
            Name *
            <input name="name" [(ngModel)]="model.name" required maxlength="100" />
          </label>
          @if (errors()['name']; as msg) {
            <p class="error">{{ msg }}</p>
          }

          <label>
            Phone *
            <input name="phone" [(ngModel)]="model.phone" required inputmode="tel" placeholder="10-digit mobile" />
          </label>
          @if (errors()['phone']; as msg) {
            <p class="error">{{ msg }}</p>
          }

          <label>
            Email
            <input name="email" type="email" [(ngModel)]="model.email" />
          </label>
          @if (errors()['email']; as msg) {
            <p class="error">{{ msg }}</p>
          }

          <label>
            Message
            <textarea name="message" rows="4" maxlength="1000" [(ngModel)]="model.message"></textarea>
          </label>
          @if (errors()['message']; as msg) {
            <p class="error">{{ msg }}</p>
          }

          @if (errors()['plot_id']; as msg) {
            <p class="error">{{ msg }}</p>
          }
          @if (plotId()) {
            <p class="muted">Enquiry about plot #{{ plotId() }}</p>
          }

          @if (serverError()) {
            <p class="error">{{ serverError() }}</p>
          }

          <button class="btn primary" type="submit" [disabled]="submitting()">
            {{ submitting() ? 'Sending…' : 'Send enquiry' }}
          </button>
        </form>
      }
    </section>
  `,
})
export class ContactComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly content = inject(ContentService);
  private readonly route = inject(ActivatedRoute);

  protected model = { name: '', phone: '', email: '', message: '' };
  protected readonly plotId = signal<number | null>(null);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly serverError = signal('');
  protected readonly submitting = signal(false);
  protected readonly sent = signal(false);
  protected readonly successMessage = signal('');
  protected readonly whatsappUrl = signal('');

  ngOnInit(): void {
    const plot = Number(this.route.snapshot.queryParamMap.get('plot'));
    if (plot > 0) {
      this.plotId.set(plot);
    }
  }

  protected submit(): void {
    this.errors.set({});
    this.serverError.set('');
    this.submitting.set(true);

    this.api
      .enquire({
        name: this.model.name,
        phone: this.model.phone,
        email: this.model.email || undefined,
        message: this.model.message || undefined,
        plot_id: this.plotId(),
      })
      .subscribe({
        next: (res) => {
          this.successMessage.set(res.message);
          this.whatsappUrl.set(res.whatsapp_url);
          this.sent.set(true);
          this.submitting.set(false);
        },
        error: (err) => {
          this.submitting.set(false);
          if (err.status === 400 && err.error?.errors) {
            this.errors.set(err.error.errors);
          } else {
            this.serverError.set('Could not send your enquiry. Please call +91 95661 53531.');
          }
        },
      });
  }
}
