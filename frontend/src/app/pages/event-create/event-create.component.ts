import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-event-create',
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="container create-wrap">
      <div class="create-head">
        <div>
          <a routerLink="/dashboard" class="back-link">← Back to Dashboard</a>
          <h1>Create New Event</h1>
          <p class="form-hint">Follow the 4 quick steps to launch your event workspace.</p>
        </div>
        <div class="steps-pills">
          @for (s of [1, 2, 3, 4]; track s) {
            <button
              type="button"
              class="step-pill"
              [class.active]="step() === s"
              [class.done]="step() > s"
              (click)="goToStep(s)"
            >
              Step {{ s }}
            </button>
          }
        </div>
      </div>

      @if (errorMsg()) {
        <div class="alert-error">{{ errorMsg() }}</div>
      }

      <div class="card card-pad">
        @switch (step()) {
          @case (1) {
            <h2>1. Basic Event Details</h2>
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Event Name *</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="model.name"
                  placeholder="e.g. TechFest 2027"
                />
              </div>
              <div class="form-group">
                <label class="form-label">Category *</label>
                <select class="form-control" [(ngModel)]="model.category">
                  <option value="Conference">Conference</option>
                  <option value="Workshop">Workshop</option>
                  <option value="Hackathon">Hackathon</option>
                  <option value="Cultural">Cultural</option>
                  <option value="Meetup">Meetup</option>
                  <option value="Webinar">Webinar</option>
                  <option value="Sports">Sports</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Custom Public URL Slug (optional)</label>
              <div class="slug-preview">
                <span class="slug-prefix">/event/</span>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="model.slug"
                  placeholder="auto-generated-from-name"
                />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Event Description *</label>
              <textarea
                rows="4"
                class="form-control"
                [(ngModel)]="model.description"
                placeholder="Describe what participants will learn, experience, or build..."
              ></textarea>
            </div>

            <div class="step-actions">
              <span></span>
              <button type="button" class="btn btn-primary" (click)="nextFromStep1()">
                Next: Schedule & Venue →
              </button>
            </div>
          }

          @case (2) {
            <h2>2. Date, Time, Venue & Contact</h2>
            <div class="grid-3">
              <div class="form-group">
                <label class="form-label">Event Date *</label>
                <input type="date" class="form-control" [(ngModel)]="model.date" />
              </div>
              <div class="form-group">
                <label class="form-label">Start Time *</label>
                <input type="text" class="form-control" [(ngModel)]="model.startTime" placeholder="10:00 AM" />
              </div>
              <div class="form-group">
                <label class="form-label">End Time *</label>
                <input type="text" class="form-control" [(ngModel)]="model.endTime" placeholder="05:00 PM" />
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Event Mode *</label>
                <select class="form-control" [(ngModel)]="model.mode">
                  <option value="offline">Offline (In-Person)</option>
                  <option value="online">Online (Virtual)</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Venue / Meeting Location *</label>
                <input
                  type="text"
                  class="form-control"
                  [(ngModel)]="model.venue"
                  placeholder="Convention Hall / Zoom Link"
                />
              </div>
            </div>

            <div class="grid-3">
              <div class="form-group">
                <label class="form-label">Organizer Name / Team</label>
                <input type="text" class="form-control" [(ngModel)]="model.organizerDetails" />
              </div>
              <div class="form-group">
                <label class="form-label">Contact Email *</label>
                <input type="email" class="form-control" [(ngModel)]="model.contactEmail" />
              </div>
              <div class="form-group">
                <label class="form-label">Contact Phone *</label>
                <input type="tel" class="form-control" [(ngModel)]="model.contactPhone" />
              </div>
            </div>

            <div class="step-actions">
              <button type="button" class="btn btn-secondary" (click)="step.set(1)">← Back</button>
              <button type="button" class="btn btn-primary" (click)="nextFromStep2()">
                Next: Media & Visuals →
              </button>
            </div>
          }

          @case (3) {
            <h2>3. Event Media & Gallery (Optional)</h2>
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Event Banner Image</label>
                <input type="file" accept="image/*" class="form-control" (change)="uploadSingle('bannerUrl', $event)" />
                @if (model.bannerUrl) {
                  <img [src]="api.resolveAssetUrl(model.bannerUrl)" alt="Banner preview" class="media-preview" />
                }
              </div>

              <div class="form-group">
                <label class="form-label">Event Logo</label>
                <input type="file" accept="image/*" class="form-control" (change)="uploadSingle('logoUrl', $event)" />
                @if (model.logoUrl) {
                  <img [src]="api.resolveAssetUrl(model.logoUrl)" alt="Logo preview" class="media-preview logo-prev" />
                }
              </div>
            </div>

            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">Bonus: Multiple Gallery Images</label>
                <input type="file" accept="image/*" multiple class="form-control" (change)="uploadGallery($event)" />
                @if (model.galleryImages.length > 0) {
                  <div class="gallery-mini">
                    @for (img of model.galleryImages; track $index) {
                      <img [src]="api.resolveAssetUrl(img)" alt="Gallery item" />
                    }
                  </div>
                }
              </div>

              <div class="form-group">
                <label class="form-label">Bonus: Promotional Video URL</label>
                <input
                  type="url"
                  class="form-control"
                  [(ngModel)]="model.promoVideoUrl"
                  placeholder="https://youtube.com/watch?v=..."
                />
              </div>
            </div>

            <div class="step-actions">
              <button type="button" class="btn btn-secondary" (click)="step.set(2)">← Back</button>
              <button type="button" class="btn btn-primary" (click)="step.set(4)">
                Next: Tickets & Capacity →
              </button>
            </div>
          }

          @case (4) {
            <h2>4. Ticket Categories & Registration Capacity</h2>
            <div class="grid-3">
              <div class="form-group">
                <label class="form-label">Maximum Event Registrations *</label>
                <input type="number" min="1" class="form-control" [(ngModel)]="model.maxRegistrations" />
              </div>
              <div class="form-group">
                <label class="form-label">Registration Start Date (optional)</label>
                <input type="date" class="form-control" [(ngModel)]="model.registrationStartDate" />
              </div>
              <div class="form-group">
                <label class="form-label">Registration End Date (optional)</label>
                <input type="date" class="form-control" [(ngModel)]="model.registrationEndDate" />
              </div>
            </div>

            <div class="tickets-header">
              <strong>Free Ticket Categories</strong>
              <button type="button" class="btn btn-secondary btn-sm" (click)="addTicketRow()">
                + Add Category
              </button>
            </div>

            <div class="ticket-rows">
              @for (t of ticketCategories; track $index) {
                <div class="ticket-row-card">
                  <div class="grid-3">
                    <div class="form-group" style="margin-bottom: 0;">
                      <label class="form-label">Category Name *</label>
                      <input type="text" class="form-control" [(ngModel)]="t.name" placeholder="e.g. Student Pass" />
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                      <label class="form-label">Seat Capacity *</label>
                      <input type="number" min="1" class="form-control" [(ngModel)]="t.capacity" />
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                      <label class="form-label">Description</label>
                      <div style="display: flex; gap: 8px;">
                        <input type="text" class="form-control" [(ngModel)]="t.description" placeholder="Optional note" />
                        @if (ticketCategories.length > 1) {
                          <button type="button" class="btn btn-secondary btn-sm" (click)="removeTicketRow($index)">
                            ✕
                          </button>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              }
            </div>

            <div class="step-actions">
              <button type="button" class="btn btn-secondary" (click)="step.set(3)">← Back</button>
              <button type="button" class="btn btn-primary" [disabled]="submitting()" (click)="submit()">
                {{ submitting() ? 'Creating Event...' : 'Create Event & Open Page Builder →' }}
              </button>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [`
    .create-wrap { padding: 28px 20px 64px; max-width: 960px; }
    .create-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 20px;
    }
    .back-link { font-size: 13px; color: var(--primary); font-weight: 600; }
    .create-head h1 { margin: 6px 0 4px; font-size: 26px; }
    .steps-pills { display: flex; gap: 8px; flex-wrap: wrap; }
    .step-pill {
      padding: 6px 14px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: #fff;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .step-pill.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .step-pill.done { background: var(--primary-soft); color: var(--primary); border-color: var(--primary-soft); }
    .alert-error {
      background: var(--danger-soft);
      color: #991b1b;
      padding: 10px 14px;
      border-radius: 8px;
      margin-bottom: 16px;
      font-size: 13px;
    }
    h2 { margin: 0 0 18px; font-size: 20px; }
    .slug-preview { display: flex; align-items: center; gap: 6px; }
    .slug-prefix { font-size: 13px; color: var(--text-muted); font-weight: 600; }
    .step-actions {
      display: flex;
      justify-content: space-between;
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid var(--border);
    }
    .media-preview { margin-top: 8px; max-height: 130px; border-radius: 8px; object-fit: cover; }
    .logo-prev { width: 80px; height: 80px; object-fit: contain; border: 1px solid var(--border); }
    .gallery-mini { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .gallery-mini img { width: 64px; height: 48px; object-fit: cover; border-radius: 6px; }
    .tickets-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 12px 0;
    }
    .ticket-rows { display: flex; flex-direction: column; gap: 10px; }
    .ticket-row-card {
      padding: 14px;
      background: var(--surface-muted);
      border-radius: 10px;
      border: 1px solid var(--border);
    }
  `],
})
export class EventCreateComponent {
  api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);

  step = signal(1);
  submitting = signal(false);
  errorMsg = signal('');

  model = {
    name: '',
    slug: '',
    category: 'Conference',
    description: '',
    date: '',
    startTime: '10:00 AM',
    endTime: '05:00 PM',
    mode: 'offline',
    venue: '',
    organizerDetails: this.auth.organization()?.name || '',
    contactEmail: this.auth.organization()?.email || '',
    contactPhone: this.auth.organization()?.phone || '',
    bannerUrl: '',
    logoUrl: '',
    galleryImages: [] as string[],
    promoVideoUrl: '',
    maxRegistrations: 200,
    registrationStartDate: '',
    registrationEndDate: '',
  };

  ticketCategories = [
    { name: 'General Admission', capacity: 100, description: 'Free standard entry pass' },
    { name: 'Student Pass', capacity: 50, description: 'For college students' },
  ];

  goToStep(target: number): void {
    if (target < this.step()) {
      this.errorMsg.set('');
      this.step.set(target);
    }
  }

  nextFromStep1(): void {
    if (this.model.name.trim().length < 3 || !this.model.description.trim()) {
      this.errorMsg.set('Please enter an event name (min 3 chars) and description.');
      return;
    }
    this.errorMsg.set('');
    this.step.set(2);
  }

  nextFromStep2(): void {
    if (!this.model.date || !this.model.startTime.trim() || !this.model.endTime.trim() || !this.model.venue.trim()) {
      this.errorMsg.set('Please fill in event date, start time, end time, and venue.');
      return;
    }
    this.errorMsg.set('');
    this.step.set(3);
  }

  uploadSingle(field: 'bannerUrl' | 'logoUrl', evt: Event): void {
    const file = (evt.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.api.uploadOrgImage(file).subscribe({
      next: (res) => {
        this.model[field] = res.url;
        this.toast.success('Image uploaded');
      },
      error: (err) => this.toast.error(err?.error?.message || 'Upload failed'),
    });
  }

  uploadGallery(evt: Event): void {
    const files = Array.from((evt.target as HTMLInputElement).files || []);
    for (const file of files) {
      this.api.uploadOrgImage(file).subscribe({
        next: (res) => {
          this.model.galleryImages = [...this.model.galleryImages, res.url];
        },
        error: (err) => this.toast.error(err?.error?.message || 'Gallery upload failed'),
      });
    }
  }

  addTicketRow(): void {
    this.ticketCategories.push({ name: '', capacity: 50, description: '' });
  }

  removeTicketRow(idx: number): void {
    this.ticketCategories.splice(idx, 1);
  }

  submit(): void {
    const validTickets = this.ticketCategories.filter((t) => t.name.trim() && Number(t.capacity) >= 1);
    if (validTickets.length === 0) {
      this.errorMsg.set('Add at least one valid ticket category with capacity >= 1.');
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set('');

    this.api
      .createEvent({
        ...this.model,
        ticketCategories: validTickets,
      })
      .subscribe({
        next: (res) => {
          this.toast.success('Event created! Customize your landing page and registration form.');
          this.router.navigate(['/events', res.event._id, 'builder']);
        },
        error: (err) => {
          this.errorMsg.set(err?.error?.message || 'Failed to create event');
          this.submitting.set(false);
        },
      });
  }
}
