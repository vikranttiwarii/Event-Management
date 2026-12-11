import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { EventItem, RegistrationRecord } from '../../core/models';

@Component({
  selector: 'app-ticket-confirmation',
  imports: [CommonModule, RouterLink, DatePipe],
  template: `
    <div class="container" style="padding: 40px 20px;">
      @if (loading()) {
        <div class="loading-box">
          <div class="spinner"></div>
          <span>Loading ticket pass...</span>
        </div>
      } @else if (notFound()) {
        <div class="card card-pad" style="max-width: 500px; margin: 0 auto; text-align: center;">
          <h2>Ticket Not Found</h2>
          <p class="form-hint">We couldn't find a registration with that ID.</p>
          <a routerLink="/" class="btn btn-primary">Explore Events</a>
        </div>
      } @else if (ticketData(); as data) {
        <div class="card card-pad pass-card">
          <div class="pass-head">
            <div>
              <span class="badge badge-success">Verified Event Pass</span>
              <h1>{{ data.event.name }}</h1>
              <p class="form-hint">
                {{ data.event.date | date: 'fullDate' }} • {{ data.event.startTime }} – {{ data.event.endTime }}
                • {{ data.event.venue }}
              </p>
            </div>
            <div class="pass-qr">
              <img [src]="data.qrDataUrl" alt="Ticket QR" />
              <button type="button" class="btn btn-primary btn-sm" (click)="downloadQr(data.qrDataUrl, data.registration.registrationId)">
                ⬇ Download QR
              </button>
            </div>
          </div>

          <div class="pass-meta-grid">
            <div><span>Registration ID</span><strong>{{ data.registration.registrationId }}</strong></div>
            <div><span>Ticket Category</span><strong>{{ data.registration.ticketCategoryName }}</strong></div>
            <div><span>Participant</span><strong>{{ data.registration.participantName }}</strong></div>
            <div><span>Registered On</span><strong>{{ data.registration.createdAt | date: 'medium' }}</strong></div>
          </div>

          <h3 style="margin: 22px 0 10px;">Submitted Details</h3>
          <div class="answers-list">
            @for (ans of data.registration.answers; track ans.fieldId) {
              <div class="ans-row">
                <span class="ans-label">{{ ans.label }}</span>
                <span class="ans-val">{{ formatVal(ans.value) }}</span>
              </div>
            }
          </div>

          <div style="margin-top: 22px; display: flex; gap: 10px;">
            <a [routerLink]="['/event', data.event.slug]" class="btn btn-secondary">Back to Event Page</a>
            <button type="button" class="btn btn-secondary" (click)="printPass()">Print Pass</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .pass-card { max-width: 780px; margin: 0 auto; padding: 28px; }
    .pass-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 20px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }
    .pass-head h1 { margin: 8px 0 4px; font-size: 24px; }
    .pass-qr { display: flex; flex-direction: column; align-items: center; gap: 8px; }
    .pass-qr img { width: 150px; height: 150px; border: 1px solid var(--border); border-radius: 8px; }
    .pass-meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 14px;
      margin-top: 20px;
      padding: 16px;
      background: var(--surface-muted);
      border-radius: 10px;
    }
    .pass-meta-grid div { display: flex; flex-direction: column; font-size: 14px; }
    .pass-meta-grid span { font-size: 12px; color: var(--text-muted); }
    .answers-list { border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
    .ans-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      font-size: 14px;
    }
    .ans-row:last-child { border-bottom: none; }
    .ans-label { color: var(--text-muted); font-weight: 500; }
    .ans-val { font-weight: 600; text-align: right; }
  `],
})
export class TicketConfirmationComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);

  loading = signal(true);
  notFound = signal(false);
  ticketData = signal<{
    registration: RegistrationRecord;
    event: EventItem;
    qrDataUrl: string;
  } | null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('registrationId') || '';
    this.api.getPublicTicket(id).subscribe({
      next: (res) => {
        this.ticketData.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }

  formatVal(v: any): string {
    if (Array.isArray(v)) return v.join(', ');
    return String(v || '—');
  }

  downloadQr(dataUrl: string, regId: string): void {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${regId}-ticket-qr.png`;
    a.click();
  }

  printPass(): void {
    window.print();
  }
}
