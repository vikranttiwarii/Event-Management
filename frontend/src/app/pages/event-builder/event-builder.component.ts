import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import {
  EventItem,
  FormField,
  FormFieldType,
  LandingSection,
  LandingSectionType,
  TicketCategory,
} from '../../core/models';
import { LandingRendererComponent } from '../../shared/landing-renderer/landing-renderer.component';

@Component({
  selector: 'app-event-builder',
  imports: [CommonModule, FormsModule, RouterLink, DragDropModule, LandingRendererComponent],
  templateUrl: './event-builder.component.html',
  styleUrl: './event-builder.component.scss',
})
export class EventBuilderComponent implements OnInit {
  private route = inject(ActivatedRoute);
  api = inject(ApiService);
  private toast = inject(ToastService);

  loading = signal(true);
  saving = signal(false);
  activeTab = signal<'landing' | 'form' | 'tickets' | 'details'>('landing');
  showPreview = signal(false);

  event = signal<EventItem | null>(null);
  ticketCategories = signal<TicketCategory[]>([]);

  newHighlight = '';
  newTicket = { name: '', description: '', capacity: 50 };

  readonly sectionTypes: Array<{ type: LandingSectionType; label: string }> = [
    { type: 'about', label: 'About the Event' },
    { type: 'schedule', label: 'Event Schedule' },
    { type: 'speakers', label: 'Speakers / Guests' },
    { type: 'sponsors', label: 'Sponsors' },
    { type: 'venue', label: 'Venue Details' },
    { type: 'faqs', label: 'FAQs' },
    { type: 'contact', label: 'Contact Information' },
  ];

  readonly fieldPresets: Array<{ label: string; type: FormFieldType; placeholder?: string; options?: string[] }> = [
    { label: 'Full Name', type: 'short_text', placeholder: 'Enter full name' },
    { label: 'Email Address', type: 'email', placeholder: 'you@example.com' },
    { label: 'Phone Number', type: 'phone', placeholder: '+91 98765 43210' },
    { label: 'College / University', type: 'short_text', placeholder: 'Your college or university' },
    { label: 'Course / Branch', type: 'short_text', placeholder: 'e.g. B.Tech CSE' },
    { label: 'Year of Study', type: 'dropdown', options: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate'] },
    { label: 'Company', type: 'short_text', placeholder: 'Current company' },
    { label: 'Designation', type: 'short_text', placeholder: 'Your role / title' },
    { label: 'Age', type: 'number', placeholder: '21' },
    { label: 'Gender', type: 'radio', options: ['Female', 'Male', 'Non-binary', 'Prefer not to say'] },
    { label: 'Address', type: 'long_text', placeholder: 'Street, City, State' },
  ];

  readonly fieldTypes: Array<{ value: FormFieldType; label: string }> = [
    { value: 'short_text', label: 'Short Text' },
    { value: 'long_text', label: 'Long Text' },
    { value: 'email', label: 'Email' },
    { value: 'phone', label: 'Phone' },
    { value: 'number', label: 'Number' },
    { value: 'dropdown', label: 'Dropdown' },
    { value: 'radio', label: 'Radio Buttons' },
    { value: 'checkbox', label: 'Checkboxes' },
    { value: 'date', label: 'Date' },
    { value: 'file', label: 'File Upload (Bonus)' },
  ];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.api.getEvent(id).subscribe({
      next: (res) => {
        res.event.landingPage.sections = [...(res.event.landingPage.sections || [])].sort(
          (a, b) => (a.order ?? 0) - (b.order ?? 0)
        );
        res.event.formFields = [...(res.event.formFields || [])].sort(
          (a, b) => (a.order ?? 0) - (b.order ?? 0)
        );
        this.event.set(res.event);
        this.ticketCategories.set(res.ticketCategories);
        this.loading.set(false);
      },
      error: () => {
        this.toast.error('Failed to load event');
        this.loading.set(false);
      },
    });
  }

  // Highlights
  addHighlight(): void {
    const val = this.newHighlight.trim();
    const evt = this.event();
    if (!val || !evt) return;
    evt.landingPage.highlights = [...(evt.landingPage.highlights || []), val];
    this.newHighlight = '';
  }

  removeHighlight(idx: number): void {
    const evt = this.event();
    if (!evt) return;
    evt.landingPage.highlights.splice(idx, 1);
  }

  // Landing Page Sections
  dropSection(event: CdkDragDrop<LandingSection[]>): void {
    const evt = this.event();
    if (!evt) return;
    moveItemInArray(evt.landingPage.sections, event.previousIndex, event.currentIndex);
    this.reindexSections();
  }

  moveSection(index: number, delta: number): void {
    const evt = this.event();
    if (!evt) return;
    const target = index + delta;
    if (target < 0 || target >= evt.landingPage.sections.length) return;
    moveItemInArray(evt.landingPage.sections, index, target);
    this.reindexSections();
  }

  addSection(type: LandingSectionType): void {
    const evt = this.event();
    if (!evt) return;
    const meta = this.sectionTypes.find((s) => s.type === type);
    const defaultContent: Record<string, any> =
      type === 'about'
        ? { subtitle: '', body: evt.description }
        : type === 'venue'
          ? { address: evt.venue, directions: '', mapLink: '' }
          : type === 'contact'
            ? { email: evt.contactEmail, phone: evt.contactPhone, note: '' }
            : { items: [] };

    evt.landingPage.sections.push({
      id: `sec-${Date.now()}`,
      type,
      title: meta?.label || 'New Section',
      visible: true,
      order: evt.landingPage.sections.length,
      content: defaultContent,
    });
  }

  removeSection(index: number): void {
    const evt = this.event();
    if (!evt) return;
    evt.landingPage.sections.splice(index, 1);
    this.reindexSections();
  }

  private reindexSections(): void {
    const evt = this.event();
    if (!evt) return;
    evt.landingPage.sections.forEach((s, idx) => (s.order = idx));
  }

  addSectionItem(sec: LandingSection): void {
    if (!Array.isArray(sec.content['items'])) {
      sec.content['items'] = [];
    }
    if (sec.type === 'schedule') {
      sec.content['items'].push({ time: '12:00 PM', title: 'Session Title', speaker: '', description: '' });
    } else if (sec.type === 'speakers') {
      sec.content['items'].push({ name: 'Speaker Name', role: 'Role / Company', bio: '', photoUrl: '' });
    } else if (sec.type === 'sponsors') {
      sec.content['items'].push({ name: 'Sponsor Name', tier: 'Partner', logoUrl: '', websiteUrl: '' });
    } else if (sec.type === 'faqs') {
      sec.content['items'].push({ question: 'New Question?', answer: 'Answer goes here.' });
    }
  }

  removeSectionItem(sec: LandingSection, idx: number): void {
    sec.content['items'].splice(idx, 1);
  }

  uploadBanner(evt: Event): void {
    const file = (evt.target as HTMLInputElement).files?.[0];
    const current = this.event();
    if (!file || !current) return;
    this.api.uploadOrgImage(file).subscribe({
      next: (res) => {
        current.landingPage.customBannerUrl = res.url;
        this.toast.success('Custom banner uploaded');
      },
      error: (err) => this.toast.error(err?.error?.message || 'Upload failed'),
    });
  }

  uploadItemImage(item: any, field: string, evt: Event): void {
    const file = (evt.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.api.uploadOrgImage(file).subscribe({
      next: (res) => {
        item[field] = res.url;
        this.toast.success('Image uploaded');
      },
      error: (err) => this.toast.error(err?.error?.message || 'Upload failed'),
    });
  }

  saveLandingPage(): void {
    const evt = this.event();
    if (!evt) return;
    this.saving.set(true);
    this.reindexSections();
    this.api.saveLandingPage(evt._id, evt.landingPage).subscribe({
      next: (res) => {
        evt.landingPage = res.landingPage;
        this.toast.success('Landing page saved!');
        this.saving.set(false);
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to save landing page');
        this.saving.set(false);
      },
    });
  }

  // Form Builder
  addPresetField(preset: { label: string; type: FormFieldType; placeholder?: string; options?: string[] }): void {
    const evt = this.event();
    if (!evt) return;
    const key = preset.label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    evt.formFields.push({
      id: `fld-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      key: evt.formFields.some((f) => f.key === key) ? `${key}_${evt.formFields.length + 1}` : key,
      label: preset.label,
      type: preset.type,
      placeholder: preset.placeholder || '',
      required: false,
      options: preset.options ? [...preset.options] : [],
      validation: {},
      order: evt.formFields.length,
    });
  }

  addCustomField(): void {
    const evt = this.event();
    if (!evt) return;
    const idx = evt.formFields.length + 1;
    evt.formFields.push({
      id: `fld-${Date.now()}`,
      key: `custom_field_${idx}`,
      label: `Custom Field ${idx}`,
      type: 'short_text',
      placeholder: '',
      required: false,
      options: ['Option 1', 'Option 2'],
      validation: {},
      order: idx - 1,
    });
  }

  dropField(event: CdkDragDrop<FormField[]>): void {
    const evt = this.event();
    if (!evt) return;
    moveItemInArray(evt.formFields, event.previousIndex, event.currentIndex);
    evt.formFields.forEach((f, idx) => (f.order = idx));
  }

  moveField(index: number, delta: number): void {
    const evt = this.event();
    if (!evt) return;
    const target = index + delta;
    if (target < 0 || target >= evt.formFields.length) return;
    moveItemInArray(evt.formFields, index, target);
    evt.formFields.forEach((f, idx) => (f.order = idx));
  }

  removeField(index: number): void {
    const evt = this.event();
    if (!evt) return;
    evt.formFields.splice(index, 1);
    evt.formFields.forEach((f, idx) => (f.order = idx));
  }

  optionsAsString(field: FormField): string {
    return (field.options || []).join(', ');
  }

  updateFieldOptions(field: FormField, raw: string): void {
    field.options = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  saveFormFields(): void {
    const evt = this.event();
    if (!evt) return;
    if (evt.formFields.length === 0) {
      this.toast.error('Keep at least one registration form field.');
      return;
    }
    this.saving.set(true);
    this.api.saveFormFields(evt._id, evt.formFields).subscribe({
      next: (res) => {
        evt.formFields = res.formFields;
        this.toast.success('Registration form saved!');
        this.saving.set(false);
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'Failed to save form fields');
        this.saving.set(false);
      },
    });
  }

  // Tickets
  addTicket(): void {
    const evt = this.event();
    if (!evt || !this.newTicket.name.trim()) return;
    this.api.createTicket(evt._id, this.newTicket).subscribe({
      next: (res) => {
        this.ticketCategories.update((list) => [...list, res.ticket]);
        this.newTicket = { name: '', description: '', capacity: 50 };
        this.toast.success('Ticket category added');
      },
      error: (err) => this.toast.error(err?.error?.message || 'Failed to add ticket'),
    });
  }

  saveTicket(ticket: TicketCategory): void {
    const evt = this.event();
    if (!evt) return;
    this.api
      .updateTicket(evt._id, ticket._id, {
        name: ticket.name,
        description: ticket.description,
        capacity: ticket.capacity,
        isActive: ticket.isActive,
      })
      .subscribe({
        next: (res) => {
          this.ticketCategories.update((list) =>
            list.map((t) => (t._id === ticket._id ? res.ticket : t))
          );
          this.toast.success('Ticket updated');
        },
        error: (err) => this.toast.error(err?.error?.message || 'Update failed'),
      });
  }

  deleteTicket(ticket: TicketCategory): void {
    const evt = this.event();
    if (!evt) return;
    this.api.deleteTicket(evt._id, ticket._id).subscribe({
      next: () => {
        this.ticketCategories.update((list) => list.filter((t) => t._id !== ticket._id));
        this.toast.success('Ticket category deleted');
      },
      error: (err) => this.toast.error(err?.error?.message || 'Cannot delete ticket'),
    });
  }

  // Event details & publish
  saveDetails(): void {
    const evt = this.event();
    if (!evt) return;
    this.saving.set(true);
    this.api
      .updateEvent(evt._id, {
        name: evt.name,
        slug: evt.slug,
        description: evt.description,
        category: evt.category,
        date: evt.date,
        startTime: evt.startTime,
        endTime: evt.endTime,
        mode: evt.mode,
        venue: evt.venue,
        organizerDetails: evt.organizerDetails,
        contactEmail: evt.contactEmail,
        contactPhone: evt.contactPhone,
        promoVideoUrl: evt.promoVideoUrl,
        maxRegistrations: evt.maxRegistrations,
        registrationStartDate: evt.registrationStartDate,
        registrationEndDate: evt.registrationEndDate,
      })
      .subscribe({
        next: (res) => {
          evt.slug = res.event.slug;
          this.toast.success('Event details updated!');
          this.saving.set(false);
        },
        error: (err) => {
          this.toast.error(err?.error?.message || 'Failed to update details');
          this.saving.set(false);
        },
      });
  }

  togglePublish(): void {
    const evt = this.event();
    if (!evt) return;
    const nextStatus = evt.status === 'published' ? 'draft' : 'published';
    this.api.updateEventStatus(evt._id, { status: nextStatus }).subscribe({
      next: (res) => {
        evt.status = res.event.status;
        this.toast.success(
          nextStatus === 'published'
            ? 'Event published! Public link is live.'
            : 'Event moved back to draft.'
        );
      },
      error: (err) => this.toast.error(err?.error?.message || 'Status update failed'),
    });
  }

  formatDateInput(iso: string | null): string {
    if (!iso) return '';
    return new Date(iso).toISOString().slice(0, 10);
  }
}
