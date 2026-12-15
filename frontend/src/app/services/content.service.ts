import { Injectable, inject, signal } from '@angular/core';
import { ApiService, Content } from './api.service';

@Injectable({ providedIn: 'root' })
export class ContentService {
  private readonly api = inject(ApiService);
  readonly content = signal<Content>({});

  load(): void {
    this.api.content().subscribe({
      next: (content) => this.content.set(content),
    });
  }

  get(key: string): string {
    return this.content()[key] ?? '';
  }

  whatsappLink(): string {
    return `https://wa.me/${this.get('site.whatsapp_number')}`;
  }
}
