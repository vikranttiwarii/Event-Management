import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { EventItem } from '../../core/models';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, DatePipe],
  template: `
    <div class="container page-wrap">
      <div class="page-head">
        <div>
          <h1>{{ auth.organization()?.name }} Dashboard</h1>
          <p class="form-hint">Monitor your events, public links, and incoming participant registrations.</p>
        </div>
        <a routerLink="/events/new" class="btn btn-primary">+ Create New Event</a>
      </div>

      @if (loading()) {
        <div class="loading-box">
          <div class="spinner"></div>
          <span>Loading your organization dashboard...</span>
        </div>
      } @else {
        <div class="grid-4 stats-row">
          <div class="card card-pad stat-card">
            <span class="stat-label">Total Events Created</span>
            <strong class="stat-value">{{ stats().totalEvents }}</strong>
          </div>
          <div class="card card-pad stat-card">
            <span class="stat-label">Total Active Events</span>
            <strong class="stat-value" style="color: var(--success);">{{ stats().activeEvents }}</strong>
          </div>
          <div class="card card-pad stat-card">
            <span class="stat-label">Total Registrations</span>
            <strong class="stat-value" style="color: var(--primary);">{{ stats().totalRegistrations }}</strong>
          </div>
          <div class="card card-pad stat-card">
            <span class="stat-label">Upcoming / Past</span>
            <strong class="stat-value">{{ stats().upcomingCount }} / {{ stats().pastCount }}</strong>
          </div>
        </div>

        <div class="dash-grid">
          <div class="dash-main">
            <section class="section-block">
              <div class="section-title">
                <h2>Upcoming Events</h2>
              </div>

              @if (upcomingEvents().length === 0) {
                <div class="empty-state">
                  <p>No upcoming events yet. Create your first event to start collecting registrations.</p>
                  <a routerLink="/events/new" class="btn btn-primary btn-sm" style="margin-top: 8px;">
                    Create Event
                  </a>
                </div>
              } @else {
                <div class="event-list">
                  @for (evt of upcomingEvents(); track evt._id) {
                    <div class="card card-pad event-row">
                      <div class="event-row-info">
                        <div class="event-row-top">
                          <h3>{{ evt.name }}</h3>
                          <span
                            class="badge"
                            [class.badge-success]="evt.status === 'published' && !evt.isTakenDown"
                            [class.badge-warning]="evt.status === 'draft'"
                            [class.badge-danger]="evt.status === 'cancelled' || evt.isTakenDown"
                          >
                            {{ evt.isTakenDown ? 'Taken Down' : (evt.status | titlecase) }}
                          </span>
                          @if (evt.registrationsClosed) {
                            <span class="badge badge-muted">Registrations Closed</span>
                          }
                        </div>
                        <div class="event-row-meta">
                          <span>{{ evt.date | date: 'mediumDate' }} • {{ evt.startTime }}</span>
                          <span>• {{ evt.venue }}</span>
                          <span>• {{ evt.totalRegistrations }} / {{ evt.maxRegistrations }} registered</span>
                        </div>
                      </div>
                      <div class="event-row-actions">
                        <a [routerLink]="['/events', evt._id, 'manage']" class="btn btn-primary btn-sm">
                          Manage & Participants
                        </a>
                        <a [routerLink]="['/events', evt._id, 'builder']" class="btn btn-secondary btn-sm">
                          Builder
                        </a>
                        @if (evt.status === 'published' && !evt.isTakenDown) {
                          <a [routerLink]="['/event', evt.slug]" target="_blank" class="btn btn-secondary btn-sm">
                            Public Page ↗
                          </a>
                        }
                      </div>
                    </div>
                  }
                </div>
              }
            </section>

            @if (pastEvents().length > 0) {
              <section class="section-block">
                <h2>Past & Cancelled Events</h2>
                <div class="event-list">
                  @for (evt of pastEvents(); track evt._id) {
                    <div class="card card-pad event-row muted-row">
                      <div class="event-row-info">
                        <div class="event-row-top">
                          <h3>{{ evt.name }}</h3>
                          <span class="badge badge-muted">{{ evt.status | titlecase }}</span>
                        </div>
                        <div class="event-row-meta">
                          <span>{{ evt.date | date: 'mediumDate' }}</span>
                          <span>• {{ evt.totalRegistrations }} registrations</span>
                        </div>
                      </div>
                      <div class="event-row-actions">
                        <a [routerLink]="['/events', evt._id, 'manage']" class="btn btn-secondary btn-sm">
                          View Records
                        </a>
                      </div>
                    </div>
                  }
                </div>
              </section>
            }
          </div>

          <aside class="dash-side">
            <div class="card card-pad">
              <h2 style="margin-top: 0; font-size: 18px;">Recent Registrations</h2>
              @if (recentRegistrations().length === 0) {
                <p class="form-hint">No participant registrations yet.</p>
              } @else {
                <div class="recent-list">
                  @for (reg of recentRegistrations(); track reg.id) {
                    <div class="recent-item">
                      <div class="recent-top">
                        <strong>{{ reg.participantName }}</strong>
                        <span class="badge badge-primary">{{ reg.ticketCategoryName }}</span>
                      </div>
                      <div class="recent-sub">{{ reg.eventName }}</div>
                      <div class="recent-meta">
                        <span>{{ reg.registrationId }}</span>
                        <span>{{ reg.createdAt | date: 'short' }}</span>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          </aside>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-wrap { padding: 28px 20px 60px; }
    .page-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 24px;
    }
    .page-head h1 { margin: 0 0 4px; font-size: 26px; }
    .stats-row { margin-bottom: 28px; }
    .stat-card { display: flex; flex-direction: column; gap: 6px; }
    .stat-label { font-size: 13px; color: var(--text-muted); font-weight: 500; }
    .stat-value { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; }
    .dash-grid { display: grid; grid-template-columns: 1fr 340px; gap: 24px; align-items: start; }
    @media (max-width: 960px) { .dash-grid { grid-template-columns: 1fr; } }
    .section-block { margin-bottom: 28px; }
    .section-block h2 { margin: 0 0 14px; font-size: 19px; }
    .event-list { display: flex; flex-direction: column; gap: 12px; }
    .event-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
    }
    .muted-row { opacity: 0.85; }
    .event-row-top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 4px; }
    .event-row-top h3 { margin: 0; font-size: 17px; }
    .event-row-meta { display: flex; flex-wrap: wrap; gap: 10px; font-size: 13px; color: var(--text-muted); }
    .event-row-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .recent-list { display: flex; flex-direction: column; gap: 12px; }
    .recent-item { padding-bottom: 12px; border-bottom: 1px solid var(--border); }
    .recent-item:last-child { border-bottom: none; padding-bottom: 0; }
    .recent-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 14px; }
    .recent-sub { font-size: 13px; color: var(--text-muted); margin: 3px 0; }
    .recent-meta { display: flex; justify-content: space-between; font-size: 11px; color: var(--text-muted); }
  `],
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);
  auth = inject(AuthService);

  loading = signal(true);
  stats = signal({
    totalEvents: 0,
    activeEvents: 0,
    totalRegistrations: 0,
    upcomingCount: 0,
    pastCount: 0,
  });
  upcomingEvents = signal<EventItem[]>([]);
  pastEvents = signal<EventItem[]>([]);
  recentRegistrations = signal<any[]>([]);

  ngOnInit(): void {
    this.api.getDashboard().subscribe({
      next: (res) => {
        this.stats.set(res.stats);
        this.upcomingEvents.set(res.upcomingEvents);
        this.pastEvents.set(res.pastEvents);
        this.recentRegistrations.set(res.recentRegistrations);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
