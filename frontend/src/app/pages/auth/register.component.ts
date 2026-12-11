import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-wrap">
      <div class="card card-pad auth-card">
        <h1>Register Your Organization</h1>
        <p class="form-hint" style="margin-bottom: 20px;">
          Create your organization workspace to launch event pages and collect registrations.
        </p>

        @if (errorMsg()) {
          <div class="alert-error">{{ errorMsg() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">Organization Name *</label>
              <input type="text" class="form-control" formControlName="name" placeholder="Nova Tech Club" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <span class="form-error">Organization name (min 2 chars) is required.</span>
              }
            </div>

            <div class="form-group">
              <label class="form-label">Phone Number *</label>
              <input type="tel" class="form-control" formControlName="phone" placeholder="+91 98765 43210" />
              @if (form.controls.phone.touched && form.controls.phone.invalid) {
                <span class="form-error">Valid phone number is required.</span>
              }
            </div>
          </div>

          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">Work Email *</label>
              <input type="email" class="form-control" formControlName="email" placeholder="hello@org.com" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <span class="form-error">Valid email address is required.</span>
              }
            </div>

            <div class="form-group">
              <label class="form-label">Password (min 6 chars) *</label>
              <input type="password" class="form-control" formControlName="password" placeholder="Create password" />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <span class="form-error">Password must be at least 6 characters.</span>
              }
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Organization Logo (optional)</label>
            <input type="file" accept="image/*" class="form-control" (change)="onLogoSelected($event)" />
          </div>

          <div class="form-group">
            <label class="form-label">About Your Organization</label>
            <textarea
              rows="3"
              class="form-control"
              formControlName="description"
              placeholder="Briefly describe your organization or community..."
            ></textarea>
          </div>

          <button type="submit" class="btn btn-primary" style="width: 100%;" [disabled]="submitting()">
            {{ submitting() ? 'Creating Account...' : 'Create Organization Account' }}
          </button>
        </form>

        <p class="auth-switch">
          Already registered? <a routerLink="/login">Sign in here</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrap {
      min-height: calc(100vh - 64px);
      display: grid;
      place-items: center;
      padding: 28px 16px;
    }
    .auth-card { width: 100%; max-width: 640px; padding: 28px; }
    .auth-card h1 { margin: 0 0 6px; font-size: 24px; }
    .alert-error {
      background: var(--danger-soft);
      color: #991b1b;
      padding: 10px 12px;
      border-radius: 8px;
      font-size: 13px;
      margin-bottom: 16px;
    }
    .auth-switch { text-align: center; margin: 18px 0 0; font-size: 14px; color: var(--text-muted); }
    .auth-switch a { color: var(--primary); font-weight: 600; }
  `],
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);

  submitting = signal(false);
  errorMsg = signal('');
  logoFile: File | null = null;

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^\+?[0-9\s\-()]{7,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    description: [''],
  });

  onLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.logoFile = input.files?.[0] || null;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMsg.set('');

    const val = this.form.getRawValue();
    const fd = new FormData();
    fd.append('name', val.name);
    fd.append('phone', val.phone);
    fd.append('email', val.email);
    fd.append('password', val.password);
    fd.append('description', val.description);
    if (this.logoFile) {
      fd.append('logo', this.logoFile);
    }

    this.auth.registerOrg(fd).subscribe({
      next: () => {
        this.toast.success('Organization account created!');
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.message || 'Registration failed');
        this.submitting.set(false);
      },
    });
  }
}
