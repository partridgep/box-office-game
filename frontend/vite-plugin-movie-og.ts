import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, PreviewServer, ViteDevServer } from "vite";

const pluginDir = path.dirname(fileURLToPath(import.meta.url));

const API_ORIGIN = process.env.OG_API_ORIGIN || "http://localhost:5005";
const POSTER_OG = "https://image.tmdb.org/t/p/w780";
const MOVIE_PATH = /^\/movie\/(\d+)\/?(?:\?.*)?$/;
const FOLLOW_PATH = /^\/follow\/([^/?#]+)\/?(?:\?.*)?$/;

type OgMovie = {
  title: string;
  poster: string | null;
  plot: string | null;
};

type OgFollow = {
  name: string;
  short_id: string;
};

type OgPreview = {
  documentTitle: string;
  title: string;
  description: string;
  image?: string;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function challengeDescription(title: string) {
  return `Can you predict the box office performance for ${title}? We'll see if you end up more accurate than me!`;
}

function posterUrl(poster: string | null) {
  if (!poster) return "";
  return `${POSTER_OG}${poster.startsWith("/") ? poster : `/${poster}`}`;
}

function stripPreviewTags(html: string) {
  return html.replace(
    /\s*<meta\s+(?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*>/gi,
    ""
  );
}

function injectPreview(html: string, preview: OgPreview, pageUrl: string) {
  const image = preview.image ?? "";
  const tags = [
    `<meta name="description" content="${escapeHtml(preview.description)}" />`,
    `<meta property="og:site_name" content="Box Office Guesser" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtml(preview.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(preview.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`,
    image ? `<meta property="og:image" content="${escapeHtml(image)}" />` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${escapeHtml(preview.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(preview.description)}" />`,
    image ? `<meta name="twitter:image" content="${escapeHtml(image)}" />` : "",
  ]
    .filter(Boolean)
    .join("\n    ");

  return stripPreviewTags(html)
    .replace(
      /<title>[\s\S]*?<\/title>/,
      `<title>${escapeHtml(preview.documentTitle)}</title>`
    )
    .replace("</head>", `    ${tags}\n  </head>`);
}

function moviePreview(movie: OgMovie, fromGuess: boolean): OgPreview {
  return {
    documentTitle: `${movie.title} · Box Office Guesser`,
    title: movie.title,
    description: fromGuess
      ? challengeDescription(movie.title)
      : movie.plot?.trim() || `Predict the box office for ${movie.title}.`,
    image: posterUrl(movie.poster) || undefined,
  };
}

function followPreview(player: OgFollow): OgPreview {
  const name = player.name.trim() || "A friend";
  return {
    documentTitle: `Follow ${name} · Box Office Guesser`,
    title: `Follow ${name}`,
    description: `Follow ${name} on Box Office Guesser and compare box office predictions.`,
  };
}

async function loadMovie(tmdbID: string): Promise<OgMovie | null> {
  const response = await fetch(`${API_ORIGIN}/api/og/movie/${tmdbID}`);
  if (!response.ok) return null;
  return (await response.json()) as OgMovie;
}

async function loadFollow(code: string): Promise<OgFollow | null> {
  const response = await fetch(
    `${API_ORIGIN}/api/og/follow/${encodeURIComponent(code)}`
  );
  if (!response.ok) return null;
  return (await response.json()) as OgFollow;
}

function requestUrl(req: IncomingMessage) {
  const host = req.headers.host ?? "localhost:5173";
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = Array.isArray(protoHeader)
    ? protoHeader[0]
    : protoHeader || "http";
  return `${proto}://${host}${req.url ?? "/"}`;
}

async function previewForRequest(url: string): Promise<OgPreview | null> {
  const movieMatch = url.match(MOVIE_PATH);
  if (movieMatch) {
    const movie = await loadMovie(movieMatch[1]);
    if (!movie?.title) return null;
    const fromGuess = new URL(url, "http://localhost").searchParams.has(
      "fromGuess"
    );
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

function openGraphMiddleware(getHtml: (req: IncomingMessage) => Promise<string>) {
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void
  ) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();

    const url = req.url ?? "";
    if (!MOVIE_PATH.test(url) && !FOLLOW_PATH.test(url)) return next();

    try {
      const preview = await previewForRequest(url);
      if (!preview) return next();

      const html = injectPreview(await getHtml(req), preview, requestUrl(req));

      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      res.end(html);
    } catch {
      next();
    }
  };
}

export function movieOpenGraphPlugin(): Plugin {
  const indexHtmlPath = path.resolve(pluginDir, "index.html");

  return {
    name: "movie-open-graph",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(
        openGraphMiddleware(async (req) => {
          const raw = fs.readFileSync(indexHtmlPath, "utf8");
          return server.transformIndexHtml(req.url ?? "/", raw);
        })
      );
    },
    configurePreviewServer(server: PreviewServer) {
      const distHtmlPath = path.resolve(pluginDir, "dist/index.html");
      server.middlewares.use(
        openGraphMiddleware(async () => fs.readFileSync(distHtmlPath, "utf8"))
      );
    },
  };
}
