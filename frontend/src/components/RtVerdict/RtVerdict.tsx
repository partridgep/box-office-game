import { FreshTomatoIcon, RottenSplatIcon } from "../PredictionControls/RtScoreIcons";

const FRESH_THRESHOLD = 60;

const TONES = {
  ticket: { fresh: "text-[#c62828]", rotten: "text-[#2e7d32]", score: "text-ticket-ink" },
  dark: { fresh: "text-[#ef5350]", rotten: "text-[#66bb6a]", score: "text-stone-100" },
};

/** Actual Tomatometer: icon + score + Fresh/Rotten word, so the verdict never rides on color alone. */
export default function RtVerdict({
  score,
  variant = "dark",
  size = "md",
}: {
  score: number;
  variant?: "ticket" | "dark";
  size?: "md" | "lg";
}) {
  const fresh = score >= FRESH_THRESHOLD;
  const tone = TONES[variant];
  const Icon = fresh ? FreshTomatoIcon : RottenSplatIcon;
  const iconSize = size === "lg" ? "h-8 w-8" : "h-6 w-6";

  return (
    <div className="flex items-center gap-2.5">
      <Icon className={`shrink-0 ${iconSize}`} />
      <span
        className={`font-marquee font-bold tabular-nums leading-none ${tone.score} ${
          size === "lg" ? "text-4xl" : "text-2xl"
        }`}
      >
        {score}%
      </span>
      <span
        className={`text-[11px] font-semibold uppercase tracking-[0.12em] ${
          fresh ? tone.fresh : tone.rotten
        }`}
      >
        {fresh ? "Fresh" : "Rotten"}
      </span>
    </div>
  );
}
