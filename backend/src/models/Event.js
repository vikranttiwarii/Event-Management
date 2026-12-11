const mongoose = require('mongoose');

const landingSectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: ['about', 'schedule', 'speakers', 'sponsors', 'venue', 'faqs', 'contact'],
    },
    title: { type: String, required: true, trim: true },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    content: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const formFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        'short_text',
        'long_text',
        'email',
        'phone',
        'number',
        'dropdown',
        'radio',
        'checkbox',
        'date',
        'file',
      ],
    },
    placeholder: { type: String, default: '' },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
    validation: {
      minLength: { type: Number, default: null },
      maxLength: { type: Number, default: null },
      min: { type: Number, default: null },
      max: { type: Number, default: null },
    },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      minlength: [3, 'Event name must be at least 3 characters'],
      maxlength: [160, 'Event name cannot exceed 160 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Event category is required'],
      trim: true,
    },
    date: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'],
      trim: true,
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'],
      trim: true,
    },
    mode: {
      type: String,
      enum: ['online', 'offline', 'hybrid'],
      default: 'offline',
    },
    venue: {
      type: String,
      required: [true, 'Venue or meeting location is required'],
      trim: true,
    },
    organizerDetails: {
      type: String,
      default: '',
      trim: true,
    },
    contactEmail: {
      type: String,
      required: [true, 'Contact email is required'],
      trim: true,
      lowercase: true,
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
    },
    bannerUrl: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    galleryImages: { type: [String], default: [] },
    promoVideoUrl: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled'],
      default: 'draft',
      index: true,
    },
    registrationsClosed: {
      type: Boolean,
      default: false,
    },
    registrationStartDate: {
      type: Date,
      default: null,
    },
    registrationEndDate: {
      type: Date,
      default: null,
    },
    maxRegistrations: {
      type: Number,
      default: 500,
      min: [1, 'Maximum registrations must be at least 1'],
    },
    totalRegistrations: {
      type: Number,
      default: 0,
      min: 0,
    },
    isTakenDown: {
      type: Boolean,
      default: false,
    },
    takedownReason: {
      type: String,
      default: '',
    },
    landingPage: {
      template: {
        type: String,
        enum: ['modern-hero', 'editorial-minimal', 'vibrant-fest'],
        default: 'modern-hero',
      },
      heroHeading: { type: String, default: '' },
      heroSubheading: { type: String, default: '' },
      heroCtaText: { type: String, default: 'Register Now' },
      customBannerUrl: { type: String, default: '' },
      highlights: { type: [String], default: [] },
      theme: {
        primaryColor: { type: String, default: '#4f46e5' },
        accentColor: { type: String, default: '#06b6d4' },
        backgroundColor: { type: String, default: '#ffffff' },
        textColor: { type: String, default: '#0f172a' },
        fontFamily: {
          type: String,
          enum: ['Inter', 'Poppins', 'Playfair Display', 'Space Grotesk', 'Roboto'],
          default: 'Inter',
        },
        borderRadius: {
          type: String,
          enum: ['sharp', 'rounded', 'pill'],
          default: 'rounded',
        },
      },
      sections: { type: [landingSectionSchema], default: [] },
    },
    formFields: { type: [formFieldSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Event', eventSchema);
