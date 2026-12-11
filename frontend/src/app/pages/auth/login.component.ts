import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-wrap">
      <div class="card card-pad auth-card">
        <h1>Organization Login</h1>
        <p class="form-hint" style="margin-bottom: 20px;">
          Sign in to manage your events, landing pages, and participant registrations.
        </p>

        @if (errorMsg()) {
          <div class="alert-error">{{ errorMsg() }}</div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" class="form-control" formControlName="email" placeholder="org@example.com" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="form-error">Please enter a valid email address.</span>
            }
          </div>

          <div class="form-group">
            <label class="form-label">Password</label>
            <input type="password" class="form-control" formControlName="password" placeholder="••••••••" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="form-error">Password is required.</span>
            }
          </div>

          <button type="submit" class="btn btn-primary" style="width: 100%;" [disabled]="submitting()">
            {{ submitting() ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>

        <p class="auth-switch">
          New organization? <a routerLink="/register">Create an account</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrap {
      min-height: calc(100vh - 64px);
      display: grid;
      place-items: center;
      padding: 24px 16px;
    }
    .auth-card { width: 100%; max-width: 440px; padding: 28px; }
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
export class LoginComponent {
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
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.errorMsg.set('');

    const { email, password } = this.form.getRawValue();
    this.auth.loginOrg(email, password).subscribe({
      next: () => {
        this.toast.success('Welcome back!');
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.errorMsg.set(err?.error?.message || 'Login failed');
        this.submitting.set(false);
      },
    });
  }
}
