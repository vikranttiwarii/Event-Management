import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { EventItem, Organization } from '../../core/models';

@Component({
  selector: 'app-admin-panel',
  imports: [CommonModule, DatePipe],
  template: `
    <div class="container admin-wrap">
      <div class="admin-head">
        <div>
          <span class="badge badge-primary">Platform Owner Controls</span>
          <h1 style="margin: 6px 0 4px;">Admin Moderation Panel</h1>
          <p class="form-hint">Monitor organizations, events, and platform-wide registrations.</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="auth.logoutAdmin()">
          Logout Admin
        </button>
      </div>

      @if (loading()) {
        <div class="loading-box">
          <div class="spinner"></div>
          <span>Loading platform data...</span>
        </div>
      } @else {
        <div class="grid-4" style="margin-bottom: 24px;">
          <div class="card card-pad">
            <span class="stat-label">Organizations</span>
            <strong class="stat-value">{{ overview()?.totalOrganizations || 0 }}</strong>
            <span class="form-hint">{{ overview()?.activeOrganizations || 0 }} active</span>
          </div>
          <div class="card card-pad">
            <span class="stat-label">Total Events</span>
            <strong class="stat-value">{{ overview()?.totalEvents || 0 }}</strong>
          </div>
          <div class="card card-pad">
            <span class="stat-label">Published Live Events</span>
            <strong class="stat-value" style="color: var(--success);">{{ overview()?.publishedEvents || 0 }}</strong>
          </div>
          <div class="card card-pad">
            <span class="stat-label">Total Registrations</span>
            <strong class="stat-value" style="color: var(--primary);">{{ overview()?.totalRegistrations || 0 }}</strong>
          </div>
        </div>

        <div class="card card-pad" style="margin-bottom: 24px;">
          <h2 style="margin-top: 0;">Organizations</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Events</th>
                  <th>Registrations</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                @for (org of organizations(); track org._id) {
                  <tr>
                    <td><strong>{{ org.name }}</strong></td>
                    <td>{{ org.email }}</td>
                    <td>{{ org.eventCount || 0 }}</td>
                    <td>{{ org.registrationCount || 0 }}</td>
                    <td>
                      <span class="badge" [class.badge-success]="org.isActive" [class.badge-danger]="!org.isActive">
                        {{ org.isActive ? 'Active' : 'Deactivated' }}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        class="btn btn-sm"
                        [class.btn-danger]="org.isActive"
                        [class.btn-success]="!org.isActive"
                        (click)="toggleOrg(org)"
                      >
                        {{ org.isActive ? 'Deactivate' : 'Activate' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="card card-pad">
          <h2 style="margin-top: 0;">All Platform Events</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Organization</th>
                  <th>Date</th>
                  <th>Registrations</th>
                  <th>Status</th>
                  <th>Moderation</th>
                </tr>
              </thead>
              <tbody>
                @for (evt of events(); track evt._id) {
                  <tr>
                    <td><strong>{{ evt.name }}</strong><br /><span class="form-hint">/event/{{ evt.slug }}</span></td>
                    <td>{{ evt.organizationId?.name || '—' }}</td>
                    <td>{{ evt.date | date: 'mediumDate' }}</td>
                    <td>{{ evt.totalRegistrations }} / {{ evt.maxRegistrations }}</td>
                    <td>
                      @if (evt.isTakenDown) {
                        <span class="badge badge-danger">Taken Down</span>
                      } @else {
                        <span class="badge badge-primary">{{ evt.status | titlecase }}</span>
                      }
                    </td>
                    <td>
                      <button
                        type="button"
                        class="btn btn-sm"
                        [class.btn-danger]="!evt.isTakenDown"
                        [class.btn-secondary]="evt.isTakenDown"
                        (click)="toggleTakedown(evt)"
                      >
                        {{ evt.isTakenDown ? 'Restore Event' : 'Take Down' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-wrap { padding: 28px 20px 64px; }
    .admin-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 24px; }
    .stat-label { font-size: 13px; color: var(--text-muted); display: block; }
    .stat-value { font-size: 28px; font-weight: 800; display: block; }
  `],
})
export class AdminPanelComponent implements OnInit {
  private api = inject(ApiService);
  auth = inject(AuthService);
  private toast = inject(ToastService);

  loading = signal(true);
  overview = signal<any>(null);
  organizations = signal<Organization[]>([]);
  events = signal<EventItem[]>([]);

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.api.getAdminOverview().subscribe({
      next: (res) => this.overview.set(res.stats),
    });
    this.api.getAdminOrganizations().subscribe({
      next: (res) => {
        this.organizations.set(res.organizations);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.api.getAdminEvents().subscribe({
      next: (res) => this.events.set(res.events),
    });
  }

  toggleOrg(org: Organization): void {
    const id = org._id || org.id;
    const nextState = !org.isActive;
    this.api.toggleAdminOrgStatus(id, nextState).subscribe({
      next: () => {
        org.isActive = nextState;
        this.toast.success(nextState ? 'Organization activated' : 'Organization deactivated');
        this.loadData();
      },
      error: () => this.toast.error('Failed to update organization status'),
    });
  }

  toggleTakedown(evt: EventItem): void {
    const nextState = !evt.isTakenDown;
    const reason = nextState ? 'Removed by platform administrator' : '';
    this.api.toggleAdminEventTakedown(evt._id, nextState, reason).subscribe({
      next: () => {
        evt.isTakenDown = nextState;
        this.toast.success(nextState ? 'Event taken down' : 'Event restored');
        this.loadData();
      },
      error: () => this.toast.error('Failed to update event moderation status'),
    });
  }
}
