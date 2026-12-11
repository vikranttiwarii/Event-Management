import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FormField, TicketCategory } from '../../core/models';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-dynamic-form-renderer',
  imports: [CommonModule, FormsModule],
  template: `
    <div class="reg-box" [style.borderRadius]="radiusPx">
      <div class="reg-head">
        <h3>Register for this Event</h3>
        <span class="free-pill" [style.background]="primaryColor + '18'" [style.color]="primaryColor">
          100% Free
        </span>
      </div>

      @if (!registrationStatus.isOpen && !previewMode) {
        <div class="closed-banner">
          <strong>Registration Unavailable</strong>
          <p>{{ registrationStatus.reason }}</p>
        </div>
      } @else {
        @if (previewMode) {
          <div class="preview-note">Preview Mode — Form submission is disabled until published.</div>
        }

        @if (serverError) {
          <div class="alert-error">{{ serverError }}</div>
        }

        <form (ngSubmit)="onSubmit()">
          <div class="ticket-section">
            <label class="field-label">Select Ticket Category *</label>
            <div class="ticket-grid">
              @for (ticket of ticketCategories; track ticket._id) {
                @let seatsLeft = ticket.remainingSeats ?? (ticket.capacity - ticket.registeredCount);
                <button
                  type="button"
                  class="ticket-option"
                  [class.selected]="selectedTicketId === ticket._id"
                  [class.sold-out]="seatsLeft <= 0"
                  [disabled]="seatsLeft <= 0"
                  [style.borderColor]="selectedTicketId === ticket._id ? primaryColor : ''"
                  (click)="selectedTicketId = ticket._id"
                >
                  <div class="ticket-top">
                    <strong>{{ ticket.name }}</strong>
                    <span class="seats-tag" [class.low]="seatsLeft > 0 && seatsLeft <= 10">
                      {{ seatsLeft > 0 ? seatsLeft + ' seats left' : 'Sold Out' }}
                    </span>
                  </div>
                  @if (ticket.description) {
                    <span class="ticket-desc">{{ ticket.description }}</span>
                  }
                </button>
              }
            </div>
            @if (fieldErrors()['__ticket']) {
              <span class="field-error">{{ fieldErrors()['__ticket'] }}</span>
            }
          </div>

          @for (field of sortedFields(); track field.id) {
            <div class="dyn-field">
              <label class="field-label">
                {{ field.label }}
                @if (field.required) {
                  <span class="req">*</span>
                }
              </label>

              @switch (field.type) {
                @case ('short_text') {
                  <input
                    type="text"
                    class="dyn-input"
                    [placeholder]="field.placeholder || ''"
                    [(ngModel)]="values[field.key]"
                    [name]="field.key"
                  />
                }
                @case ('long_text') {
                  <textarea
                    rows="3"
                    class="dyn-input"
                    [placeholder]="field.placeholder || ''"
                    [(ngModel)]="values[field.key]"
                    [name]="field.key"
                  ></textarea>
                }
                @case ('email') {
                  <input
                    type="email"
                    class="dyn-input"
                    [placeholder]="field.placeholder || 'you@example.com'"
                    [(ngModel)]="values[field.key]"
                    [name]="field.key"
                  />
                }
                @case ('phone') {
                  <input
                    type="tel"
                    class="dyn-input"
                    [placeholder]="field.placeholder || '+91 98765 43210'"
                    [(ngModel)]="values[field.key]"
                    [name]="field.key"
                  />
                }
                @case ('number') {
                  <input
                    type="number"
                    class="dyn-input"
                    [placeholder]="field.placeholder || ''"
                    [(ngModel)]="values[field.key]"
                    [name]="field.key"
                  />
                }
                @case ('date') {
                  <input
                    type="date"
                    class="dyn-input"
                    [(ngModel)]="values[field.key]"
                    [name]="field.key"
                  />
                }
                @case ('dropdown') {
                  <select class="dyn-input" [(ngModel)]="values[field.key]" [name]="field.key">
                    <option value="">{{ field.placeholder || 'Select an option...' }}</option>
                    @for (opt of field.options; track opt) {
                      <option [value]="opt">{{ opt }}</option>
                    }
                  </select>
                }
                @case ('radio') {
                  <div class="choice-list">
                    @for (opt of field.options; track opt) {
                      <label class="choice-item">
                        <input
                          type="radio"
                          [name]="field.key"
                          [value]="opt"
                          [(ngModel)]="values[field.key]"
                        />
                        <span>{{ opt }}</span>
                      </label>
                    }
                  </div>
                }
                @case ('checkbox') {
                  <div class="choice-list">
                    @for (opt of field.options; track opt) {
                      <label class="choice-item">
                        <input
                          type="checkbox"
                          [checked]="isCheckboxChecked(field.key, opt)"
                          (change)="toggleCheckbox(field.key, opt, $event)"
                        />
                        <span>{{ opt }}</span>
                      </label>
                    }
                  </div>
                }
                @case ('file') {
                  <div class="file-upload-box">
                    <input
                      type="file"
                      class="dyn-input"
                      [disabled]="previewMode || uploadingFileKey() === field.key"
                      (change)="onFileSelected(field.key, $event)"
                    />
                    @if (uploadingFileKey() === field.key) {
                      <span class="form-hint">Uploading file...</span>
                    } @else if (values[field.key]) {
                      <span class="file-done">Uploaded successfully</span>
                    }
                  </div>
                }
              }

              @if (fieldErrors()[field.key]) {
                <span class="field-error">{{ fieldErrors()[field.key] }}</span>
              }
            </div>
          }

          <button
            type="submit"
            class="submit-btn"
            [style.background]="primaryColor"
            [style.borderRadius]="radiusPx"
            [disabled]="submitting || previewMode"
          >
            {{ submitting ? 'Completing Registration...' : ctaText }}
          </button>
        </form>
      }
    </div>
  `,
  styles: [`
    .reg-box {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #e2e8f0;
      padding: 24px;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }
    .reg-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 18px;
    }
    .reg-head h3 { margin: 0; font-size: 20px; }
    .free-pill {
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
    }
    .closed-banner {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
      padding: 16px;
      border-radius: 10px;
    }
    .closed-banner p { margin: 6px 0 0; font-size: 14px; }
    .preview-note {
      background: #eef2ff;
      color: #3730a3;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 16px;
    }
    .alert-error {
      background: #fee2e2;
      color: #991b1b;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .ticket-section { margin-bottom: 18px; }
    .ticket-grid { display: flex; flex-direction: column; gap: 8px; margin-top: 6px; }
    .ticket-option {
      text-align: left;
      background: #f8fafc;
      border: 2px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      transition: all 0.15s ease;
    }
    .ticket-option.selected { background: #fff; }
    .ticket-option.sold-out { opacity: 0.55; cursor: not-allowed; }
    .ticket-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 14px; }
    .seats-tag { font-size: 12px; font-weight: 600; color: #16a34a; }
    .seats-tag.low { color: #d97706; }
    .ticket-desc { font-size: 12px; color: #64748b; }
    .dyn-field { margin-bottom: 14px; display: flex; flex-direction: column; gap: 5px; }
    .field-label { font-size: 13px; font-weight: 600; color: #1e293b; }
    .req { color: #dc2626; }
    .dyn-input {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 14px;
      background: #fff;
      color: #0f172a;
    }
    .dyn-input:focus { outline: none; border-color: #4f46e5; }
    .choice-list { display: flex; flex-direction: column; gap: 6px; padding-top: 4px; }
    .choice-item { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; cursor: pointer; }
    .field-error { color: #dc2626; font-size: 12px; font-weight: 500; }
    .file-done { font-size: 12px; color: #16a34a; font-weight: 600; }
    .submit-btn {
      width: 100%;
      padding: 12px 18px;
      border: none;
      color: #fff;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
      margin-top: 6px;
    }
    .submit-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  `],
})
export class DynamicFormRendererComponent implements OnChanges {
  private api = inject(ApiService);

  @Input() fields: FormField[] = [];
  @Input() ticketCategories: TicketCategory[] = [];
  @Input() registrationStatus: { isOpen: boolean; reason: string } = { isOpen: true, reason: '' };
  @Input() primaryColor = '#4f46e5';
  @Input() radiusPx = '12px';
  @Input() ctaText = 'Complete Registration';
  @Input() previewMode = false;
  @Input() submitting = false;
  @Input() serverError = '';
  @Input() serverFieldErrors: Record<string, string> = {};

  @Output() submitted = new EventEmitter<{
    ticketCategoryId: string;
    answers: Record<string, any>;
  }>();

  selectedTicketId = '';
  values: Record<string, any> = {};
  fieldErrors = signal<Record<string, string>>({});
  uploadingFileKey = signal<string | null>(null);

  ngOnChanges(): void {
    if (!this.selectedTicketId && this.ticketCategories.length > 0) {
      const firstAvail = this.ticketCategories.find(
        (t) => (t.remainingSeats ?? t.capacity - t.registeredCount) > 0
      );
      if (firstAvail) {
        this.selectedTicketId = firstAvail._id;
      }
    }
    if (this.serverFieldErrors && Object.keys(this.serverFieldErrors).length > 0) {
      this.fieldErrors.set({ ...this.serverFieldErrors });
    }
  }

  sortedFields(): FormField[] {
    return [...(this.fields || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  isCheckboxChecked(key: string, option: string): boolean {
    return Array.isArray(this.values[key]) && this.values[key].includes(option);
  }

  toggleCheckbox(key: string, option: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const current = Array.isArray(this.values[key]) ? [...this.values[key]] : [];
    if (checked && !current.includes(option)) {
      current.push(option);
    } else if (!checked) {
      const idx = current.indexOf(option);
      if (idx >= 0) current.splice(idx, 1);
    }
    this.values[key] = current;
  }

  onFileSelected(key: string, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.uploadingFileKey.set(key);
    this.api.uploadParticipantFile(file).subscribe({
      next: (res) => {
        this.values[key] = res.url;
        this.uploadingFileKey.set(null);
      },
      error: (err) => {
        this.fieldErrors.update((e) => ({
          ...e,
          [key]: err?.error?.message || 'File upload failed',
        }));
        this.uploadingFileKey.set(null);
      },
    });
  }

  onSubmit(): void {
    if (this.previewMode) return;

    const errs: Record<string, string> = {};
    if (!this.selectedTicketId) {
      errs['__ticket'] = 'Please select an available ticket category';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^\+?[0-9\s\-()]{7,20}$/;

    for (const f of this.sortedFields()) {
      const raw = this.values[f.key];
      const empty =
        raw === undefined ||
        raw === null ||
        (typeof raw === 'string' && raw.trim() === '') ||
        (Array.isArray(raw) && raw.length === 0);

      if (f.required && empty) {
        errs[f.key] = `${f.label} is required`;
        continue;
      }
      if (empty) continue;

      if (f.type === 'email' && !emailRegex.test(String(raw).trim())) {
        errs[f.key] = 'Please enter a valid email address';
      } else if (f.type === 'phone' && !phoneRegex.test(String(raw).trim())) {
        errs[f.key] = 'Please enter a valid phone number';
      } else if (f.type === 'short_text' || f.type === 'long_text') {
        const len = String(raw).trim().length;
        if (f.validation?.minLength && len < f.validation.minLength) {
          errs[f.key] = `Minimum ${f.validation.minLength} characters required`;
        } else if (f.validation?.maxLength && len > f.validation.maxLength) {
          errs[f.key] = `Maximum ${f.validation.maxLength} characters allowed`;
        }
      } else if (f.type === 'number') {
        const num = Number(raw);
        if (f.validation?.min != null && num < f.validation.min) {
          errs[f.key] = `Minimum value is ${f.validation.min}`;
        } else if (f.validation?.max != null && num > f.validation.max) {
          errs[f.key] = `Maximum value is ${f.validation.max}`;
        }
      }
    }

    this.fieldErrors.set(errs);
    if (Object.keys(errs).length > 0) return;

    this.submitted.emit({
      ticketCategoryId: this.selectedTicketId,
      answers: { ...this.values },
    });
  }
}
