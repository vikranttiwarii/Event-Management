import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { EventItem } from '../../core/models';

@Component({
  selector: 'app-explore',
  imports: [CommonModule, RouterLink, FormsModule, DatePipe],
  template: `
    <section class="hero-band">
      <div class="container hero-content">
        <span class="hero-pill">Free Event Publishing & Dynamic Registration Platform</span>
        <h1>Build stunning event pages & collect registrations in minutes.</h1>
        <p>
          Create your organization workspace, customize no-code landing pages, configure custom
          registration forms, manage free ticket capacities, and issue QR passes.
        </p>
        <div class="hero-actions">
          @if (auth.isOrgAuthenticated()) {
            <a routerLink="/dashboard" class="btn btn-primary">Go to Dashboard</a>
            <a routerLink="/events/new" class="btn btn-secondary">Create New Event</a>
          } @else {
            <a routerLink="/register" class="btn btn-primary">Create Organization Account</a>
            <a routerLink="/login" class="btn btn-secondary">Organization Login</a>
          }
        </div>
      </div>
    </section>

    <section class="container section-space">
      <div class="lookup-bar card card-pad">
        <div>
          <strong>Already registered?</strong>
          <span class="form-hint"> Retrieve your QR pass using your Registration ID.</span>
        </div>
        <form class="lookup-form" (ngSubmit)="lookupTicket()">
          <input
            type="text"
            class="form-control"
            placeholder="e.g. EVT-2026-DEMO01"
            [(ngModel)]="ticketLookupId"
            name="ticketLookupId"
          />
          <button type="submit" class="btn btn-secondary">Find Ticket</button>
        </form>
      </div>

      <div class="section-head">
        <div>
          <h2>Published Public Events</h2>
          <p class="form-hint">Open any event landing page below to view details and register for free.</p>
        </div>
        <input
          type="search"
          class="form-control search-input"
          placeholder="Search events by name, category, or city..."
          [(ngModel)]="searchTerm"
        />
      </div>

      @if (loading()) {
        <div class="loading-box">
          <div class="spinner"></div>
          <span>Loading published events...</span>
        </div>
      } @else if (filteredEvents().length === 0) {
        <div class="empty-state">
          <h3>No published events match your search</h3>
          <p>Sign up as an organization to publish your first event landing page.</p>
          <a routerLink="/register" class="btn btn-primary" style="margin-top: 12px;">Host an Event</a>
        </div>
      } @else {
        <div class="grid-3">
          @for (evt of filteredEvents(); track evt._id) {
            <article class="card event-card">
              <div class="event-cover" [style.backgroundImage]="evt.bannerUrl ? 'url(' + api.resolveAssetUrl(evt.bannerUrl) + ')' : ''">
                @if (!evt.bannerUrl) {
                  <span class="cover-fallback">{{ evt.category }}</span>
                }
                <span class="badge badge-primary mode-badge">{{ evt.mode | uppercase }}</span>
              </div>
              <div class="event-body">
                <div class="event-meta">
                  <span>{{ evt.date | date: 'mediumDate' }}</span>
                  <span>•</span>
                  <span>{{ evt.startTime }}</span>
                </div>
                <h3>{{ evt.name }}</h3>
                <p class="event-desc">{{ evt.description }}</p>
                <div class="event-footer">
                  <span class="org-mini">
                    @if (evt.organizationId?.name) {
                      By {{ evt.organizationId.name }}
                    }
                  </span>
                  <a [routerLink]="['/event', evt.slug]" class="btn btn-primary btn-sm">
                    View & Register →
                  </a>
                </div>
              </div>
            </article>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .hero-band {
      background: linear-gradient(135deg, #eef2ff 0%, #f8fafc 60%, #ecfeff 100%);
      border-bottom: 1px solid var(--border);
      padding: 64px 0 56px;
    }
    .hero-content { max-width: 780px; }
    .hero-pill {
      display: inline-block;
      padding: 6px 14px;
      border-radius: 999px;
      background: #fff;
      border: 1px solid var(--border);
      color: var(--primary);
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 16px;
    }
    h1 {
      font-size: clamp(28px, 4vw, 44px);
      line-height: 1.15;
      margin: 0 0 14px;
      letter-spacing: -0.02em;
    }
    .hero-content p {
      font-size: 17px;
      color: var(--text-muted);
      margin: 0 0 24px;
    }
    .hero-actions { display: flex; flex-wrap: wrap; gap: 12px; }
    .section-space { padding: 36px 20px 64px; }
    .lookup-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 32px;
    }
    .lookup-form { display: flex; gap: 8px; flex: 1; max-width: 380px; }
    .section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 24px;
    }
    .section-head h2 { margin: 0 0 4px; }
    .search-input { max-width: 320px; }
    .event-card { overflow: hidden; display: flex; flex-direction: column; }
    .event-cover {
      height: 160px;
      background: linear-gradient(135deg, #4f46e5, #06b6d4);
      background-size: cover;
      background-position: center;
      position: relative;
      display: grid;
      place-items: center;
    }
    .cover-fallback {
      color: rgba(255, 255, 255, 0.9);
      font-weight: 700;
      font-size: 18px;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .mode-badge { position: absolute; top: 12px; right: 12px; background: rgba(255,255,255,0.92); }
    .event-body { padding: 18px; display: flex; flex-direction: column; flex: 1; }
    .event-meta { display: flex; gap: 8px; font-size: 12px; font-weight: 600; color: var(--primary); margin-bottom: 6px; }
    .event-body h3 { margin: 0 0 8px; font-size: 18px; }
    .event-desc {
      margin: 0 0 16px;
      color: var(--text-muted);
      font-size: 14px;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      flex: 1;
    }
    .event-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }
    .org-mini { font-size: 12px; color: var(--text-muted); font-weight: 500; }
  `],
})
export class ExploreComponent implements OnInit {
  api = inject(ApiService);
  auth = inject(AuthService);
  private router = inject(Router);

  loading = signal(true);
  events = signal<EventItem[]>([]);
  searchTerm = '';
  ticketLookupId = '';

  ngOnInit(): void {
    this.api.getPublicEvents().subscribe({
      next: (res) => {
        this.events.set(res.events || []);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  filteredEvents(): EventItem[] {
    const q = this.searchTerm.trim().toLowerCase();
    if (!q) return this.events();
    return this.events().filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q)
    );
  }

  lookupTicket(): void {
    const code = this.ticketLookupId.trim();
    if (!code) return;
    this.router.navigate(['/ticket', code]);
  }
}
