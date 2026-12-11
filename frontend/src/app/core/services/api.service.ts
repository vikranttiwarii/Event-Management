import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  EventItem,
  FormField,
  LandingPageConfig,
  Organization,
  RegistrationRecord,
  TicketCategory,
} from '../models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  readonly apiUrl = environment.apiUrl;

  resolveAssetUrl(path: string | undefined | null): string {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
      return path;
    }
    return `${environment.backendOrigin}${path.startsWith('/') ? '' : '/'}${path}`;
  }

  uploadOrgImage(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<{ url: string; originalName: string }>(`${this.apiUrl}/uploads/image`, fd);
  }

  uploadParticipantFile(file: File) {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post<{ url: string; originalName: string }>(
      `${this.apiUrl}/uploads/participant-file`,
      fd
    );
  }

  // Organization Dashboard
  getDashboard() {
    return this.http.get<{
      stats: {
        totalEvents: number;
        activeEvents: number;
        totalRegistrations: number;
        upcomingCount: number;
        pastCount: number;
      };
      upcomingEvents: EventItem[];
      pastEvents: EventItem[];
      recentRegistrations: Array<{
        id: string;
        registrationId: string;
        participantName: string;
        participantEmail: string;
        ticketCategoryName: string;
        eventName: string;
        eventSlug: string;
        createdAt: string;
      }>;
    }>(`${this.apiUrl}/dashboard`);
  }

  // Events CRUD
  getEvents() {
    return this.http.get<{ events: EventItem[] }>(`${this.apiUrl}/events`);
  }

  getEvent(id: string) {
    return this.http.get<{ event: EventItem; ticketCategories: TicketCategory[] }>(
      `${this.apiUrl}/events/${id}`
    );
  }

  createEvent(payload: Record<string, any>) {
    return this.http.post<{ event: EventItem; ticketCategories: TicketCategory[] }>(
      `${this.apiUrl}/events`,
      payload
    );
  }

  updateEvent(id: string, payload: Record<string, any>) {
    return this.http.put<{ event: EventItem }>(`${this.apiUrl}/events/${id}`, payload);
  }

  deleteEvent(id: string) {
    return this.http.delete<{ message: string }>(`${this.apiUrl}/events/${id}`);
  }

  updateEventStatus(id: string, payload: { status?: string; registrationsClosed?: boolean }) {
    return this.http.patch<{ event: EventItem }>(`${this.apiUrl}/events/${id}/status`, payload);
  }

  // Landing Page Builder
  saveLandingPage(id: string, landingPage: LandingPageConfig) {
    return this.http.put<{ landingPage: LandingPageConfig }>(
      `${this.apiUrl}/events/${id}/landing-page`,
      landingPage
    );
  }

  // Form Builder
  saveFormFields(id: string, formFields: FormField[]) {
    return this.http.put<{ formFields: FormField[] }>(`${this.apiUrl}/events/${id}/form-fields`, {
      formFields,
    });
  }

  // Ticket Categories
  getTickets(eventId: string) {
    return this.http.get<{ ticketCategories: TicketCategory[] }>(
      `${this.apiUrl}/events/${eventId}/tickets`
    );
  }

  createTicket(eventId: string, payload: Partial<TicketCategory>) {
    return this.http.post<{ ticket: TicketCategory }>(
      `${this.apiUrl}/events/${eventId}/tickets`,
      payload
    );
  }

  updateTicket(eventId: string, ticketId: string, payload: Partial<TicketCategory>) {
    return this.http.put<{ ticket: TicketCategory }>(
      `${this.apiUrl}/events/${eventId}/tickets/${ticketId}`,
      payload
    );
  }

  deleteTicket(eventId: string, ticketId: string) {
    return this.http.delete<{ message: string }>(
      `${this.apiUrl}/events/${eventId}/tickets/${ticketId}`
    );
  }

  // Event Management Analytics & Participants
  getEventAnalytics(eventId: string) {
    return this.http.get<{
      stats: {
        totalRegistrations: number;
        maxRegistrations: number;
        effectiveMax: number;
        seatsRemaining: number;
      };
      ticketBreakdown: Array<{
        id: string;
        name: string;
        capacity: number;
        registeredCount: number;
        remainingSeats: number;
        isActive: boolean;
      }>;
      registrationsOverTime: Array<{ date: string; count: number }>;
    }>(`${this.apiUrl}/events/${eventId}/analytics`);
  }

  getEventRegistrations(
    eventId: string,
    filters: { search?: string; ticketCategoryId?: string; from?: string; to?: string } = {}
  ) {
    let params = new HttpParams();
    if (filters.search) params = params.set('search', filters.search);
    if (filters.ticketCategoryId) params = params.set('ticketCategoryId', filters.ticketCategoryId);
    if (filters.from) params = params.set('from', filters.from);
    if (filters.to) params = params.set('to', filters.to);

    return this.http.get<{ registrations: RegistrationRecord[] }>(
      `${this.apiUrl}/events/${eventId}/registrations`,
      { params }
    );
  }

  exportRegistrationsCsv(eventId: string) {
    return this.http.get(`${this.apiUrl}/events/${eventId}/registrations/export`, {
      responseType: 'blob',
    });
  }

  // Public Event Endpoints
  getPublicEvents() {
    return this.http.get<{ events: EventItem[] }>(`${this.apiUrl}/public/events`);
  }

  getPublicEventBySlug(slug: string) {
    return this.http.get<{
      event: EventItem;
      ticketCategories: TicketCategory[];
      registrationStatus: { isOpen: boolean; reason: string };
    }>(`${this.apiUrl}/public/events/${slug}`);
  }

  registerForEvent(slug: string, ticketCategoryId: string, answers: Record<string, any>) {
    return this.http.post<{
      message: string;
      registration: RegistrationRecord;
      event: EventItem;
      qrDataUrl: string;
    }>(`${this.apiUrl}/public/events/${slug}/register`, { ticketCategoryId, answers });
  }

  getPublicTicket(registrationId: string) {
    return this.http.get<{
      registration: RegistrationRecord;
      event: EventItem;
      qrDataUrl: string;
    }>(`${this.apiUrl}/public/registrations/${registrationId}/ticket`);
  }

  // Admin Endpoints
  getAdminOverview() {
    return this.http.get<{
      stats: {
        totalOrganizations: number;
        activeOrganizations: number;
        totalEvents: number;
        publishedEvents: number;
        totalRegistrations: number;
      };
    }>(`${this.apiUrl}/admin/overview`);
  }

  getAdminOrganizations() {
    return this.http.get<{ organizations: Organization[] }>(`${this.apiUrl}/admin/organizations`);
  }

  toggleAdminOrgStatus(orgId: string, isActive: boolean) {
    return this.http.patch<{ organization: Organization }>(
      `${this.apiUrl}/admin/organizations/${orgId}/status`,
      { isActive }
    );
  }

  getAdminEvents() {
    return this.http.get<{ events: EventItem[] }>(`${this.apiUrl}/admin/events`);
  }

  toggleAdminEventTakedown(eventId: string, isTakenDown: boolean, reason = '') {
    return this.http.patch<{ event: EventItem }>(
      `${this.apiUrl}/admin/events/${eventId}/takedown`,
      { isTakenDown, reason }
    );
  }
}
