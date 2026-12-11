import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { EventItem, RegistrationRecord } from '../../core/models';

@Component({
  selector: 'app-event-manage',
  imports: [CommonModule, FormsModule, RouterLink, DatePipe],
  template: `
    @if (loading()) {
      <div class="loading-box">
        <div class="spinner"></div>
        <span>Loading event management dashboard...</span>
      </div>
    } @else if (event(); as evt) {
      <div class="container manage-wrap">
        <div class="manage-head">
          <div>
            <a routerLink="/dashboard" class="back-link">← Back to Dashboard</a>
            <div class="title-row">
              <h1>{{ evt.name }}</h1>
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
            <p class="form-hint">
              Public link:
              <a [routerLink]="['/event', evt.slug]" target="_blank" style="color: var(--primary); font-weight: 600;">
                /event/{{ evt.slug }} ↗
              </a>
            </p>
          </div>

          <div class="head-actions">
            <a [routerLink]="['/events', evt._id, 'builder']" class="btn btn-secondary">
              ✎ Edit Page, Form & Tickets
            </a>
            <button type="button" class="btn btn-secondary" (click)="togglePublish()">
              {{ evt.status === 'published' ? 'Unpublish' : 'Publish' }}
            </button>
            <button type="button" class="btn btn-secondary" (click)="toggleRegistrationsClosed()">
              {{ evt.registrationsClosed ? 'Reopen Registrations' : 'Close Registrations' }}
            </button>
            @if (evt.status !== 'cancelled') {
              <button type="button" class="btn btn-secondary" (click)="cancelEvent()">Cancel Event</button>
            }
            <button type="button" class="btn btn-danger" (click)="deleteEvent()">Delete</button>
          </div>
        </div>

        <!-- Per-event stats -->
        <div class="grid-3 stats-row">
          <div class="card card-pad">
            <span class="stat-label">Total Registrations</span>
            <strong class="stat-value">{{ analytics()?.stats?.totalRegistrations || 0 }}</strong>
          </div>
          <div class="card card-pad">
            <span class="stat-label">Seats Remaining</span>
            <strong class="stat-value" style="color: var(--success);">
              {{ analytics()?.stats?.seatsRemaining ?? 0 }}
            </strong>
          </div>
          <div class="card card-pad">
            <span class="stat-label">Effective Capacity</span>
            <strong class="stat-value">{{ analytics()?.stats?.effectiveMax || evt.maxRegistrations }}</strong>
          </div>
        </div>

        <div class="analytics-grid">
          <!-- Ticket Breakdown -->
          <div class="card card-pad">
            <h2 style="margin-top: 0; font-size: 18px;">Registrations by Ticket Category</h2>
            <div class="breakdown-list">
              @for (t of analytics()?.ticketBreakdown || []; track t.id) {
                <div class="breakdown-item">
                  <div class="breakdown-top">
                    <strong>{{ t.name }}</strong>
                    <span>{{ t.registeredCount }} / {{ t.capacity }} ({{ t.remainingSeats }} left)</span>
                  </div>
                  <div class="progress-track">
                    <div
                      class="progress-fill"
                      [style.width.%]="t.capacity ? (t.registeredCount / t.capacity) * 100 : 0"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Bonus: Registrations Over Time Chart -->
          <div class="card card-pad">
            <h2 style="margin-top: 0; font-size: 18px;">Registrations Over Time (Chart)</h2>
            @if ((analytics()?.registrationsOverTime || []).length === 0) {
              <p class="form-hint">Chart will appear as participants register.</p>
            } @else {
              <div class="bar-chart">
                @for (point of analytics()?.registrationsOverTime || []; track point.date) {
                  <div class="bar-col">
                    <span class="bar-count">{{ point.count }}</span>
                    <div
                      class="bar-rect"
                      [style.height.%]="maxDailyCount() ? (point.count / maxDailyCount()) * 100 : 10"
                    ></div>
                    <span class="bar-date">{{ point.date.slice(5) }}</span>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- Participant Management -->
        <div class="card card-pad">
          <div class="part-head">
            <h2 style="margin: 0; font-size: 19px;">Participants ({{ registrations().length }})</h2>
            <button type="button" class="btn btn-primary btn-sm" (click)="exportCsv()">
              ⬇ Export Participants to CSV
            </button>
          </div>

          <div class="filter-bar">
            <input
              type="search"
              class="form-control"
              placeholder="Search name, email, phone, or ID..."
              [(ngModel)]="filters.search"
              (ngModelChange)="loadRegistrations()"
            />
            <select
              class="form-control"
              [(ngModel)]="filters.ticketCategoryId"
              (ngModelChange)="loadRegistrations()"
            >
              <option value="">All Ticket Categories</option>
              @for (t of analytics()?.ticketBreakdown || []; track t.id) {
                <option [value]="t.id">{{ t.name }}</option>
              }
            </select>
            <input
              type="date"
              class="form-control"
              [(ngModel)]="filters.from"
              (ngModelChange)="loadRegistrations()"
              title="From date"
            />
            <input
              type="date"
              class="form-control"
              [(ngModel)]="filters.to"
              (ngModelChange)="loadRegistrations()"
              title="To date"
            />
          </div>

          @if (registrations().length === 0) {
            <div class="empty-state">
              <p>No participants match the current filters.</p>
            </div>
          } @else {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Registration ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Ticket</th>
                    <th>Registered</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (reg of registrations(); track reg._id) {
                    <tr>
                      <td><code>{{ reg.registrationId }}</code></td>
                      <td><strong>{{ reg.participantName }}</strong></td>
                      <td>{{ reg.participantEmail || '—' }}</td>
                      <td>{{ reg.participantPhone || '—' }}</td>
                      <td><span class="badge badge-primary">{{ reg.ticketCategoryName }}</span></td>
                      <td>{{ reg.createdAt | date: 'short' }}</td>
                      <td>
                        <button type="button" class="btn btn-secondary btn-sm" (click)="selectedParticipant.set(reg)">
                          View Details
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </div>

      <!-- Participant Details Modal -->
      @if (selectedParticipant(); as p) {
        <div class="modal-backdrop" (click)="selectedParticipant.set(null)">
          <div class="card card-pad modal-card" (click)="$event.stopPropagation()">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px;">
              <div>
                <h2 style="margin: 0;">{{ p.participantName }}</h2>
                <span class="form-hint">{{ p.registrationId }} • {{ p.ticketCategoryName }}</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" (click)="selectedParticipant.set(null)">
                Close
              </button>
            </div>
            <div class="answers-modal-list">
              @for (ans of p.answers; track ans.fieldId) {
                <div class="ans-modal-row">
                  <span class="ans-k">{{ ans.label }}</span>
                  <span class="ans-v">
                    @if (ans.type === 'file' && ans.value) {
                      <a [href]="api.resolveAssetUrl(ans.value)" target="_blank" style="color: var(--primary);">
                        Open Uploaded File ↗
                      </a>
                    } @else {
                      {{ formatAnswer(ans.value) }}
                    }
                  </span>
                </div>
              }
            </div>
          </div>
        </div>
      }
    }
  `,
  styles: [`
    .manage-wrap { padding: 28px 20px 64px; }
    .manage-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 24px;
    }
    .back-link { font-size: 13px; color: var(--primary); font-weight: 600; }
    .title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 6px; }
    .title-row h1 { margin: 0; font-size: 26px; }
    .head-actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .stats-row { margin-bottom: 20px; }
    .stat-label { font-size: 13px; color: var(--text-muted); font-weight: 500; display: block; }
    .stat-value { font-size: 28px; font-weight: 800; }
    .analytics-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    @media (max-width: 820px) { .analytics-grid { grid-template-columns: 1fr; } }
    .breakdown-list { display: flex; flex-direction: column; gap: 12px; }
    .breakdown-top { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; }
    .progress-track { height: 8px; background: var(--surface-muted); border-radius: 999px; overflow: hidden; }
    .progress-fill { height: 100%; background: var(--primary); border-radius: 999px; }
    .bar-chart { display: flex; align-items: flex-end; gap: 12px; height: 150px; padding-top: 20px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; justify-content: flex-end; gap: 4px; }
    .bar-rect { width: 100%; max-width: 36px; min-height: 6px; background: linear-gradient(180deg, var(--primary), var(--accent)); border-radius: 6px 6px 0 0; }
    .bar-count { font-size: 11px; font-weight: 700; }
    .bar-date { font-size: 11px; color: var(--text-muted); }
    .part-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
    .filter-bar { display: grid; grid-template-columns: 2fr 1.2fr 1fr 1fr; gap: 10px; margin-bottom: 18px; }
    @media (max-width: 820px) { .filter-bar { grid-template-columns: 1fr; } }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.55);
      display: grid;
      place-items: center;
      padding: 20px;
      z-index: 200;
    }
    .modal-card { width: 100%; max-width: 560px; max-height: 85vh; overflow-y: auto; }
    .answers-modal-list { border: 1px solid var(--border); border-radius: 10px; }
    .ans-modal-row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 14px; border-bottom: 1px solid var(--border); font-size: 14px; }
    .ans-modal-row:last-child { border-bottom: none; }
    .ans-k { color: var(--text-muted); }
    .ans-v { font-weight: 600; text-align: right; }
  `],
})
export class EventManageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  api = inject(ApiService);
  private toast = inject(ToastService);

  loading = signal(true);
  event = signal<EventItem | null>(null);
  analytics = signal<any>(null);
  registrations = signal<RegistrationRecord[]>([]);
  selectedParticipant = signal<RegistrationRecord | null>(null);

  filters = { search: '', ticketCategoryId: '', from: '', to: '' };
  private eventId = '';

  ngOnInit(): void {
    this.eventId = this.route.snapshot.paramMap.get('id') || '';
    this.loadAll();
  }

  loadAll(): void {
    this.api.getEvent(this.eventId).subscribe({
      next: (res) => {
        this.event.set(res.event);
        this.loading.set(false);
      },
      error: () => {
        this.toast.error('Event not found');
        this.loading.set(false);
      },
    });
    this.api.getEventAnalytics(this.eventId).subscribe({
      next: (res) => this.analytics.set(res),
    });
    this.loadRegistrations();
  }

  loadRegistrations(): void {
    this.api.getEventRegistrations(this.eventId, this.filters).subscribe({
      next: (res) => this.registrations.set(res.registrations),
    });
  }

  maxDailyCount(): number {
    const rows = this.analytics()?.registrationsOverTime || [];
    return rows.reduce((max: number, r: any) => Math.max(max, r.count), 0);
  }

  formatAnswer(val: any): string {
    if (Array.isArray(val)) return val.join(', ');
    return String(val || '—');
  }

  exportCsv(): void {
    this.api.exportRegistrationsCsv(this.eventId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.event()?.slug || 'event'}-registrations.csv`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: () => this.toast.error('Failed to export CSV'),
    });
  }

  togglePublish(): void {
    const evt = this.event();
    if (!evt) return;
    const status = evt.status === 'published' ? 'draft' : 'published';
    this.api.updateEventStatus(evt._id, { status }).subscribe({
      next: (res) => {
        evt.status = res.event.status;
        this.toast.success(`Event is now ${status}`);
      },
      error: (err) => this.toast.error(err?.error?.message || 'Status update failed'),
    });
  }

  toggleRegistrationsClosed(): void {
    const evt = this.event();
    if (!evt) return;
    this.api
      .updateEventStatus(evt._id, { registrationsClosed: !evt.registrationsClosed })
      .subscribe({
        next: (res) => {
          evt.registrationsClosed = res.event.registrationsClosed;
          this.toast.success(
            evt.registrationsClosed ? 'Registrations closed' : 'Registrations reopened'
          );
        },
        error: (err) => this.toast.error(err?.error?.message || 'Update failed'),
      });
  }

  cancelEvent(): void {
    const evt = this.event();
    if (!evt || !confirm('Cancel this event? Visitors will no longer be able to register.')) return;
    this.api.updateEventStatus(evt._id, { status: 'cancelled' }).subscribe({
      next: (res) => {
        evt.status = res.event.status;
        this.toast.success('Event cancelled');
      },
    });
  }

  deleteEvent(): void {
    const evt = this.event();
    if (!evt || !confirm('Permanently delete this event and all its registrations?')) return;
    this.api.deleteEvent(evt._id).subscribe({
      next: () => {
        this.toast.success('Event deleted');
        this.router.navigate(['/dashboard']);
      },
      error: () => this.toast.error('Failed to delete event'),
    });
  }
}
