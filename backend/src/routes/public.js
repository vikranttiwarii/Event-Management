const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const Event = require('../models/Event');
const Organization = require('../models/Organization');
const TicketCategory = require('../models/TicketCategory');
const Registration = require('../models/Registration');
const { validateDynamicSubmission } = require('../utils/validation');
const { generateRegistrationCode } = require('../utils/defaults');
const { sendRegistrationConfirmation } = require('../utils/email');

const router = express.Router();

function computeRegistrationWindowState(event, tickets) {
  const now = new Date();
  if (event.isTakenDown) {
    return { isOpen: false, reason: 'This event is currently unavailable.' };
  }
  if (event.status === 'cancelled') {
    return { isOpen: false, reason: 'This event has been cancelled by the organizer.' };
  }
  if (event.status !== 'published') {
    return { isOpen: false, reason: 'This event is not open to the public yet.' };
  }
  if (event.registrationsClosed) {
    return { isOpen: false, reason: 'Registrations have been closed by the organizer.' };
  }
  if (event.registrationStartDate && now < new Date(event.registrationStartDate)) {
    return {
      isOpen: false,
      reason: `Registrations open on ${new Date(event.registrationStartDate).toLocaleDateString()}`,
    };
  }
  if (event.registrationEndDate && now > new Date(event.registrationEndDate)) {
    return { isOpen: false, reason: 'Registration deadline has passed.' };
  }
  if (event.totalRegistrations >= event.maxRegistrations) {
    return { isOpen: false, reason: 'Event capacity is full. All seats are booked.' };
  }
  const hasAvailableTicket = tickets.some(
    (t) => t.isActive && t.registeredCount < t.capacity
  );
  if (!hasAvailableTicket) {
    return { isOpen: false, reason: 'All ticket categories are sold out.' };
  }
  return { isOpen: true, reason: '' };
}

// GET /api/public/events - List published active events
router.get('/events', async (_req, res, next) => {
  try {
    const activeOrgIds = await Organization.find({ isActive: true }).distinct('_id');
    const events = await Event.find({
      status: 'published',
      isTakenDown: false,
      organizationId: { $in: activeOrgIds },
    })
      .select(
        'name slug description category date startTime endTime mode venue bannerUrl logoUrl organizationId maxRegistrations totalRegistrations registrationsClosed registrationEndDate'
      )
      .populate('organizationId', 'name logoUrl')
      .sort({ date: 1 })
      .lean();

    return res.json({ events });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/events/:slug
router.get('/events/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    const event = await Event.findOne({ slug })
      .populate('organizationId', 'name logoUrl description isActive')
      .lean();

    if (!event || event.status !== 'published' || event.isTakenDown) {
      return res.status(404).json({ message: 'Published event not found' });
    }
    if (!event.organizationId || event.organizationId.isActive === false) {
      return res.status(404).json({ message: 'Event organization is currently inactive' });
    }

    const tickets = await TicketCategory.find({
      eventId: event._id,
      isActive: true,
    })
      .sort({ createdAt: 1 })
      .lean();

    const enrichedTickets = tickets.map((t) => ({
      ...t,
      remainingSeats: Math.max(0, t.capacity - t.registeredCount),
    }));

    const registrationStatus = computeRegistrationWindowState(event, enrichedTickets);
    const totalCategoryCap = enrichedTickets.reduce((s, t) => s + t.capacity, 0);
    const effectiveMax = Math.min(event.maxRegistrations, totalCategoryCap || event.maxRegistrations);
    const overallRemaining = Math.max(0, effectiveMax - event.totalRegistrations);

    return res.json({
      event: {
        ...event,
        organization: {
          id: event.organizationId._id,
          name: event.organizationId.name,
          logoUrl: event.organizationId.logoUrl,
          description: event.organizationId.description,
        },
        overallRemainingSeats: overallRemaining,
      },
      ticketCategories: enrichedTickets,
      registrationStatus,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/public/events/:slug/register
router.post('/events/:slug/register', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    const { ticketCategoryId, answers } = req.body;

    const event = await Event.findOne({ slug }).populate('organizationId', 'isActive name');
    if (!event || event.status !== 'published' || event.isTakenDown) {
      return res.status(404).json({ message: 'Published event not found' });
    }
    if (!event.organizationId || !event.organizationId.isActive) {
      return res.status(403).json({ message: 'Event organization is inactive' });
    }

    const tickets = await TicketCategory.find({ eventId: event._id, isActive: true });
    const windowState = computeRegistrationWindowState(event, tickets);
    if (!windowState.isOpen) {
      return res.status(400).json({ message: windowState.reason });
    }

    if (!ticketCategoryId) {
      return res.status(400).json({ message: 'Please select a ticket category' });
    }

    const chosenTicket = tickets.find((t) => String(t._id) === String(ticketCategoryId));
    if (!chosenTicket) {
      return res.status(400).json({ message: 'Selected ticket category is not available' });
    }

    const validation = validateDynamicSubmission(event.formFields, answers || {});
    if (!validation.valid) {
      return res.status(400).json({
        message: 'Please fix the highlighted form errors',
        errors: validation.errors,
      });
    }

    // Atomic seat reservation: 1) Reserve overall event capacity
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: event._id,
        status: 'published',
        isTakenDown: false,
        registrationsClosed: false,
        $expr: { $lt: ['$totalRegistrations', '$maxRegistrations'] },
      },
      { $inc: { totalRegistrations: 1 } },
      { new: true }
    );

    if (!updatedEvent) {
      return res.status(409).json({
        message: 'Event registration capacity has just filled up.',
      });
    }

    // Atomic seat reservation: 2) Reserve ticket category capacity
    const updatedTicket = await TicketCategory.findOneAndUpdate(
      {
        _id: chosenTicket._id,
        eventId: event._id,
        isActive: true,
        $expr: { $lt: ['$registeredCount', '$capacity'] },
      },
      { $inc: { registeredCount: 1 } },
      { new: true }
    );

    if (!updatedTicket) {
      // Rollback event counter
      await Event.updateOne({ _id: event._id }, { $inc: { totalRegistrations: -1 } });
      return res.status(409).json({
        message: `No seats remaining in the "${chosenTicket.name}" category.`,
      });
    }

    const registrationId = generateRegistrationCode();
    const qrToken = crypto.randomBytes(16).toString('hex');
    const qrPayload = JSON.stringify({
      registrationId,
      eventSlug: event.slug,
      ticket: updatedTicket.name,
      token: qrToken,
    });
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 260, margin: 2 });

    const emailResult = await sendRegistrationConfirmation({
      to: validation.participantEmail,
      participantName: validation.participantName,
      event,
      registrationId,
      ticketCategoryName: updatedTicket.name,
      qrDataUrl,
    });

    const registration = await Registration.create({
      registrationId,
      eventId: event._id,
      organizationId: event.organizationId._id,
      ticketCategoryId: updatedTicket._id,
      ticketCategoryName: updatedTicket.name,
      participantName: validation.participantName,
      participantEmail: validation.participantEmail,
      participantPhone: validation.participantPhone,
      answers: validation.normalizedAnswers,
      qrToken,
      emailStatus: emailResult.status,
      emailPreviewUrl: emailResult.previewUrl || '',
    });

    return res.status(201).json({
      message: 'Registration successful!',
      registration: {
        id: registration._id,
        registrationId: registration.registrationId,
        participantName: registration.participantName,
        participantEmail: registration.participantEmail,
        participantPhone: registration.participantPhone,
        ticketCategoryName: registration.ticketCategoryName,
        answers: registration.answers,
        emailStatus: registration.emailStatus,
        emailPreviewUrl: registration.emailPreviewUrl,
        createdAt: registration.createdAt,
      },
      event: {
        name: event.name,
        slug: event.slug,
        date: event.date,
        startTime: event.startTime,
        endTime: event.endTime,
        venue: event.venue,
        mode: event.mode,
      },
      qrDataUrl,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/public/registrations/:registrationId/ticket
router.get('/registrations/:registrationId/ticket', async (req, res, next) => {
  try {
    const registration = await Registration.findOne({
      registrationId: String(req.params.registrationId || '').trim(),
    })
      .populate('eventId', 'name slug date startTime endTime venue mode contactEmail')
      .lean();

    if (!registration || !registration.eventId) {
      return res.status(404).json({ message: 'Ticket registration not found' });
    }

    const qrPayload = JSON.stringify({
      registrationId: registration.registrationId,
      eventSlug: registration.eventId.slug,
      ticket: registration.ticketCategoryName,
      token: registration.qrToken,
    });
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 260, margin: 2 });

    return res.json({
      registration: {
        registrationId: registration.registrationId,
        participantName: registration.participantName,
        participantEmail: registration.participantEmail,
        participantPhone: registration.participantPhone,
        ticketCategoryName: registration.ticketCategoryName,
        answers: registration.answers,
        createdAt: registration.createdAt,
      },
      event: registration.eventId,
      qrDataUrl,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
