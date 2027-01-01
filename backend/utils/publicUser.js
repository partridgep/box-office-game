'use strict';

function toPublicUser(user) {
  const plain = user?.get ? user.get({ plain: true }) : user;
  if (!plain) return null;

  return {
    id: plain.id,
    name: plain.name,
    short_id: plain.short_id,
    role: plain.role === 'admin' ? 'admin' : 'player',
  };
}

module.exports = { toPublicUser };
