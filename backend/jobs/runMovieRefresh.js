const { getMovieById, updateMovieDetails } = require("../services/movieService");
const {
  refreshBoxOfficePeriods,
  getLatestPeriod,
  isInRelease,
  waitBetweenBomRequests,
} = require("../services/boxOfficeHistoryService");
const {
  recordTitleSnapshot,
  refreshTerritoryPeriods,
} = require("../services/internationalBoxOfficeService");
const { getTrackedMovieIds } = require("../services/historyTrackingPolicy");
const { refreshAllMovieRunPhases } = require("../services/runPhaseService");
const {
  normalizeScope,
  selectMoviesForScope,
} = require("../services/refreshScopePolicy");
const {
  emptyMovieRefreshSummary,
  pushError,
  startJobRun,
  updateJobRunSummary,
  finishJobRun,
  resolveMovieRefreshStatus,
} = require("../services/jobRunService");
const db = require('../models');
const { Movie } = db;

const BATCH_SIZE = 5;
const PROGRESS_FLUSH_MS = 750;

/**
 * Sets `summary.current` and persists the summary at most every
 * PROGRESS_FLUSH_MS so the admin page can poll live progress.
 */
function createProgressReporter(jobRunId, summary) {
  let lastFlush = 0;

  return async function report(current, { force = false } = {}) {
    summary.current = { ...current, at: new Date().toISOString() };
    if (!jobRunId) return;

    const now = Date.now();
    if (!force && now - lastFlush < PROGRESS_FLUSH_MS) return;
    lastFlush = now;

    try {
      await updateJobRunSummary(jobRunId, summary);
    } catch (err) {
      console.error('Failed to write job progress:', err.message);
    }
  };
}

async function refreshMovieMetadata(movies, trackedIds, summary, report) {
  for (let i = 0; i < movies.length; i += BATCH_SIZE) {
    const batch = movies.slice(i, i + BATCH_SIZE);

    console.log(`Processing batch ${i / BATCH_SIZE + 1}`);
    await report(
      {
        phase: 'metadata',
        index: i,
        total: movies.length,
        titles: batch.map((movie) => movie.title),
      },
      { force: true }
    );

    await Promise.all(
      batch.map(async (movie) => {
        try {
          const updatedMovieData = await getMovieById(movie.tmdbID);

          if (updatedMovieData) {
            await updateMovieDetails(movie.tmdbID, updatedMovieData);

            if (trackedIds.has(movie.id)) {
              await recordTitleSnapshot(movie, updatedMovieData);
            }

            summary.moviesUpdated += 1;
            console.log(`Updated: ${movie.title}`);
          } else {
            summary.moviesSkipped += 1;
          }
        } catch (err) {
          summary.moviesFailed += 1;
          pushError(summary, {
            stage: 'movie_update',
            movieId: movie.id,
            title: movie.title,
            message: err.message || String(err),
          });
          console.error(`Failed to update movie ${movie.title}:`, err);
        }
      })
    );
  }
}

async function refreshInReleaseBoxOffice(scopedMovies, summary, report) {
  const movies = scopedMovies.filter((movie) => movie.bomReleaseId != null);

  const due = [];
  for (const movie of movies) {
    try {
      const latestPeriod = await getLatestPeriod(movie.id);
      if (isInRelease(movie, latestPeriod)) due.push(movie);
      else summary.boxOfficeSkipped += 1;
    } catch (err) {
      summary.boxOfficeFailed += 1;
      pushError(summary, {
        stage: 'box_office',
        movieId: movie.id,
        title: movie.title,
        message: err.message || String(err),
      });
    }
  }

  await report({ phase: 'domestic', index: 0, total: due.length }, { force: true });

  for (const [index, movie] of due.entries()) {
    await report({ phase: 'domestic', index, total: due.length, title: movie.title });

    try {
      const saved = await refreshBoxOfficePeriods(movie);
      summary.boxOfficeRefreshed += 1;
      console.log(`Box office periods: ${movie.title} (${saved} rows)`);
    } catch (err) {
      summary.boxOfficeFailed += 1;
      pushError(summary, {
        stage: 'box_office',
        movieId: movie.id,
        title: movie.title,
        message: err.message || String(err),
      });
      console.error(`Failed to refresh box office periods for ${movie.title}:`, err);
    }

    await waitBetweenBomRequests();
  }
}

async function refreshTrackedTerritories(scopedMovies, trackedIds, summary, report) {
  const movies = scopedMovies.filter((movie) => trackedIds.has(movie.id));

  await report({ phase: 'foreign', index: 0, total: movies.length }, { force: true });

  for (const [index, movie] of movies.entries()) {
    const movieProgress = {
      phase: 'foreign',
      index,
      total: movies.length,
      title: movie.title,
    };
    await report(movieProgress);

    try {
      const result = await refreshTerritoryPeriods(movie, {
        onTerritory: (territory) => report({ ...movieProgress, territory }),
      });

      if (!result.due) {
        summary.territoriesSkipped += 1;
        continue;
      }

      summary.territoryMarketsDue += result.due || 0;
      summary.territoryMarketsScraped += result.scraped || 0;
      summary.territoryMarketsFailed += result.failed || 0;
      summary.territoryMarketsUnavailable += result.unavailable || 0;

      if (result.scraped > 0) {
        summary.territoriesRefreshed += 1;
      }

      if (result.failed > 0) {
        summary.territoriesFailed += 1;
        pushError(summary, {
          stage: 'territories',
          movieId: movie.id,
          title: movie.title,
          message:
            `${result.failed}/${result.due} territory scrapes failed` +
            ` (${result.scraped} scraped, ${result.rows} rows saved)`,
        });
      } else if (result.scraped + result.unavailable === 0) {
        // Due markets but nothing scraped and nothing marked failed.
        summary.territoriesFailed += 1;
        pushError(summary, {
          stage: 'territories',
          movieId: movie.id,
          title: movie.title,
          message: `0/${result.due} territory scrapes completed`,
        });
      }

      console.log(`Territory periods: ${movie.title}`, result);
    } catch (err) {
      summary.territoriesFailed += 1;
      pushError(summary, {
        stage: 'territories',
        movieId: movie.id,
        title: movie.title,
        message: err.message || String(err),
      });
      console.error(`Failed to refresh territory periods for ${movie.title}:`, err);
    }
  }
}

async function executeMovieRefresh(jobRun, scope) {
  console.log(`Running movie refresh (${scope})...`);

  const summary = emptyMovieRefreshSummary();
  summary.scope = scope;
  const report = createProgressReporter(jobRun?.id, summary);

  try {
    const allMovies = await Movie.findAll();
    const movies = await selectMoviesForScope(allMovies, scope);
    const trackedIds = await getTrackedMovieIds();
    summary.moviesTotal = movies.length;
    summary.moviesInDatabase = allMovies.length;
    console.log(`Refresh scope ${scope}: ${movies.length}/${allMovies.length} movies`);

    await refreshMovieMetadata(movies, trackedIds, summary, report);
    await refreshInReleaseBoxOffice(movies, summary, report);
    await refreshTrackedTerritories(movies, trackedIds, summary, report);

    await report({ phase: 'run_phase', index: 0, total: 1 }, { force: true });
    try {
      await refreshAllMovieRunPhases();
      console.log('Theatrical run phases updated.');
    } catch (err) {
      pushError(summary, {
        stage: 'run_phase',
        message: err.message || String(err),
      });
      console.error('Failed to refresh run phases:', err);
    }

    const status = resolveMovieRefreshStatus(summary);
    console.log("Movie refresh completed.", status, summary);

    if (jobRun) {
      await finishJobRun(jobRun.id, { status, summary });
    }

    return {
      success: status !== 'failed',
      status,
      jobRunId: jobRun?.id || null,
      summary,
    };
  } catch (err) {
    console.error("Error during movie refresh:", err);
    pushError(summary, {
      stage: 'fatal',
      message: err.message || String(err),
    });

    if (jobRun) {
      try {
        await finishJobRun(jobRun.id, { status: 'failed', summary });
      } catch (finishErr) {
        console.error('Failed to close out job_run row:', finishErr);
      }
    }

    return {
      success: false,
      status: 'failed',
      jobRunId: jobRun?.id || null,
      summary,
      error: err.message || String(err),
    };
  }
}

let activeRun = null;

/**
 * Starts a refresh in the background. Returns immediately with the job run id;
 * `done` resolves with the final result. Only one refresh runs at a time.
 */
async function startMovieRefresh({ trigger = 'unknown', scope = 'full' } = {}) {
  if (activeRun) {
    return { started: false, jobRunId: activeRun.jobRunId, done: activeRun.done };
  }

  const resolvedScope = normalizeScope(scope);
  const run = { jobRunId: null, done: null };
  activeRun = run;

  let jobRun = null;
  try {
    jobRun = await startJobRun({
      job: 'movie_refresh',
      trigger,
      summary: { scope: resolvedScope },
    });
    run.jobRunId = jobRun.id;
  } catch (err) {
    console.error('Failed to create job_run row:', err);
  }

  run.done = executeMovieRefresh(jobRun, resolvedScope).finally(() => {
    activeRun = null;
  });

  return { started: true, jobRunId: run.jobRunId, done: run.done };
}

/** Runs a refresh to completion; skips if one is already in flight. */
async function runMovieRefresh(options = {}) {
  const { started, jobRunId, done } = await startMovieRefresh(options);
  if (!started) {
    console.log(`Movie refresh already running (${jobRunId}); skipping.`);
    return { success: false, status: 'skipped', jobRunId };
  }
  return done;
}

module.exports = runMovieRefresh;
module.exports.startMovieRefresh = startMovieRefresh;
