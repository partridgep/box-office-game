'use strict';

const fs = require('fs');
const { Movie, User } = require('../models');
const {
  MOVIE_PATH,
  FOLLOW_PATH,
  injectPreview,
  moviePreview,
  followPreview,
  requestUrl,
} = require('../utils/openGraphHtml');

async function loadMovie(tmdbID) {
  const movie = await Movie.findOne({
    where: { tmdbID: Number(tmdbID) },
    attributes: ['title', 'poster', 'plot'],
  });
  if (!movie?.title) return null;
  return {
    title: movie.title,
    poster: movie.poster || null,
    plot: movie.plot || null,
  };
}

async function loadFollow(code) {
  const user = await User.findOne({
    where: { short_id: String(code || '').trim().toUpperCase() },
    attributes: ['name', 'short_id'],
  });
  if (!user?.name) return null;
  return { name: user.name, short_id: user.short_id };
}

async function previewForRequest(url) {
  const movieMatch = url.match(MOVIE_PATH);
  if (movieMatch) {
    const movie = await loadMovie(movieMatch[1]);
    if (!movie?.title) return null;
    const fromGuess = new URL(url, 'http://localhost').searchParams.has('fromGuess');
    return moviePreview(movie, fromGuess);
  }

  const followMatch = url.match(FOLLOW_PATH);
  if (followMatch) {
    const player = await loadFollow(decodeURIComponent(followMatch[1]));
    if (!player?.name) return null;
    return followPreview(player);
  }

  return null;
}

function createOpenGraphMiddleware(indexHtmlPath) {
  return async function openGraphHtml(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();

    const url = req.originalUrl || req.url || '';
    if (!MOVIE_PATH.test(url) && !FOLLOW_PATH.test(url)) return next();

    try {
      const preview = await previewForRequest(url);
      if (!preview) return next();

      const html = injectPreview(
        fs.readFileSync(indexHtmlPath, 'utf8'),
        preview,
        requestUrl(req)
      );

      res.status(200);
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.set('Cache-Control', 'no-store');
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.send(html);
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { createOpenGraphMiddleware };
