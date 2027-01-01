'use strict';

const POSTER_OG = 'https://image.tmdb.org/t/p/w780';
const MOVIE_PATH = /^\/movie\/(\d+)\/?(?:\?.*)?$/;
const FOLLOW_PATH = /^\/follow\/([^/?#]+)\/?(?:\?.*)?$/;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function challengeDescription(title) {
  return `Can you predict the box office performance for ${title}? We'll see if you end up more accurate than me!`;
}

function posterUrl(poster) {
  if (!poster) return '';
  return `${POSTER_OG}${poster.startsWith('/') ? poster : `/${poster}`}`;
}

function stripPreviewTags(html) {
  return html.replace(
    /\s*<meta\s+(?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>/gi,
    ''
  );
}

function injectPreview(html, preview, pageUrl) {
  const image = preview.image ?? '';
  const tags = [
    `<meta name="description" content="${escapeHtml(preview.description)}" />`,
    `<meta property="og:site_name" content="Box Office Guesser" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(preview.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(preview.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${escapeHtml(preview.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(preview.description)}" />`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : '',
  ]
    .filter(Boolean)
    .join('\n    ');

  return stripPreviewTags(html)
    .replace(
      /<title>[\s\S]*?<\/title>/,
      `<title>${escapeHtml(preview.documentTitle)}</title>`
    )
    .replace('</head>', `    ${tags}\n  </head>`);
}

function moviePreview(movie, fromGuess) {
  return {
    documentTitle: `${movie.title} · Box Office Guesser`,
    title: movie.title,
    description: fromGuess
      ? challengeDescription(movie.title)
      : movie.plot?.trim() || `Predict the box office for ${movie.title}.`,
    image: posterUrl(movie.poster) || undefined,
  };
}

function followPreview(player) {
  const name = String(player.name || '').trim() || 'A friend';
  return {
    documentTitle: `Follow ${name} · Box Office Guesser`,
    title: `Follow ${name}`,
    description: `Follow ${name} on Box Office Guesser and compare box office predictions.`,
  };
}

function requestUrl(req) {
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost';
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  return `${proto}://${host}${req.originalUrl || req.url || '/'}`;
}

module.exports = {
  MOVIE_PATH,
  FOLLOW_PATH,
  injectPreview,
  moviePreview,
  followPreview,
  requestUrl,
};
