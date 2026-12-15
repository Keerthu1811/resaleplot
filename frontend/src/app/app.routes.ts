import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home';
import { PlotsComponent } from './pages/plots/plots';
import { PlotDetailComponent } from './pages/plot-detail/plot-detail';
import { ContactComponent } from './pages/contact/contact';
import { AdminComponent } from './pages/admin/admin';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Resaleplot | Resale Plots by Abdul Rahman' },
  { path: 'plots', component: PlotsComponent, title: 'Plots for sale | Resaleplot' },
  { path: 'plots/:id', component: PlotDetailComponent, title: 'Plot details | Resaleplot' },
  { path: 'contact', component: ContactComponent, title: 'Contact | Resaleplot' },
  { path: 'admin', component: AdminComponent, title: 'Admin | Resaleplot' },
  { path: '**', redirectTo: '' },
];
