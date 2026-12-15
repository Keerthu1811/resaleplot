import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type PlotStatus = 'Available' | 'Reserved';

export interface Plot {
  id: number;
  title: string;
  locality: string;
  area_sqft: number;
  price_lakhs: number;
  approval: string;
  status: PlotStatus;
  description: string;
  images: string[];
}

export type PlotInput = Omit<Plot, 'id'>;

export type Content = Record<string, string>;

export interface Enquiry {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  message: string | null;
  plot_id: number | null;
  created_at: string;
}

export interface SiteInfo {
  name: string;
  owner: string;
  phone: string;
  domain: string;
}

export interface EnquiryPayload {
  name: string;
  phone: string;
  email?: string;
  plot_id?: number | null;
  message?: string;
}

export interface EnquiryResponse {
  message: string;
  whatsapp_url: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  site(): Observable<SiteInfo> {
    return this.http.get<SiteInfo>(`${this.base}/site`);
  }

  plots(status?: PlotStatus): Observable<Plot[]> {
    const query = status ? `?status=${status}` : '';
    return this.http.get<Plot[]>(`${this.base}/plots${query}`);
  }

  plot(id: number): Observable<Plot> {
    return this.http.get<Plot>(`${this.base}/plots/${id}`);
  }

  enquire(payload: EnquiryPayload): Observable<EnquiryResponse> {
    return this.http.post<EnquiryResponse>(`${this.base}/enquiries`, payload);
  }

  content(): Observable<Content> {
    return this.http.get<Content>(`${this.base}/content`);
  }

  adminMe(): Observable<{ admin: boolean }> {
    return this.http.get<{ admin: boolean }>(`${this.base}/admin/me`);
  }

  adminLogin(username: string, password: string): Observable<{ admin: boolean }> {
    return this.http.post<{ admin: boolean }>(`${this.base}/admin/login`, { username, password });
  }

  adminLogout(): Observable<{ admin: boolean }> {
    return this.http.post<{ admin: boolean }>(`${this.base}/admin/logout`, {});
  }

  createPlot(plot: PlotInput): Observable<Plot> {
    return this.http.post<Plot>(`${this.base}/admin/plots`, plot);
  }

  updatePlot(id: number, plot: PlotInput): Observable<Plot> {
    return this.http.put<Plot>(`${this.base}/admin/plots/${id}`, plot);
  }

  deletePlot(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/admin/plots/${id}`);
  }

  saveContent(updates: Content): Observable<Content> {
    return this.http.put<Content>(`${this.base}/admin/content`, updates);
  }

  uploadImage(file: File): Observable<{ url: string }> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ url: string }>(`${this.base}/admin/upload`, form);
  }

  enquiries(): Observable<Enquiry[]> {
    return this.http.get<Enquiry[]>(`${this.base}/admin/enquiries`);
  }
}
