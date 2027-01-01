'use strict';

const { User } = require('../models');

function configuredAdminShortIds() {
  return String(process.env.ADMIN_SHORT_IDS || '')
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
}

async function promoteConfiguredAdmins() {
  const shortIds = configuredAdminShortIds();
  if (shortIds.length === 0) return 0;

  const [count] = await User.update(
    { role: 'admin' },
    { where: { short_id: shortIds } }
  );
  return count;
}

async function ensureConfiguredAdmin(user) {
  if (!user) return user;

  const shortId = String(user.short_id || '').toUpperCase();
  if (!configuredAdminShortIds().includes(shortId) || user.role === 'admin') {
    return user;
  }

  user.role = 'admin';
  await user.save();
  return user;
}

module.exports = {
  configuredAdminShortIds,
  promoteConfiguredAdmins,
  ensureConfiguredAdmin,
};
