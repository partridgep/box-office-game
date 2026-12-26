import { useEffect, useState } from "react";

import {
  JobRun,
  MovieRefreshPhase,
  MovieRefreshProgress,
  MovieRefreshSummary,
} from "../../types";

const PHASES: { id: MovieRefreshPhase; label: string }[] = [
  { id: "metadata", label: "Metadata" },
  { id: "domestic", label: "Domestic" },
  { id: "foreign", label: "Foreign" },
  { id: "run_phase", label: "Run phases" },
];

const STALE_AFTER_MS = 30_000;
const MAX_TICKS = 40;

type PhaseState = "done" | "active" | "queued";

function useNow(enabled: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [enabled]);
  return now;
}

function formatElapsed(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return min > 0 ? `${min}m ${String(rem).padStart(2, "0")}s` : `${rem}s`;
}

/** Share of the current phase completed, 0–1; null when indeterminate. */
function phaseFraction(current: MovieRefreshProgress): number | null {
  if (current.phase === "run_phase") return null;
  if (current.total <= 0) return 1;
  let done = current.index;
  if (current.territory && current.territory.total > 0) {
    done += current.territory.index / current.territory.total;
  }
  return Math.min(1, done / current.total);
}

function failureCount(s: MovieRefreshSummary) {
  return (
    (s.moviesFailed ?? 0) +
    (s.boxOfficeFailed ?? 0) +
    (s.territoryMarketsFailed ?? 0)
  );
}

function donePhaseDetail(phase: MovieRefreshPhase, s: MovieRefreshSummary) {
  switch (phase) {
    case "metadata":
      return `${s.moviesUpdated ?? 0}/${s.moviesTotal ?? 0}`;
    case "domestic":
      return `${s.boxOfficeRefreshed ?? 0} scraped`;
    case "foreign":
      return `${s.territoryMarketsScraped ?? 0} markets`;
    default:
      return "Done";
  }
}

function activePhaseDetail(current: MovieRefreshProgress) {
  if (current.phase === "run_phase") return "Working";
  if (current.total <= 0) return "Nothing due";
  if (current.phase === "metadata") {
    const end = Math.min(
      current.index + (current.titles?.length ?? 1),
      current.total,
    );
    return `${current.index + 1}–${end} of ${current.total}`;
  }
  return `${current.index + 1} of ${current.total}`;
}

function PhaseGlyph({ state, step }: { state: PhaseState; step: number }) {
  if (state === "done") {
    return (
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 text-theater-gold"
        aria-hidden
      >
        <path
          d="M3.5 8.5l3 3 6-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (state === "active") {
    return (
      <span className="relative flex h-3.5 w-3.5 items-center justify-center" aria-hidden>
        <span className="absolute h-2.5 w-2.5 rounded-full bg-theater-gold/50 motion-safe:animate-ping" />
        <span className="relative h-2 w-2 rounded-full bg-theater-gold" />
      </span>
    );
  }
  return (
    <span
      className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-stone-600 text-[9px] leading-none text-stone-500"
      aria-hidden
    >
      {step}
    </span>
  );
}

function PhaseRail({
  current,
  summary,
}: {
  current: MovieRefreshProgress | undefined;
  summary: MovieRefreshSummary;
}) {
  const activeIdx = current
    ? PHASES.findIndex((p) => p.id === current.phase)
    : -1;

  return (
    <ol className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
      {PHASES.map((phase, idx) => {
        const state: PhaseState =
          idx < activeIdx ? "done" : idx === activeIdx ? "active" : "queued";
        const fraction =
          state === "done"
            ? 1
            : state === "active" && current
              ? phaseFraction(current)
              : 0;
        const detail =
          state === "done"
            ? donePhaseDetail(phase.id, summary)
            : state === "active" && current
              ? activePhaseDetail(current)
              : "Queued";
        const stateText =
          state === "done"
            ? "complete"
            : state === "active"
              ? "in progress"
              : "queued";

        return (
          <li
            key={phase.id}
            aria-current={state === "active" ? "step" : undefined}
            className="min-w-0 space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <PhaseGlyph state={state} step={idx + 1} />
              <span
                className={`text-xs font-medium ${
                  state === "queued" ? "text-stone-500" : "text-stone-200"
                }`}
              >
                {phase.label}
                <span className="sr-only"> ({stateText})</span>
              </span>
            </div>
            <p
              className={`text-[11px] tabular-nums ${
                state === "active" ? "text-theater-gold" : "text-stone-500"
              }`}
            >
              {detail}
            </p>
            <div
              className="relative h-1 overflow-hidden rounded-full bg-cinema-800"
              {...(state === "active"
                ? {
                    role: "progressbar",
                    "aria-label": `${phase.label} progress`,
                    ...(fraction != null
                      ? {
                          "aria-valuemin": 0,
                          "aria-valuemax": 100,
                          "aria-valuenow": Math.round(fraction * 100),
                        }
                      : {}),
                  }
                : { "aria-hidden": true })}
            >
              {fraction == null ? (
                <span className="absolute inset-0 rounded-full bg-theater-gold/60 motion-safe:animate-pulse" />
              ) : (
                <span
                  className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${
                    state === "done" ? "bg-theater-gold/45" : "bg-theater-gold"
                  }`}
                  style={{ width: `${fraction * 100}%` }}
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TerritoryTicks({ index, total }: { index: number; total: number }) {
  if (total > MAX_TICKS) {
    return (
      <div
        className="relative h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-cinema-800"
        aria-hidden
      >
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-theater-gold transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: `${(index / total) * 100}%` }}
        />
      </div>
    );
  }
  return (
    <div className="flex max-w-md gap-0.5" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 min-w-0 max-w-3 flex-1 rounded-[1px] ${
            i < index
              ? "bg-theater-gold/70"
              : i === index
                ? "bg-theater-gold motion-safe:animate-pulse"
                : "bg-cinema-800"
          }`}
        />
      ))}
    </div>
  );
}

function NowProcessing({ current }: { current: MovieRefreshProgress | undefined }) {
  if (!current) {
    return <p className="text-sm text-stone-400">Starting…</p>;
  }

  if (current.phase === "metadata") {
    return (
      <ul className="flex flex-wrap gap-1.5" aria-label="Movies in this batch">
        {(current.titles ?? []).map((title, i) => (
          <li
            key={`${i}-${title}`}
            className="max-w-[16rem] truncate rounded-md border border-cinema-700 bg-cinema-950/70 px-2 py-1 text-xs text-stone-200"
            title={title}
          >
            {title}
          </li>
        ))}
      </ul>
    );
  }

  if (current.phase === "run_phase") {
    return (
      <p className="text-base font-semibold text-stone-100">
        Recomputing theatrical run phases
      </p>
    );
  }

  if (!current.title) {
    return (
      <p className="text-sm text-stone-400">
        {current.total === 0 ? "Nothing due in this phase" : "Preparing…"}
      </p>
    );
  }

  const territory = current.territory;
  const territoryName = territory?.market || territory?.region || "Territory";

  return (
    <div className="min-w-0 space-y-1.5">
      <p className="truncate text-lg font-semibold leading-tight text-stone-50">
        {current.title}
      </p>
      {current.phase === "domestic" ? (
        <p className="text-xs text-stone-400">Weekly + weekend history</p>
      ) : territory ? (
        <div className="space-y-1.5">
          <p className="text-xs text-stone-400">
            <span className="text-stone-200">{territoryName}</span>
            {territory.region && territory.market ? (
              <span className="text-stone-500"> ({territory.region})</span>
            ) : null}
            <span className="tabular-nums">
              {" "}
              · territory {territory.index + 1} of {territory.total}
            </span>
          </p>
          <TerritoryTicks index={territory.index} total={territory.total} />
        </div>
      ) : (
        <p className="text-xs text-stone-400">Checking territories…</p>
      )}
    </div>
  );
}

type RefreshProgressProps = {
  run: JobRun;
  summaryLine: string;
  statusClassName: string;
  onShowDetails: () => void;
  onDismiss: () => void;
};

export default function RefreshProgress({
  run,
  summaryLine,
  statusClassName,
  onShowDetails,
  onDismiss,
}: RefreshProgressProps) {
  const running = run.status === "running";
  const now = useNow(running);
  const summary = run.summary ?? {};
  const current = summary.current;
  const errors = summary.errors ?? [];
  const latestError = errors[errors.length - 1];
  const failures = failureCount(summary);

  const startedMs = Date.parse(run.startedAt);
  const lastUpdateMs = Date.parse(current?.at ?? run.startedAt);
  const sinceUpdate = Math.max(0, now - lastUpdateMs);
  const stale = running && sinceUpdate > STALE_AFTER_MS;

  const activeIdx = current
    ? PHASES.findIndex((p) => p.id === current.phase)
    : -1;
  const activeFraction = current ? (phaseFraction(current) ?? 0.5) : 0;
  const overall = running
    ? Math.max(0, (activeIdx + activeFraction) / PHASES.length)
    : 1;

  const phaseLabel = PHASES[activeIdx]?.label;
  const announcement = running
    ? phaseLabel
      ? `Refresh: ${phaseLabel} phase`
      : "Refresh started"
    : `Refresh finished: ${run.status}`;

  return (
    <section
      aria-labelledby="refresh-progress-heading"
      className="relative overflow-hidden rounded-2xl border border-theater-gold/20 bg-linear-to-b from-cinema-900/90 to-cinema-950/70 shadow-[0_1px_0_0_rgba(230,197,103,0.06)_inset] transition-[opacity,translate] duration-300 starting:-translate-y-1 starting:opacity-0 motion-reduce:transition-none"
    >
      <div
        className="absolute inset-x-0 top-0 h-px bg-cinema-800"
        aria-hidden
      >
        <span
          className="block h-full bg-theater-gold transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${overall * 100}%` }}
        />
      </div>

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-2.5">
            <h2
              id="refresh-progress-heading"
              className="text-sm font-semibold uppercase tracking-wider text-stone-300"
            >
              Data refresh
            </h2>
            {running ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-theater-gold/35 bg-theater-gold/10 px-2 py-0.5 text-[11px] font-medium text-theater-gold">
                <span className="relative flex h-1.5 w-1.5" aria-hidden>
                  <span className="absolute inset-0 rounded-full bg-theater-gold motion-safe:animate-ping" />
                  <span className="relative h-1.5 w-1.5 rounded-full bg-theater-gold" />
                </span>
                Running
              </span>
            ) : (
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${statusClassName}`}
              >
                {run.status}
              </span>
            )}
            <span className="text-[11px] text-stone-500">
              <span className="capitalize">{run.trigger || "unknown"}</span>
              {" · "}
              {summary.scope === "current" ? "Current releases" : "Full"}
              {summary.scope === "current" &&
              summary.moviesTotal != null &&
              summary.moviesInDatabase != null ? (
                <span className="tabular-nums">
                  {" "}
                  ({summary.moviesTotal} of {summary.moviesInDatabase} movies)
                </span>
              ) : null}
            </span>
          </div>

          <p className="text-[11px] tabular-nums text-stone-500">
            {running ? (
              <>
                {formatElapsed(now - startedMs)} elapsed
                {" · "}
                <span className={stale ? "text-amber-300" : undefined}>
                  {stale
                    ? `No progress for ${formatElapsed(sinceUpdate)}`
                    : `Updated ${formatElapsed(sinceUpdate)} ago`}
                </span>
              </>
            ) : run.finishedAt ? (
              `Took ${formatElapsed(Date.parse(run.finishedAt) - startedMs)}`
            ) : null}
          </p>
        </div>

        {running ? (
          <>
            <PhaseRail current={current} summary={summary} />

            <div className="rounded-xl border border-cinema-800/80 bg-cinema-950/50 px-3.5 py-3">
              <NowProcessing current={current} />
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-stone-500">Metadata</dt>
                <dd className="tabular-nums text-stone-200">
                  {summary.moviesUpdated ?? 0}
                  <span className="text-stone-500">
                    {" "}
                    / {summary.moviesTotal ?? "—"}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Domestic</dt>
                <dd className="tabular-nums text-stone-200">
                  {summary.boxOfficeRefreshed ?? 0} scraped
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Foreign markets</dt>
                <dd className="tabular-nums text-stone-200">
                  {summary.territoryMarketsScraped ?? 0}
                  <span className="text-stone-500">
                    {" "}
                    / {summary.territoryMarketsDue ?? 0}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Failures</dt>
                <dd
                  className={`tabular-nums ${
                    failures > 0 ? "text-rose-300" : "text-stone-200"
                  }`}
                >
                  {failures}
                </dd>
              </div>
            </dl>

            {latestError ? (
              <p
                className="truncate text-[11px] text-stone-400"
                title={latestError.message}
              >
                <span className="text-rose-300/90">Latest error</span>
                {" · "}
                {latestError.title ? `${latestError.title}: ` : ""}
                {latestError.message}
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-300">{summaryLine}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onShowDetails}
                className="rounded-lg border border-cinema-700 px-3 py-1.5 text-xs text-stone-200 hover:border-cinema-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theater-gold"
              >
                {errors.length ? `Errors (${errors.length})` : "Details"}
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-lg px-3 py-1.5 text-xs text-stone-400 hover:text-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theater-gold"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
