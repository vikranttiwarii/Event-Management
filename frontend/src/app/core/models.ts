export interface Organization {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone: string;
  logoUrl: string;
  description: string;
  isActive: boolean;
  createdAt?: string;
  eventCount?: number;
  registrationCount?: number;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
}

export type LandingTemplate = 'modern-hero' | 'editorial-minimal' | 'vibrant-fest';
export type LandingSectionType =
  | 'about'
  | 'schedule'
  | 'speakers'
  | 'sponsors'
  | 'venue'
  | 'faqs'
  | 'contact';

export interface LandingSection {
  id: string;
  type: LandingSectionType;
  title: string;
  visible: boolean;
  order: number;
  content: Record<string, any>;
}

export interface LandingTheme {
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: 'Inter' | 'Poppins' | 'Playfair Display' | 'Space Grotesk' | 'Roboto';
  borderRadius: 'sharp' | 'rounded' | 'pill';
}

export interface LandingPageConfig {
  template: LandingTemplate;
  heroHeading: string;
  heroSubheading: string;
  heroCtaText: string;
  customBannerUrl: string;
  highlights: string[];
  theme: LandingTheme;
  sections: LandingSection[];
}

export type FormFieldType =
  | 'short_text'
  | 'long_text'
  | 'email'
  | 'phone'
  | 'number'
  | 'dropdown'
  | 'radio'
  | 'checkbox'
  | 'date'
  | 'file';

export interface FormField {
  id: string;
  key: string;
  label: string;
  type: FormFieldType;
  placeholder?: string;
  required: boolean;
  options: string[];
  validation?: {
    minLength?: number | null;
    maxLength?: number | null;
    min?: number | null;
    max?: number | null;
  };
  order: number;
}

export interface TicketCategory {
  _id: string;
  eventId: string;
  name: string;
  description: string;
  capacity: number;
  registeredCount: number;
  remainingSeats?: number;
  isActive: boolean;
}

export interface EventItem {
  _id: string;
  organizationId: any;
  organization?: {
    id: string;
    name: string;
    logoUrl: string;
    description: string;
  };
  name: string;
  slug: string;
  description: string;
  category: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: 'online' | 'offline' | 'hybrid';
  venue: string;
  organizerDetails: string;
  contactEmail: string;
  contactPhone: string;
  bannerUrl: string;
  logoUrl: string;
  galleryImages: string[];
  promoVideoUrl: string;
  status: 'draft' | 'published' | 'cancelled';
  registrationsClosed: boolean;
  registrationStartDate: string | null;
  registrationEndDate: string | null;
  maxRegistrations: number;
  totalRegistrations: number;
  overallRemainingSeats?: number;
  isTakenDown: boolean;
  takedownReason?: string;
  landingPage: LandingPageConfig;
  formFields: FormField[];
  ticketCategories?: TicketCategory[];
  createdAt?: string;
}

export interface RegistrationRecord {
  _id?: string;
  id?: string;
  registrationId: string;
  eventId?: string;
  ticketCategoryId?: string;
  ticketCategoryName: string;
  participantName: string;
  participantEmail: string;
  participantPhone: string;
  answers: Array<{
    fieldId: string;
    key: string;
    label: string;
    type: string;
    value: any;
  }>;
  emailStatus?: string;
  emailPreviewUrl?: string;
  createdAt: string;
}
