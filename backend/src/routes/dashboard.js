const express = require('express');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { requireOrgAuth } = require('../middleware/auth');

const router = express.Router();

// GET /api/dashboard
router.get('/', requireOrgAuth, async (req, res, next) => {
  try {
    const orgId = req.orgId;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [events, totalRegistrations, recentRegistrations] = await Promise.all([
      Event.find({ organizationId: orgId }).sort({ date: 1, createdAt: -1 }).lean(),
      Registration.countDocuments({ organizationId: orgId }),
      Registration.find({ organizationId: orgId })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('eventId', 'name slug')
        .lean(),
    ]);

    const upcomingEvents = [];
    const pastEvents = [];
    let activeEventsCount = 0;

    for (const evt of events) {
      const eventDate = new Date(evt.date);
      const isUpcoming = eventDate >= startOfToday && evt.status !== 'cancelled';

      if (evt.status === 'published' && !evt.isTakenDown && !evt.registrationsClosed && eventDate >= startOfToday) {
        activeEventsCount += 1;
      }

      if (isUpcoming) {
        upcomingEvents.push(evt);
      } else {
        pastEvents.push(evt);
      }
    }

    return res.json({
      stats: {
        totalEvents: events.length,
        activeEvents: activeEventsCount,
        totalRegistrations,
        upcomingCount: upcomingEvents.length,
        pastCount: pastEvents.length,
      },
      upcomingEvents,
      pastEvents: pastEvents.reverse(),
      recentRegistrations: recentRegistrations.map((reg) => ({
        id: reg._id,
        registrationId: reg.registrationId,
        participantName: reg.participantName,
        participantEmail: reg.participantEmail,
        ticketCategoryName: reg.ticketCategoryName,
        eventName: reg.eventId?.name || 'Event',
        eventSlug: reg.eventId?.slug || '',
        createdAt: reg.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
