const express = require('express');
const Organization = require('../models/Organization');
const { signToken, requireOrgAuth } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');
const { EMAIL_REGEX, PHONE_REGEX } = require('../utils/validation');

const router = express.Router();

function formatOrg(org) {
  return {
    id: org._id,
    name: org.name,
    email: org.email,
    phone: org.phone,
    logoUrl: org.logoUrl,
    description: org.description,
    isActive: org.isActive,
    createdAt: org.createdAt,
  };
}

// POST /api/auth/register
router.post('/register', uploadImage.single('logo'), async (req, res, next) => {
  try {
    const { name, email, phone, password, description, logoUrl } = req.body;

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ message: 'Organization name must be at least 2 characters' });
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address' });
    }
    const cleanPhone = String(phone || '').trim();
    if (!PHONE_REGEX.test(cleanPhone)) {
      return res.status(400).json({ message: 'Please provide a valid phone number' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const existing = await Organization.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'An organization with this email already exists' });
    }

    const passwordHash = await Organization.hashPassword(String(password));
    const resolvedLogoUrl = req.file
      ? `/uploads/${req.file.filename}`
      : String(logoUrl || '').trim();

    const org = await Organization.create({
      name: String(name).trim(),
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash,
      logoUrl: resolvedLogoUrl,
      description: String(description || '').trim(),
    });

    const token = signToken({ id: org._id, role: 'org' });
    return res.status(201).json({
      token,
      organization: formatOrg(org),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const cleanEmail = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!cleanEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const org = await Organization.findOne({ email: cleanEmail }).select('+passwordHash');
    if (!org) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const matches = await org.comparePassword(password);
    if (!matches) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!org.isActive) {
      return res.status(403).json({
        message: 'This organization account has been deactivated by the platform admin.',
      });
    }

    const token = signToken({ id: org._id, role: 'org' });
    return res.json({
      token,
      organization: formatOrg(org),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireOrgAuth, (req, res) => {
  return res.json({ organization: formatOrg(req.organization) });
});

// PUT /api/auth/me
router.put('/me', requireOrgAuth, uploadImage.single('logo'), async (req, res, next) => {
  try {
    const { name, phone, description, logoUrl } = req.body;
    const org = req.organization;

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({ message: 'Organization name must be at least 2 characters' });
      }
      org.name = String(name).trim();
    }
    if (phone !== undefined) {
      if (!PHONE_REGEX.test(String(phone).trim())) {
        return res.status(400).json({ message: 'Invalid phone number format' });
      }
      org.phone = String(phone).trim();
    }
    if (description !== undefined) {
      org.description = String(description).trim();
    }
    if (req.file) {
      org.logoUrl = `/uploads/${req.file.filename}`;
    } else if (logoUrl !== undefined) {
      org.logoUrl = String(logoUrl).trim();
    }

    await org.save();
    return res.json({ organization: formatOrg(org) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  return res.json({ message: 'Logged out successfully' });
});

module.exports = router;
