'use strict';

const authenticateUser = require('./authenticateUser');
const { User } = require('../models');

async function requireAdmin(req, res, next) {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'Missing authorization header' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    req.adminUser = user;
    next();
  } catch (error) {
    console.error('Failed to authorize admin:', error);
    return res.status(500).json({ error: 'Failed to authorize admin' });
  }
}

function requireAdminIfFullGuesses(req, res, next) {
  const wantsIdentities =
    req.query.full === '1' || req.query.full === 'true';
  if (!wantsIdentities) return next();
  return authenticateUser(req, res, () => requireAdmin(req, res, next));
}

module.exports = {
  requireAdmin,
  requireAdminIfFullGuesses,
};
