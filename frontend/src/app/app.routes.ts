import { Routes } from '@angular/router';
import { orgGuard, adminGuard } from './core/guards/auth.guard';
import { ExploreComponent } from './pages/explore/explore.component';
import { LoginComponent } from './pages/auth/login.component';
import { RegisterComponent } from './pages/auth/register.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { EventCreateComponent } from './pages/event-create/event-create.component';
import { EventBuilderComponent } from './pages/event-builder/event-builder.component';
import { EventManageComponent } from './pages/event-manage/event-manage.component';
import { PublicEventComponent } from './pages/public-event/public-event.component';
import { TicketConfirmationComponent } from './pages/ticket-confirmation/ticket-confirmation.component';
import { AdminLoginComponent } from './pages/admin/admin-login.component';
import { AdminPanelComponent } from './pages/admin/admin-panel.component';

export const routes: Routes = [
  { path: '', component: ExploreComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'dashboard', component: DashboardComponent, canActivate: [orgGuard] },
  { path: 'events/new', component: EventCreateComponent, canActivate: [orgGuard] },
  { path: 'events/:id/builder', component: EventBuilderComponent, canActivate: [orgGuard] },
  { path: 'events/:id/manage', component: EventManageComponent, canActivate: [orgGuard] },
  { path: 'event/:slug', component: PublicEventComponent },
  { path: 'ticket/:registrationId', component: TicketConfirmationComponent },
  { path: 'admin/login', component: AdminLoginComponent },
  { path: 'admin', component: AdminPanelComponent, canActivate: [adminGuard] },
  { path: '**', redirectTo: '' },
];
