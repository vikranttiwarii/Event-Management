const express = require('express');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const TicketCategory = require('../models/TicketCategory');
const Registration = require('../models/Registration');
const { requireOrgAuth } = require('../middleware/auth');
const {
  generateUniqueSlug,
  buildDefaultLandingPage,
  buildDefaultFormFields,
} = require('../utils/defaults');
const { EMAIL_REGEX, PHONE_REGEX } = require('../utils/validation');

const router = express.Router();

router.use(requireOrgAuth);

async function findOwnedEvent(eventId, orgId) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    return null;
  }
  return Event.findOne({ _id: eventId, organizationId: orgId });
}

function escapeCsvCell(value) {
  const str = Array.isArray(value) ? value.join('; ') : String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// GET /api/events
router.get('/', async (req, res, next) => {
  try {
    const events = await Event.find({ organizationId: req.orgId })
      .sort({ createdAt: -1 })
      .lean();
    const eventIds = events.map((e) => e._id);
    const tickets = await TicketCategory.find({ eventId: { $in: eventIds } }).lean();

    const ticketsByEvent = new Map();
    for (const t of tickets) {
      const key = String(t.eventId);
      if (!ticketsByEvent.has(key)) ticketsByEvent.set(key, []);
      ticketsByEvent.get(key).push({
        ...t,
        remainingSeats: Math.max(0, t.capacity - t.registeredCount),
      });
    }

    const enriched = events.map((e) => ({
      ...e,
      ticketCategories: ticketsByEvent.get(String(e._id)) || [],
    }));

    return res.json({ events: enriched });
  } catch (err) {
    return next(err);
  }
});

// POST /api/events
router.post('/', async (req, res, next) => {
  try {
    const {
      name,
      slug,
      description,
      category,
      date,
      startTime,
      endTime,
      mode,
      venue,
      organizerDetails,
      contactEmail,
      contactPhone,
      bannerUrl,
      logoUrl,
      galleryImages,
      promoVideoUrl,
      maxRegistrations,
      registrationStartDate,
      registrationEndDate,
      ticketCategories,
    } = req.body;

    if (!name || String(name).trim().length < 3) {
      return res.status(400).json({ message: 'Event name must be at least 3 characters' });
    }
    if (!description || !String(description).trim()) {
      return res.status(400).json({ message: 'Event description is required' });
    }
    if (!category || !String(category).trim()) {
      return res.status(400).json({ message: 'Event category is required' });
    }
    if (!date || Number.isNaN(new Date(date).getTime())) {
      return res.status(400).json({ message: 'Valid event date is required' });
    }
    if (!startTime || !endTime) {
      return res.status(400).json({ message: 'Start time and end time are required' });
    }
    if (!venue || !String(venue).trim()) {
      return res.status(400).json({ message: 'Venue or meeting link is required' });
    }

    const resolvedContactEmail = String(contactEmail || req.organization.email).trim().toLowerCase();
    const resolvedContactPhone = String(contactPhone || req.organization.phone).trim();
    if (!EMAIL_REGEX.test(resolvedContactEmail)) {
      return res.status(400).json({ message: 'Valid contact email is required' });
    }
    if (!PHONE_REGEX.test(resolvedContactPhone)) {
      return res.status(400).json({ message: 'Valid contact phone is required' });
    }

    const uniqueSlug = await generateUniqueSlug(Event, name, slug);
    const defaultLanding = buildDefaultLandingPage({
      name: String(name).trim(),
      description: String(description).trim(),
      startTime: String(startTime).trim(),
      venue: String(venue).trim(),
      mode: mode || 'offline',
      organizerDetails: String(organizerDetails || req.organization.name).trim(),
      contactEmail: resolvedContactEmail,
      contactPhone: resolvedContactPhone,
      bannerUrl: String(bannerUrl || '').trim(),
    });

    const event = await Event.create({
      organizationId: req.orgId,
      name: String(name).trim(),
      slug: uniqueSlug,
      description: String(description).trim(),
      category: String(category).trim(),
      date: new Date(date),
      startTime: String(startTime).trim(),
      endTime: String(endTime).trim(),
      mode: ['online', 'offline', 'hybrid'].includes(mode) ? mode : 'offline',
      venue: String(venue).trim(),
      organizerDetails: String(organizerDetails || req.organization.name).trim(),
      contactEmail: resolvedContactEmail,
      contactPhone: resolvedContactPhone,
      bannerUrl: String(bannerUrl || '').trim(),
      logoUrl: String(logoUrl || '').trim(),
      galleryImages: Array.isArray(galleryImages) ? galleryImages.filter(Boolean) : [],
      promoVideoUrl: String(promoVideoUrl || '').trim(),
      maxRegistrations: Math.max(1, Number(maxRegistrations || 500)),
      registrationStartDate: registrationStartDate ? new Date(registrationStartDate) : null,
      registrationEndDate: registrationEndDate ? new Date(registrationEndDate) : null,
      landingPage: defaultLanding,
      formFields: buildDefaultFormFields(),
    });

    const initialTickets =
      Array.isArray(ticketCategories) && ticketCategories.length > 0
        ? ticketCategories
        : [{ name: 'General Admission', description: 'Free standard entry pass', capacity: 100 }];

    const createdTickets = await TicketCategory.insertMany(
      initialTickets.map((t) => ({
        eventId: event._id,
        name: String(t.name || 'General Admission').trim(),
        description: String(t.description || '').trim(),
        capacity: Math.max(1, Number(t.capacity || 100)),
        isActive: t.isActive !== false,
      }))
    );

    return res.status(201).json({
      event,
      ticketCategories: createdTickets,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id
router.get('/:id', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    const ticketCategories = await TicketCategory.find({ eventId: event._id }).sort({ createdAt: 1 });
    return res.json({ event, ticketCategories });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id
router.put('/:id', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const updatable = [
      'name',
      'description',
      'category',
      'date',
      'startTime',
      'endTime',
      'mode',
      'venue',
      'organizerDetails',
      'contactEmail',
      'contactPhone',
      'bannerUrl',
      'logoUrl',
      'galleryImages',
      'promoVideoUrl',
      'maxRegistrations',
      'registrationStartDate',
      'registrationEndDate',
    ];

    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        if (field === 'date') {
          const parsed = new Date(req.body.date);
          if (Number.isNaN(parsed.getTime())) {
            return res.status(400).json({ message: 'Invalid event date' });
          }
          event.date = parsed;
        } else if (field === 'registrationStartDate' || field === 'registrationEndDate') {
          event[field] = req.body[field] ? new Date(req.body[field]) : null;
        } else if (field === 'maxRegistrations') {
          const maxVal = Number(req.body.maxRegistrations);
          if (Number.isNaN(maxVal) || maxVal < event.totalRegistrations || maxVal < 1) {
            return res.status(400).json({
              message: `Maximum registrations must be at least ${Math.max(1, event.totalRegistrations)}`,
            });
          }
          event.maxRegistrations = maxVal;
        } else {
          event[field] = req.body[field];
        }
      }
    }

    if (req.body.slug && req.body.slug !== event.slug) {
      event.slug = await generateUniqueSlug(Event, event.name, req.body.slug, event._id);
    }

    await event.save();
    return res.json({ event });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/events/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    await Promise.all([
      TicketCategory.deleteMany({ eventId: event._id }),
      Registration.deleteMany({ eventId: event._id }),
      Event.deleteOne({ _id: event._id }),
    ]);
    return res.json({ message: 'Event and associated records deleted' });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id/landing-page
router.put('/:id/landing-page', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const {
      template,
      heroHeading,
      heroSubheading,
      heroCtaText,
      customBannerUrl,
      highlights,
      theme,
      sections,
    } = req.body;

    if (template && ['modern-hero', 'editorial-minimal', 'vibrant-fest'].includes(template)) {
      event.landingPage.template = template;
    }
    if (heroHeading !== undefined) event.landingPage.heroHeading = String(heroHeading);
    if (heroSubheading !== undefined) event.landingPage.heroSubheading = String(heroSubheading);
    if (heroCtaText !== undefined) event.landingPage.heroCtaText = String(heroCtaText || 'Register Now');
    if (customBannerUrl !== undefined) event.landingPage.customBannerUrl = String(customBannerUrl);
    if (Array.isArray(highlights)) {
      event.landingPage.highlights = highlights.map((h) => String(h).trim()).filter(Boolean);
    }
    if (theme && typeof theme === 'object') {
      event.landingPage.theme = {
        ...event.landingPage.theme.toObject(),
        ...theme,
      };
    }
    if (Array.isArray(sections)) {
      event.landingPage.sections = sections.map((sec, idx) => ({
        id: sec.id || `sec-${Date.now()}-${idx}`,
        type: sec.type,
        title: String(sec.title || 'Section').trim(),
        visible: sec.visible !== false,
        order: idx,
        content: sec.content || {},
      }));
    }

    await event.save();
    return res.json({ landingPage: event.landingPage });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id/form-fields
router.put('/:id/form-fields', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    const { formFields } = req.body;
    if (!Array.isArray(formFields) || formFields.length === 0) {
      return res.status(400).json({ message: 'At least one registration form field is required' });
    }

    const seenKeys = new Set();
    const cleaned = [];
    for (let i = 0; i < formFields.length; i += 1) {
      const f = formFields[i];
      const label = String(f.label || '').trim();
      if (!label) {
        return res.status(400).json({ message: `Field #${i + 1} label is required` });
      }
      const keyBase = String(f.key || label)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      let key = keyBase || `field_${i + 1}`;
      if (seenKeys.has(key)) {
        key = `${key}_${i + 1}`;
      }
      seenKeys.add(key);

      cleaned.push({
        id: f.id || `fld-${Date.now()}-${i}`,
        key,
        label,
        type: f.type,
        placeholder: String(f.placeholder || ''),
        required: Boolean(f.required),
        options: Array.isArray(f.options)
          ? f.options.map((opt) => String(opt).trim()).filter(Boolean)
          : [],
        validation: {
          minLength: f.validation?.minLength ?? null,
          maxLength: f.validation?.maxLength ?? null,
          min: f.validation?.min ?? null,
          max: f.validation?.max ?? null,
        },
        order: i,
      });
    }

    event.formFields = cleaned;
    await event.save();
    return res.json({ formFields: event.formFields });
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id/tickets
router.get('/:id/tickets', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const tickets = await TicketCategory.find({ eventId: event._id }).sort({ createdAt: 1 });
    return res.json({ ticketCategories: tickets });
  } catch (err) {
    return next(err);
  }
});

// POST /api/events/:id/tickets
router.post('/:id/tickets', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const { name, description, capacity, isActive } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Ticket category name is required' });
    }
    const parsedCapacity = Number(capacity);
    if (Number.isNaN(parsedCapacity) || parsedCapacity < 1) {
      return res.status(400).json({ message: 'Ticket capacity must be at least 1' });
    }

    const ticket = await TicketCategory.create({
      eventId: event._id,
      name: String(name).trim(),
      description: String(description || '').trim(),
      capacity: parsedCapacity,
      isActive: isActive !== false,
    });

    return res.status(201).json({ ticket });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/events/:id/tickets/:ticketId
router.put('/:id/tickets/:ticketId', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const ticket = await TicketCategory.findOne({
      _id: req.params.ticketId,
      eventId: event._id,
    });
    if (!ticket) return res.status(404).json({ message: 'Ticket category not found' });

    if (req.body.name !== undefined) {
      if (!String(req.body.name).trim()) {
        return res.status(400).json({ message: 'Ticket category name is required' });
      }
      ticket.name = String(req.body.name).trim();
    }
    if (req.body.description !== undefined) {
      ticket.description = String(req.body.description).trim();
    }
    if (req.body.capacity !== undefined) {
      const cap = Number(req.body.capacity);
      if (Number.isNaN(cap) || cap < ticket.registeredCount || cap < 1) {
        return res.status(400).json({
          message: `Capacity must be at least ${Math.max(1, ticket.registeredCount)}`,
        });
      }
      ticket.capacity = cap;
    }
    if (req.body.isActive !== undefined) {
      ticket.isActive = Boolean(req.body.isActive);
    }

    await ticket.save();
    return res.json({ ticket });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/events/:id/tickets/:ticketId
router.delete('/:id/tickets/:ticketId', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const ticket = await TicketCategory.findOne({
      _id: req.params.ticketId,
      eventId: event._id,
    });
    if (!ticket) return res.status(404).json({ message: 'Ticket category not found' });
    if (ticket.registeredCount > 0) {
      return res.status(400).json({
        message: 'Cannot delete a ticket category that already has registrations. Disable it instead.',
      });
    }

    await TicketCategory.deleteOne({ _id: ticket._id });
    return res.json({ message: 'Ticket category removed' });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/events/:id/status
router.patch('/:id/status', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const { status, registrationsClosed } = req.body;
    if (status !== undefined) {
      if (!['draft', 'published', 'cancelled'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }
      if (status === 'published') {
        const ticketCount = await TicketCategory.countDocuments({
          eventId: event._id,
          isActive: true,
        });
        if (ticketCount === 0) {
          return res.status(400).json({
            message: 'Add at least one active ticket category before publishing',
          });
        }
      }
      event.status = status;
    }

    if (registrationsClosed !== undefined) {
      event.registrationsClosed = Boolean(registrationsClosed);
    }

    await event.save();
    return res.json({ event });
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id/analytics
router.get('/:id/analytics', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const [tickets, timeline] = await Promise.all([
      TicketCategory.find({ eventId: event._id }).sort({ createdAt: 1 }).lean(),
      Registration.aggregate([
        { $match: { eventId: event._id } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const totalCategoryCapacity = tickets.reduce((sum, t) => sum + t.capacity, 0);
    const effectiveMax = Math.min(event.maxRegistrations, totalCategoryCapacity || event.maxRegistrations);
    const totalRegistrations = event.totalRegistrations;
    const seatsRemaining = Math.max(0, effectiveMax - totalRegistrations);

    return res.json({
      stats: {
        totalRegistrations,
        maxRegistrations: event.maxRegistrations,
        effectiveMax,
        seatsRemaining,
      },
      ticketBreakdown: tickets.map((t) => ({
        id: t._id,
        name: t.name,
        capacity: t.capacity,
        registeredCount: t.registeredCount,
        remainingSeats: Math.max(0, t.capacity - t.registeredCount),
        isActive: t.isActive,
      })),
      registrationsOverTime: timeline.map((row) => ({
        date: row._id,
        count: row.count,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id/registrations
router.get('/:id/registrations', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const { search, ticketCategoryId, from, to } = req.query;
    const query = { eventId: event._id };

    if (ticketCategoryId && mongoose.Types.ObjectId.isValid(String(ticketCategoryId))) {
      query.ticketCategoryId = ticketCategoryId;
    }

    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(String(from));
      if (to) {
        const endDate = new Date(String(to));
        endDate.setHours(23, 59, 59, 999);
        query.createdAt.$lte = endDate;
      }
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [
        { registrationId: regex },
        { participantName: regex },
        { participantEmail: regex },
        { participantPhone: regex },
        { 'answers.value': regex },
      ];
    }

    const registrations = await Registration.find(query).sort({ createdAt: -1 }).lean();
    return res.json({ registrations });
  } catch (err) {
    return next(err);
  }
});

// GET /api/events/:id/registrations/export
router.get('/:id/registrations/export', async (req, res, next) => {
  try {
    const event = await findOwnedEvent(req.params.id, req.orgId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const registrations = await Registration.find({ eventId: event._id })
      .sort({ createdAt: -1 })
      .lean();

    const fieldCols = event.formFields
      .slice()
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const headers = [
      'Registration ID',
      'Ticket Category',
      'Participant Name',
      'Participant Email',
      'Participant Phone',
      'Registered At',
      ...fieldCols.map((f) => f.label),
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const reg of registrations) {
      const answerMap = new Map(reg.answers.map((a) => [a.key, a.value]));
      const row = [
        reg.registrationId,
        reg.ticketCategoryName,
        reg.participantName,
        reg.participantEmail,
        reg.participantPhone,
        new Date(reg.createdAt).toISOString(),
        ...fieldCols.map((f) => answerMap.get(f.key) ?? ''),
      ];
      lines.push(row.map(escapeCsvCell).join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${event.slug}-registrations.csv"`
    );
    return res.send(lines.join('\n'));
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
