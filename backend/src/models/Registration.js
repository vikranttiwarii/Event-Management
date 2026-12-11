const mongoose = require('mongoose');

const registrationAnswerSchema = new mongoose.Schema(
  {
    fieldId: { type: String, required: true },
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed, default: '' },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    registrationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    ticketCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TicketCategory',
      required: true,
    },
    ticketCategoryName: {
      type: String,
      required: true,
      trim: true,
    },
    participantName: {
      type: String,
      default: 'Participant',
      trim: true,
    },
    participantEmail: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    participantPhone: {
      type: String,
      default: '',
      trim: true,
    },
    answers: {
      type: [registrationAnswerSchema],
      default: [],
    },
    qrToken: {
      type: String,
      required: true,
    },
    emailStatus: {
      type: String,
      enum: ['sent', 'sandbox', 'skipped', 'failed'],
      default: 'skipped',
    },
    emailPreviewUrl: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

registrationSchema.index({ eventId: 1, createdAt: -1 });
registrationSchema.index({ organizationId: 1, createdAt: -1 });

module.exports = mongoose.model('Registration', registrationSchema);
