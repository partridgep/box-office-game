'use strict';

const { rateLimit } = require('express-rate-limit');

function jsonLimiter({ windowMs, max }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Try again later.' },
  });
}

const authLimiter = jsonLimiter({ windowMs: 15 * 60 * 1000, max: 30 });
const guessLimiter = jsonLimiter({ windowMs: 15 * 60 * 1000, max: 40 });
const adminProxyLimiter = jsonLimiter({ windowMs: 15 * 60 * 1000, max: 60 });

module.exports = {
  authLimiter,
  guessLimiter,
  adminProxyLimiter,
};
