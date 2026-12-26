const cheerio = require("cheerio");

/**
 * Scrapes Box Office Mojo for box office data of a movie.
 * @param {string} imdbID - The IDMb ID of the movie.
 * @returns {Promise<Object>} - The box office data.
 */

const BOM_ORIGIN = "https://www.boxofficemojo.com";

function parseMoney(value) {
  if (!value) return 0;
  const n = Number(value.replace(/[$,]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function normalizeText(value) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Reads a hero total ("Worldwide", "Domestic (41.1%)", "International (58.9%)").
 * Re-release titles label the primary total "Worldwide (all releases)".
 */
function getHeroTotal($, label) {
  const prefix = label.toLowerCase();
  return (
    $(".mojo-hero-total")
      .filter((_, el) =>
        normalizeText($(el).find(".mojo-hero-total-label").text()).startsWith(prefix)
      )
      .first()
      .find(".mojo-hero-total-value")
      .text()
      .trim() || null
  );
}

/** Reads a summary banner value by its full label, e.g. "Opening Weekend (domestic)". */
function getBannerMoney($, label) {
  const wanted = label.toLowerCase();
  return (
    $(".mojo-area-banner-label")
      .filter((_, el) => normalizeText($(el).text()) === wanted)
      .first()
      .closest("div")
      .find(".mojo-area-banner-value span.money")
      .first()
      .text()
      .trim() || null
  );
}

/** Re-release titles link their original run from the release picker dropdown. */
function findOriginalReleaseHref($) {
  return $('option[value*="/releasegroup/"]')
    .filter((_, el) => $(el).text().trim() === "Original Release")
    .first()
    .attr("value");
}

function getMoneyCellText(cell) {
  return cell.find("span.money").text().trim() || cell.text().trim();
}

function areaTableColumns($, table) {
  const columns = {};
  table
    .find("tr")
    .first()
    .find("th")
    .each((i, th) => {
      const label = $(th).find("a").first().text().trim() || $(th).text().trim();
      columns[label] = i;
    });
  return columns;
}

/**
 * Lists every international territory release (market, release ID, release
 * date, opening, current gross) from the area table. Domestic and the
 * "Other areas" lump are excluded. Re-release title pages aggregate rows by
 * area without release IDs, so they yield nothing; use the release group page.
 */
function parseTerritories($) {
  const table = $("table.mojo-area-table").first();
  if (!table.length) return [];

  const columns = areaTableColumns($, table);
  const territories = new Map();

  table.find("tr.mojo-area-table-row").each((_, row) => {
    const cells = $(row).find("td");
    const cell = (label) => (columns[label] == null ? $() : cells.eq(columns[label]));

    const link = cell("Area").find('a[href*="/release/rl"]').first();
    const releaseId = link.attr("href")?.match(/\/release\/(rl\d+)/)?.[1];
    const market = link.text().trim();
    if (!releaseId || market === "Domestic" || territories.has(releaseId)) return;

    territories.set(releaseId, {
      market,
      releaseId,
      releaseDate: parseLongDate(cell("Release Date").text()),
      opening: parseMoney(getMoneyCellText(cell("Opening Weekend"))) || null,
      gross: parseMoney(getMoneyCellText(cell("Gross"))) || null,
    });
  });

  return [...territories.values()];
}

function findDomesticReleaseId($) {
  const href = $('a[href*="/release/rl"]')
    .filter((_, el) => $(el).text().trim() === "Domestic")
    .first()
    .attr("href");

  const match = href?.match(/\/release\/(rl\d+)/);
  return match ? match[1] : null;
}

async function fetchBomPage(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  if (!res.ok) {
    const error = new Error(`Box Office Mojo returned ${res.status} for ${url}`);
    error.status = res.status;
    throw error;
  }

  return cheerio.load(await res.text());
}

async function scrapeBoxOffice(imdbID) {
  if (!imdbID) {
    throw new Error("IMDb ID is required");
  }

  const url = `${BOM_ORIGIN}/title/${imdbID}/`;
  const $ = await fetchBomPage(url);

  // Totals span every release, so they always come from the title page.
  const domesticGross = getHeroTotal($, "Domestic");
  const internationalGross = getHeroTotal($, "International");
  const worldwideGross = getHeroTotal($, "Worldwide");

  // Re-release title pages only show aggregates; the opening and per-territory
  // releases of the original run live on the Original Release group page.
  const releaseHref = findOriginalReleaseHref($);
  const $release = releaseHref
    ? await fetchBomPage(new URL(releaseHref, BOM_ORIGIN).toString())
    : $;

  const domesticOpening =
    getBannerMoney($release, "Opening Weekend (domestic)") ||
    getBannerMoney($, "Opening Weekend (domestic)");
  const bomReleaseId = findDomesticReleaseId($release);
  const territories = parseTerritories($release);

  const internationalOpeningTotal = territories.reduce(
    (sum, territory) => sum + (territory.opening || 0),
    0
  );
  const internationalOpening =
    internationalOpeningTotal > 0
      ? `$${internationalOpeningTotal.toLocaleString()}`
      : null;

  return {
    domesticGross,
    internationalGross,
    worldwideGross,
    domesticOpening,
    internationalOpening,
    bomReleaseId,
    territories,
  };
}

const MONTHS = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

const PERIOD_COLUMN_TITLES = {
  weekly: { gross: "Weekly Gross", number: "Week" },
  weekend: { gross: "Weekend Gross", number: "Weekend" },
};

function parseInteger(value) {
  if (!value) return null;
  const n = Number(value.replace(/[,+]/g, ""));
  return Number.isInteger(n) ? n : null;
}

function toIsoDate(year, month, day) {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/** Parses "Fri Jul 17, 2026", "Jul 17, 2026" or "2026 Jul 17" (BOM varies by locale); null for blanks. */
function parseLongDate(label) {
  const text = label
    ?.replace(/\s+/g, " ")
    .trim()
    .replace(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /, "");
  if (!text) return null;

  const monthFirst = text.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/);
  const yearFirst = text.match(/^(\d{4}) ([A-Z][a-z]{2}) (\d{1,2})$/);
  const [monthName, day, year] = monthFirst
    ? [monthFirst[1], monthFirst[2], monthFirst[3]]
    : yearFirst
      ? [yearFirst[2], yearFirst[3], yearFirst[1]]
      : [];

  if (MONTHS[monthName] == null) return null;
  return toIsoDate(Number(year), MONTHS[monthName], Number(day));
}

/**
 * Parses BOM date labels like "Jul 17-23", "Jul 31-Aug 6", or
 * "Dec 26-Jan 1, 1998". The start year comes from the row link
 * (/weekly/2026W29/) since labels usually omit it.
 */
function parsePeriodDates(label, year) {
  const match = label.match(
    /^([A-Z][a-z]{2}) (\d{1,2})-(?:([A-Z][a-z]{2}) )?(\d{1,2})(?:, (\d{4}))?$/
  );
  if (!match) return null;

  const [, startMonthName, startDay, endMonthName, endDay, endYearText] = match;
  const startMonth = MONTHS[startMonthName];
  const endMonth = endMonthName ? MONTHS[endMonthName] : startMonth;
  if (startMonth == null || endMonth == null) return null;

  const endYear = endYearText
    ? Number(endYearText)
    : endMonth < startMonth ? year + 1 : year;
  return {
    startDate: toIsoDate(year, startMonth, Number(startDay)),
    endDate: toIsoDate(endYear, endMonth, Number(endDay)),
  };
}

/**
 * Scrapes a BOM release's weekly or weekend table. Territory (non-domestic)
 * releases only have a weekend table; their rows carry the market's area code.
 * @param {string} releaseId - The BOM release ID (e.g. "rl170295297").
 * @param {"weekly"|"weekend"} periodType
 * @returns {Promise<Object[]>} - One entry per period, holiday rows excluded.
 */
async function scrapeReleasePeriods(releaseId, periodType) {
  const titles = PERIOD_COLUMN_TITLES[periodType];
  if (!releaseId || !titles) {
    throw new Error("Release ID and a valid period type are required");
  }

  const $ = await fetchBomPage(`${BOM_ORIGIN}/release/${releaseId}/${periodType}/`);
  const table = $("table.mojo-body-table").first();
  if (!table.length) return [];

  const rows = table.find("tr");
  const columnIndex = {};
  rows.first().find("th").each((i, th) => {
    const title = $(th).find("[title]").first().attr("title");
    if (title) columnIndex[title] = i;
  });

  const required = ["Date", titles.gross, "Gross To Date"];
  if (required.some((t) => columnIndex[t] == null)) {
    // Early in a run BOM may serve an empty table or the daily table on
    // /weekly/. Treat those as "no periods yet" rather than a hard failure.
    const bodyRows = rows.slice(1).filter((_, row) => $(row).find("td").length > 0);
    const notReadyYet =
      Object.keys(columnIndex).length === 0 ||
      columnIndex["Daily Gross"] != null ||
      bodyRows.length === 0;
    if (notReadyYet) return [];
    throw new Error(`Unexpected BOM ${periodType} table layout for ${releaseId}`);
  }

  const periods = [];

  rows.slice(1).each((_, row) => {
    const cells = $(row).find("td");
    if (cells.length === 0) return;

    const cellText = (title) =>
      columnIndex[title] == null ? "" : cells.eq(columnIndex[title]).text().trim();

    const dateLink = cells.eq(columnIndex.Date).find("a").first();
    const href = dateLink.attr("href") || "";
    if (href.includes("/occasion/")) return;

    const yearMatch = href.match(/\/(\d{4})W\d+\//);
    if (!yearMatch) return;

    const dates = parsePeriodDates(dateLink.text().trim(), Number(yearMatch[1]));
    if (!dates) return;

    const gross = parseMoney(cellText(titles.gross));
    const grossToDate = parseMoney(cellText("Gross To Date"));

    periods.push({
      area: href.match(/[?&]area=([A-Z0-9]+)/)?.[1] ?? null,
      periodNumber: parseInteger(cellText(titles.number)),
      startDate: dates.startDate,
      endDate: dates.endDate,
      gross: gross || null,
      grossToDate: grossToDate || null,
      rank: parseInteger(cellText("Rank")),
      theaters: parseInteger(cellText("Number of Theaters")),
      isEstimate: cellText("Estimated") === "true",
    });
  });

  return periods;
}

async function scrapeRottenTomatoesScore(title, releaseYear) {

    const slug = generateRTSlug(title);

    const baseUrl = `https://www.rottentomatoes.com/m/${slug}`;
    console.log("Trying slug:", slug);

    let html = await fetchPage(baseUrl);
    if (!html) {
        console.log("Slug failed, searching...");
        return await fallbackSearch(title, releaseYear);
    }

    const year = await extractReleaseYear(html);
    console.log("year:", year)

    if (year !== releaseYear) {
        console.log("Year mismatch:", year, releaseYear);
        return await fallbackSearch(title, releaseYear);
    }

    const score = await extractScore(html);

    console.log("RT Score:", score);

    return score;
}

// ROTTEN TOMATOES HELPER FUNCTIONS

function generateRTSlug(title) {

  return title

    // Normalize accents
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")

    // Lowercase
    .toLowerCase()

    // Special replacements
    .replace(/&/g, "and")
    .replace(/'/g, "")

    // Convert separators to spaces
    .replace(/[:\-–—]/g, " ")

    // Remove punctuation
    .replace(/[^a-z0-9 ]/g, "")

    // Collapse spaces
    .trim()
    .replace(/\s+/g, "_")

    // Collapse multiple underscores
    .replace(/_+/g, "_")

    // Remove edges
    .replace(/^_+|_+$/g, "");
}


async function fetchPage(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"
    }
  });

  if (!res.ok) {
    return null;
  }

  return await res.text();
}

async function extractReleaseYear(html) {

  const $ = cheerio.load(html);

  let releaseYear = null;

  $(".category-wrap").each((i, el) => {

    const key =
      $(el).find("dt.key").text().trim();

    if (key === "Release Date (Theaters)") {

      const text =
        $(el)
          .find("rt-text[data-qa='item-value']")
          .text();

      const match =
        text.match(/\b(19|20)\d{2}\b/);

      if (match) {
        releaseYear = Number(match[0]);
      }
    }

  });

  return releaseYear;
}

async function extractScore(html) {

  const $ = cheerio.load(html);

  const score =
    $("rt-text[slot='critics-score']")
      .first()
      .text()
      .trim();

  if (!score) return null;

  return score.includes("%")
    ? score
    : score + "%";
}


async function fallbackSearch(
  title,
  releaseYear
) {

  const searchUrl =
    `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`;

  const html =
    await fetchPage(searchUrl);

  if (!html) return null;

  const $ = cheerio.load(html);

  let result = null;

  $("search-page-media-row").each((i, el) => {

    const year =
      Number(
        $(el).attr("release-year")
      );

      console.log(year)
      console.log($(el).attr("cast"))

    if (year === releaseYear) {

      const score =
        $(el)
          .attr("tomatometer-score");

      if (score) {
        result = score + "%";
      }

    }

  });

  console.log("Fallback score:", result);

  return result;
}

module.exports = {
    scrapeBoxOffice,
    scrapeReleasePeriods,
    scrapeRottenTomatoesScore
};
