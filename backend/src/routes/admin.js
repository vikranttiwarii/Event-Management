const express = require('express');
const Admin = require('../models/Admin');
const Organization = require('../models/Organization');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { signToken, requireAdminAuth } = require('../middleware/auth');

const router = express.Router();

// POST /api/admin/login
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Admin email and password are required' });
    }

    const admin = await Admin.findOne({ email }).select('+passwordHash');
    if (!admin || !(await admin.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid admin credentials' });
    }

    const token = signToken({ id: admin._id, role: 'admin' });
    return res.json({
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.use(requireAdminAuth);

// GET /api/admin/overview
router.get('/overview', async (_req, res, next) => {
  try {
    const [totalOrganizations, activeOrganizations, totalEvents, publishedEvents, totalRegistrations] =
      await Promise.all([
        Organization.countDocuments(),
        Organization.countDocuments({ isActive: true }),
        Event.countDocuments(),
        Event.countDocuments({ status: 'published', isTakenDown: false }),
        Registration.countDocuments(),
      ]);

    return res.json({
      stats: {
        totalOrganizations,
        activeOrganizations,
        totalEvents,
        publishedEvents,
        totalRegistrations,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/organizations
router.get('/organizations', async (_req, res, next) => {
  try {
    const [organizations, eventCounts, regCounts] = await Promise.all([
      Organization.find().select('-passwordHash').sort({ createdAt: -1 }).lean(),
      Event.aggregate([{ $group: { _id: '$organizationId', count: { $sum: 1 } } }]),
      Registration.aggregate([{ $group: { _id: '$organizationId', count: { $sum: 1 } } }]),
    ]);

    const eventMap = new Map(eventCounts.map((r) => [String(r._id), r.count]));
    const regMap = new Map(regCounts.map((r) => [String(r._id), r.count]));

    return res.json({
      organizations: organizations.map((org) => ({
        ...org,
        eventCount: eventMap.get(String(org._id)) || 0,
        registrationCount: regMap.get(String(org._id)) || 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/organizations/:id/status
router.patch('/organizations/:id/status', async (req, res, next) => {
  try {
    const org = await Organization.findById(req.params.id).select('-passwordHash');
    if (!org) {
      return res.status(404).json({ message: 'Organization not found' });
    }
    org.isActive = Boolean(req.body.isActive);
    await org.save();
    return res.json({ organization: org });
  } catch (err) {
    return next(err);
  }
});

// GET /api/admin/events
router.get('/events', async (_req, res, next) => {
  try {
    const events = await Event.find()
      .populate('organizationId', 'name email isActive')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ events });
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/admin/events/:id/takedown
router.patch('/events/:id/takedown', async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    event.isTakenDown = Boolean(req.body.isTakenDown);
    event.takedownReason = event.isTakenDown
      ? String(req.body.reason || 'Taken down by platform administrator').trim()
      : '';
    await event.save();
    return res.json({ event });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
