const jwt = require('jsonwebtoken');
const Organization = require('../models/Organization');
const Admin = require('../models/Admin');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_fallback_secret_change_in_production';
}

function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function requireOrgAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role !== 'org' || !decoded.id) {
      return res.status(403).json({ message: 'Organization access required' });
    }

    const org = await Organization.findById(decoded.id).select('-passwordHash');
    if (!org) {
      return res.status(401).json({ message: 'Organization account not found' });
    }
    if (!org.isActive) {
      return res.status(403).json({
        message: 'Your organization account has been deactivated by the platform admin.',
      });
    }

    req.organization = org;
    req.orgId = org._id;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token' });
  }
}

async function requireAdminAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ message: 'Admin authentication required' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.role !== 'admin' || !decoded.id) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    const admin = await Admin.findById(decoded.id).select('-passwordHash');
    if (!admin) {
      return res.status(401).json({ message: 'Admin account not found' });
    }

    req.admin = admin;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired admin token' });
  }
}

module.exports = {
  signToken,
  requireOrgAuth,
  requireAdminAuth,
};
