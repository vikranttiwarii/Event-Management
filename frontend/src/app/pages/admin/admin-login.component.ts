import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule],
  template: `
    <div class="auth-wrap">
      <div class="card card-pad auth-card">
        <span class="badge badge-primary" style="margin-bottom: 10px;">Platform Owner</span>
        <h1>Admin Panel Login</h1>
        <p class="form-hint" style="margin-bottom: 20px;">
          Sign in with platform administrator credentials to moderate organizations and events.
        </p>

        @if (errorMsg()) {
          <div class="alert-error">{{ errorMsg() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="form-group">
            <label class="form-label">Admin Email</label>
            <input type="email" class="form-control" formControlName="email" placeholder="admin@eventcraft.local" />
          </div>
          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" class="form-control" formControlName="password" placeholder="••••••••" />
          </div>
          <button type="submit" class="btn btn-primary" style="width: 100%;" [disabled]="submitting()">
            {{ submitting() ? 'Verifying...' : 'Sign In to Admin Panel' }}
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrap { min-height: calc(100vh - 64px); display: grid; place-items: center; padding: 24px 16px; }
    .auth-card { width: 100%; max-width: 420px; padding: 28px; }
    .auth-card h1 { margin: 0 0 6px; font-size: 24px; }
    .alert-error { background: var(--danger-soft); color: #991b1b; padding: 10px 12px; border-radius: 8px; font-size: 13px; margin-bottom: 16px; }
  `],
})
export class AdminLoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);

  submitting = signal(false);
  errorMsg = signal('');

  form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  submit(): void {
    if (this.form.invalid) return;
    this.submitting.set(true);
    this.errorMsg.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.loginAdmin(email, password).subscribe({
      next: () => {
        this.toast.success('Admin logged in');
        this.router.navigate(['/admin']);
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.message || 'Invalid admin credentials');
        this.submitting.set(false);
      },
    });
  }
}
