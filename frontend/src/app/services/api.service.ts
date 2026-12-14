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
}
