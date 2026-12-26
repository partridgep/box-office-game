'use strict';

const { resolveRunPhases, daysSinceRelease } = require('./runPhaseService');

// Decides which movies a "current" refresh touches: the ones where new data
// can reasonably appear. A "full" refresh ignores this and covers every movie.
// Every caller goes through selectMoviesForScope, so the rule only lives here.

const REFRESH_SCOPES = new Set(['full', 'current']);
const UPCOMING_WINDOW_DAYS = 120;
const RECENTLY_FINISHED_DAYS = 140;
const RECENTLY_ADDED_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const normalizeScope = (scope) => (REFRESH_SCOPES.has(scope) ? scope : 'full');

function isCurrentRelease(movie, runPhase, now = Date.now()) {
  if (runPhase === 'tracking') return true;

  const days = daysSinceRelease(movie.released, now);
  if (runPhase === 'not_opened' && days != null && -days <= UPCOMING_WINDOW_DAYS) {
    return true;
  }
  if (runPhase === 'finished' && days != null && days <= RECENTLY_FINISHED_DAYS) {
    return true;
  }

  const createdAt = movie.createdAt ? new Date(movie.createdAt).getTime() : NaN;
  return Number.isFinite(createdAt) && now - createdAt <= RECENTLY_ADDED_DAYS * DAY_MS;
}

/** Returns the subset of `movies` a refresh with `scope` should process. */
async function selectMoviesForScope(movies, scope, { now = Date.now() } = {}) {
  if (normalizeScope(scope) === 'full') return movies;

  const phaseById = await resolveRunPhases(movies, { now });
  return movies.filter((movie) =>
    isCurrentRelease(movie, phaseById.get(String(movie.id)), now)
  );
}

module.exports = {
  REFRESH_SCOPES,
  normalizeScope,
  isCurrentRelease,
  selectMoviesForScope,
};
