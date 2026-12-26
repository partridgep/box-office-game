import { MovieData } from "../../types";
import { actualRtScore, getMovieActuals } from "../../utils/guessComparison";
import { formatDollars } from "../../utils/formatMoney";
import LetterboardHeading, { backlightDelay } from "../Letterboard/LetterboardHeading";
import RtVerdict from "../RtVerdict/RtVerdict";

type Figure = { field: string; value: number | null };

function figureGroups(movie: MovieData): { title: string; figures: Figure[] }[] {
  const a = getMovieActuals(movie);
  const group = (title: string, worldwide: number | null, domestic: number | null, international: number | null) => {
    const figures: Figure[] = [
      // A worldwide figure missing either side would understate the gross, so drop it rather than dash it.
      ...(worldwide != null ? [{ field: "Worldwide", value: worldwide }] : []),
      { field: "Domestic", value: domestic },
      { field: "International", value: international },
    ];
    return { title, figures };
  };

  return [
    group("Opening Weekend", a.worldwideOpening, a.domesticOpening, a.internationalOpening),
    group("Total Gross", a.worldwideFinal, a.finalDomestic, a.finalInternational),
  ].filter((g) => g.figures.some((f) => f.value != null));
}

function FigureCard({ field, value, featured }: Figure & { featured: boolean }) {
  const reported = value != null;
  return (
    <div
      className={`backlit flex flex-col rounded-xl border bg-cinema-900/50 text-left ${
        reported ? "border-theater-gold/40" : "border-stone-700/45"
      } ${featured ? "justify-between p-5 sm:p-6 sm:col-span-2 lg:row-span-2" : "p-4"}`}
    >
      <h4 className={`font-semibold uppercase tracking-wider text-stone-300 ${featured ? "text-sm" : "text-xs"}`}>
        {field}
      </h4>
      <p
        className={`mt-3 font-marquee tabular-nums leading-none ${
          reported ? "text-theater-gold" : "text-stone-500"
        } ${featured ? "text-6xl sm:text-7xl" : "text-3xl"}`}
      >
        {reported ? (
          formatDollars(value)
        ) : (
          <>
            <span aria-hidden="true">{"\u2014"}</span>
            <span className="sr-only">Not yet reported</span>
          </>
        )}
      </p>
    </div>
  );
}

/** Box office actuals for a viewer with no guess on the movie. */
export default function ActualsLedger({ movie, className = "" }: { movie: MovieData; className?: string }) {
  const groups = figureGroups(movie);
  if (groups.length === 0) return null;

  return (
    <section className={className}>
      <h2 className="text-2xl font-semibold text-stone-200 uppercase tracking-wider mb-4">Box Office</h2>
      <div className="space-y-10">
        {groups.map(({ title, figures }) => (
          <div key={title} className="backlit-scope" style={backlightDelay(title)}>
            <LetterboardHeading className="mb-4">{title}</LetterboardHeading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {figures.map((f) => (
                <FigureCard key={f.field} {...f} featured={f.field === "Worldwide"} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Headline beside the title block: the biggest reported gross plus the Tomatometer. */
export function ReleasedHeadline({ movie, className = "" }: { movie: MovieData; className?: string }) {
  const a = getMovieActuals(movie);
  const rt = actualRtScore(movie);
  const lead =
    a.worldwideFinal != null
      ? { label: "Worldwide Gross", value: a.worldwideFinal }
      : a.finalDomestic != null
        ? { label: "Domestic Gross", value: a.finalDomestic }
        : a.worldwideOpening != null
          ? { label: "Worldwide Opening", value: a.worldwideOpening }
          : a.domesticOpening != null
            ? { label: "Domestic Opening", value: a.domesticOpening }
            : null;

  if (!lead && rt == null) return null;

  return (
    <div className={`p-5 rounded-xl bg-cinema-900/80 border border-theater-gold/30 text-left ${className}`}>
      {lead && (
        <>
          <h2 className="text-sm font-semibold text-theater-gold uppercase tracking-wider mb-3">{lead.label}</h2>
          <p className="font-marquee text-5xl md:text-6xl leading-none tabular-nums text-stone-100">
            {formatDollars(lead.value)}
          </p>
        </>
      )}
      {rt != null && (
        <div className={lead ? "mt-5 pt-4 border-t border-stone-700/60" : ""}>
          <h3 className="sr-only">Rotten Tomatoes</h3>
          <RtVerdict score={rt} size={lead ? "md" : "lg"} />
        </div>
      )}
    </div>
  );
}
