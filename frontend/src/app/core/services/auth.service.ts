import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminUser, Organization } from '../models';

const ORG_TOKEN_KEY = 'eventcraft_org_token';
const ORG_DATA_KEY = 'eventcraft_org_data';
const ADMIN_TOKEN_KEY = 'eventcraft_admin_token';
const ADMIN_DATA_KEY = 'eventcraft_admin_data';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = environment.apiUrl;

  readonly organization = signal<Organization | null>(this.readStoredJson(ORG_DATA_KEY));
  readonly admin = signal<AdminUser | null>(this.readStoredJson(ADMIN_DATA_KEY));
  readonly orgToken = signal<string | null>(localStorage.getItem(ORG_TOKEN_KEY));
  readonly adminToken = signal<string | null>(localStorage.getItem(ADMIN_TOKEN_KEY));

  readonly isOrgAuthenticated = computed(() => Boolean(this.orgToken() && this.organization()));
  readonly isAdminAuthenticated = computed(() => Boolean(this.adminToken() && this.admin()));

  private readStoredJson<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  registerOrg(formData: FormData) {
    return this.http
      .post<{ token: string; organization: Organization }>(`${this.apiUrl}/auth/register`, formData)
      .pipe(tap((res) => this.setOrgSession(res.token, res.organization)));
  }

  loginOrg(email: string, password: string) {
    return this.http
      .post<{ token: string; organization: Organization }>(`${this.apiUrl}/auth/login`, {
        email,
        password,
      })
      .pipe(tap((res) => this.setOrgSession(res.token, res.organization)));
  }

  refreshOrgProfile() {
    return this.http
      .get<{ organization: Organization }>(`${this.apiUrl}/auth/me`)
      .pipe(
        tap((res) => {
          localStorage.setItem(ORG_DATA_KEY, JSON.stringify(res.organization));
          this.organization.set(res.organization);
        })
      );
  }

  logoutOrg(): void {
    this.http.post(`${this.apiUrl}/auth/logout`, {}).subscribe({ error: () => {} });
    localStorage.removeItem(ORG_TOKEN_KEY);
    localStorage.removeItem(ORG_DATA_KEY);
    this.orgToken.set(null);
    this.organization.set(null);
    this.router.navigate(['/login']);
  }

  loginAdmin(email: string, password: string) {
    return this.http
      .post<{ token: string; admin: AdminUser }>(`${this.apiUrl}/admin/login`, {
        email,
        password,
      })
      .pipe(
        tap((res) => {
          localStorage.setItem(ADMIN_TOKEN_KEY, res.token);
          localStorage.setItem(ADMIN_DATA_KEY, JSON.stringify(res.admin));
          this.adminToken.set(res.token);
          this.admin.set(res.admin);
        })
      );
  }

  logoutAdmin(): void {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_DATA_KEY);
    this.adminToken.set(null);
    this.admin.set(null);
    this.router.navigate(['/admin/login']);
  }

  private setOrgSession(token: string, org: Organization): void {
    localStorage.setItem(ORG_TOKEN_KEY, token);
    localStorage.setItem(ORG_DATA_KEY, JSON.stringify(org));
    this.orgToken.set(token);
    this.organization.set(org);
  }
}
