import { useEffect, useRef } from "react";
import { Guess } from "../../types";
import { formatMillions } from "../../utils/formatMoney";
import LockCheck from "../LockCheck/LockCheck";

interface LockedPredictionSummaryProps {
  guess: Guess;
  friendGuess?: Guess;
  onShareClick: () => void;
  /** Settle-in after the admission receipt tear. */
  enter?: boolean;
  /** Fade-in after the logged-in check beat (no translate — the check is traveling). */
  lockEnter?: boolean;
  /** Hide the heading check while the CTA check is in flight. */
  hideCheck?: boolean;
}

function PredictionRows({ guess, label }: { guess: Guess; label?: string }) {
  const worldwideOpening =
    guess.domestic_opening && guess.international_opening
      ? Number(guess.domestic_opening) + Number(guess.international_opening)
      : null;
  const worldwideFinal =
    guess.final_domestic && guess.final_international
      ? Number(guess.final_domestic) + Number(guess.final_international)
      : null;

  return (
    <div className="space-y-2">
      {label && (
        <p className="text-xs font-semibold uppercase tracking-wider text-ticket-ink/70">
          {label}
        </p>
      )}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm font-[Outfit,sans-serif] text-left">
        {guess.domestic_opening != null && (
          <>
            <span className="text-ticket-ink/65">Domestic Opening</span>
            <span className="text-ticket-ink font-medium text-right">
              {formatMillions(guess.domestic_opening)}
            </span>
          </>
        )}
        {guess.international_opening != null && (
          <>
            <span className="text-ticket-ink/65">Intl Opening</span>
            <span className="text-ticket-ink font-medium text-right">
              {formatMillions(guess.international_opening)}
            </span>
          </>
        )}
        {worldwideOpening != null && (
          <>
            <span className="text-ticket-ink/65 font-semibold">WW Opening</span>
            <span className="text-ticket-ink font-semibold text-right">
              {formatMillions(worldwideOpening)}
            </span>
          </>
        )}
        {guess.final_domestic != null && (
          <>
            <span className="text-ticket-ink/65">Final Domestic</span>
            <span className="text-ticket-ink font-medium text-right">
              {formatMillions(guess.final_domestic)}
            </span>
          </>
        )}
        {guess.final_international != null && (
          <>
            <span className="text-ticket-ink/65">Final Intl</span>
            <span className="text-ticket-ink font-medium text-right">
              {formatMillions(guess.final_international)}
            </span>
          </>
        )}
        {worldwideFinal != null && (
          <>
            <span className="text-ticket-ink/65 font-semibold">WW Final</span>
            <span className="text-ticket-ink font-semibold text-right">
              {formatMillions(worldwideFinal)}
            </span>
          </>
        )}
        {guess.rotten_tomatoes_score != null && (
          <>
            <span className="text-ticket-ink/65">Rotten Tomatoes</span>
            <span className="text-ticket-ink font-medium text-right">
              {guess.rotten_tomatoes_score}%
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export default function LockedPredictionSummary({
  guess,
  friendGuess,
  onShareClick,
  enter = false,
  lockEnter = false,
  hideCheck = false,
}: LockedPredictionSummaryProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const showFriend =
    friendGuess && friendGuess.user_id !== guess.user_id;

  useEffect(() => {
    if (!enter && !lockEnter) return;
    const heading = headingRef.current;
    if (!heading) return;
    if (heading.getClientRects().length === 0) return;
    heading.focus({ preventScroll: true });
  }, [enter, lockEnter]);

  return (
    <div
      className={`space-y-6 text-ticket-ink ${
        enter ? "guest-step-enter" : lockEnter ? "lock-summary-enter" : ""
      }`}
    >
      <div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          data-locked-heading
          className="mb-1 grid grid-cols-[1fr_auto_1fr] items-center text-2xl font-bold uppercase tracking-wide outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ticket-ink"
        >
          <span
            data-locked-heading-check
            className={`inline-flex justify-self-end pr-2 text-ticket-ink ${
              hideCheck ? "opacity-0" : ""
            }`}
          >
            <LockCheck animate={enter && !hideCheck} size={22} />
          </span>
          <span>Prediction Locked In</span>
          <span aria-hidden />
        </h2>
        <p className="text-xs text-ticket-ink/65 font-[Outfit,sans-serif]">
          Come back after release to see how you did.
        </p>
      </div>

      <div className="p-4 border border-ticket-ink/30 bg-ticket-ink/6">
        <PredictionRows guess={guess} label="Your Predictions" />
      </div>

      {showFriend && (
        <div className="p-4 border border-ticket-ink/20 bg-ticket-ink/4">
          <PredictionRows
            guess={friendGuess}
            label={`${friendGuess.guess_user?.name ?? "Friend"}'s Predictions`}
          />
        </div>
      )}

      <div className="flex items-end justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onShareClick}
          className="flex-1 py-3 px-5 font-bold text-sm uppercase tracking-[0.15em] bg-ticket-ink text-ticket hover:opacity-90 transition-opacity"
        >
          Challenge a Friend
        </button>
      </div>
    </div>
  );
}
