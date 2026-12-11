import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { EventItem, RegistrationRecord, TicketCategory } from '../../core/models';
import { LandingRendererComponent } from '../../shared/landing-renderer/landing-renderer.component';

@Component({
  selector: 'app-public-event',
  imports: [CommonModule, RouterLink, DatePipe, LandingRendererComponent],
  template: `
    @if (loading()) {
      <div class="loading-box" style="min-height: 70vh;">
        <div class="spinner"></div>
        <span>Loading event page...</span>
      </div>
    } @else if (notFound()) {
      <div class="container" style="padding: 80px 20px; text-align: center;">
        <div class="card card-pad" style="max-width: 520px; margin: 0 auto;">
          <h1>Event Not Found</h1>
          <p class="form-hint">This event may be unpublished, cancelled, or unavailable.</p>
          <a routerLink="/" class="btn btn-primary" style="margin-top: 12px;">Explore Other Events</a>
        </div>
      </div>
    } @else if (confirmation(); as conf) {
      <div class="container" style="padding: 48px 20px;">
        <div class="card card-pad conf-card">
          <div class="conf-badge">✓ Registration Confirmed</div>
          <h1>You're in for {{ conf.event.name }}!</h1>
          <p class="form-hint">
            Save your Registration ID and QR Pass below. A confirmation email has been triggered to
            <strong>{{ conf.registration.participantEmail || 'your email' }}</strong>.
          </p>

          <div class="conf-grid">
            <div class="conf-details">
              <div><span>Registration ID</span><strong>{{ conf.registration.registrationId }}</strong></div>
              <div><span>Participant</span><strong>{{ conf.registration.participantName }}</strong></div>
              <div><span>Ticket Category</span><strong>{{ conf.registration.ticketCategoryName }}</strong></div>
              <div><span>Date & Time</span><strong>{{ conf.event.date | date: 'mediumDate' }} • {{ conf.event.startTime }}</strong></div>
              <div><span>Venue</span><strong>{{ conf.event.venue }}</strong></div>
            </div>

            <div class="qr-box">
              <img [src]="conf.qrDataUrl" alt="Event Ticket QR Code" />
              <button type="button" class="btn btn-primary btn-sm" (click)="downloadQr(conf.qrDataUrl, conf.registration.registrationId)">
                ⬇ Download QR Ticket
              </button>
            </div>
          </div>

          @if (conf.registration.emailPreviewUrl) {
            <div class="sandbox-email-note">
              Sandbox Email Preview:
              <a [href]="conf.registration.emailPreviewUrl" target="_blank" rel="noopener">
                Open Rendered Email ↗
              </a>
            </div>
          }

          <div class="conf-actions">
            <a [routerLink]="['/ticket', conf.registration.registrationId]" class="btn btn-secondary">
              View Full Ticket Pass
            </a>
            <button type="button" class="btn btn-secondary" (click)="resetConfirmation()">
              Back to Event Page
            </button>
          </div>
        </div>
      </div>
    } @else if (event(); as evt) {
      <app-landing-renderer
        [event]="evt"
        [ticketCategories]="ticketCategories()"
        [registrationStatus]="registrationStatus()"
        [submitting]="submitting()"
        [serverError]="serverError()"
        [serverFieldErrors]="serverFieldErrors()"
        (registerSubmitted)="onRegister($event)"
      />
    }
  `,
  styles: [`
    .conf-card { max-width: 760px; margin: 0 auto; padding: 32px; }
    .conf-badge {
      display: inline-block;
      padding: 6px 14px;
      background: var(--success-soft);
      color: #166534;
      border-radius: 999px;
      font-weight: 700;
      font-size: 13px;
      margin-bottom: 12px;
    }
    .conf-card h1 { margin: 0 0 8px; font-size: 28px; }
    .conf-grid {
      display: grid;
      grid-template-columns: 1fr 220px;
      gap: 24px;
      margin: 24px 0;
      padding: 20px;
      background: var(--surface-muted);
      border-radius: 12px;
      align-items: center;
    }
    @media (max-width: 640px) { .conf-grid { grid-template-columns: 1fr; } }
    .conf-details { display: flex; flex-direction: column; gap: 10px; }
    .conf-details div { display: flex; flex-direction: column; font-size: 14px; }
    .conf-details span { font-size: 12px; color: var(--text-muted); }
    .qr-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      background: #fff;
      padding: 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
    }
    .qr-box img { width: 170px; height: 170px; }
    .sandbox-email-note {
      padding: 10px 14px;
      background: var(--primary-soft);
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 18px;
    }
    .sandbox-email-note a { color: var(--primary); font-weight: 700; text-decoration: underline; }
    .conf-actions { display: flex; flex-wrap: wrap; gap: 10px; }
  `],
})
export class PublicEventComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  loading = signal(true);
  notFound = signal(false);
  submitting = signal(false);
  serverError = signal('');
  serverFieldErrors = signal<Record<string, string>>({});

  event = signal<EventItem | null>(null);
  ticketCategories = signal<TicketCategory[]>([]);
  registrationStatus = signal({ isOpen: true, reason: '' });

  confirmation = signal<{
    registration: RegistrationRecord;
    event: EventItem;
    qrDataUrl: string;
  } | null>(null);

  private slug = '';

  ngOnInit(): void {
    this.slug = this.route.snapshot.paramMap.get('slug') || '';
    this.loadEvent();
  }

  loadEvent(): void {
    this.loading.set(true);
    this.api.getPublicEventBySlug(this.slug).subscribe({
      next: (res) => {
        this.event.set(res.event);
        this.ticketCategories.set(res.ticketCategories);
        this.registrationStatus.set(res.registrationStatus);
        this.loading.set(false);
      },
      error: () => {
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }

  onRegister(payload: { ticketCategoryId: string; answers: Record<string, any> }): void {
    this.submitting.set(true);
    this.serverError.set('');
    this.serverFieldErrors.set({});

    this.api.registerForEvent(this.slug, payload.ticketCategoryId, payload.answers).subscribe({
      next: (res) => {
        this.confirmation.set({
          registration: res.registration,
          event: res.event,
          qrDataUrl: res.qrDataUrl,
        });
        this.submitting.set(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: (err) => {
        this.serverError.set(err?.error?.message || 'Could not complete registration');
        if (err?.error?.errors) {
          this.serverFieldErrors.set(err.error.errors);
        }
        this.submitting.set(false);
      },
    });
  }

  downloadQr(dataUrl: string, regId: string): void {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${regId}-ticket-qr.png`;
    a.click();
  }

  resetConfirmation(): void {
    this.confirmation.set(null);
    this.loadEvent();
  }
}
