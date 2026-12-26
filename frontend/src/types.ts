export type RunPhase = "not_opened" | "tracking" | "finished";

export type MovieData = {
  actors: string,
  awards: string | null,
  budget: string,
  country: string,
  director: string,
  domesticGross: string | null,
  domesticOpening: string | null,
  genre: string,
  imdbID: string,
  tmdbID: string,
  imdbRating: number | null,
  imdbVotes: number | null,
  internationalGross: string | null,
  internationalOpening: string | null,
  language: string,
  metacriticRating: string | null | undefined,
  metascore: string | null | undefined,
  plot: string,
  poster: string
  production: string | null,
  rated: string,
  released: Date,
  rottenTomatoesScore: string | null | undefined,
  runtime: string,
  title: string,
  acronym?: string | null,
  bomReleaseId?: string | null,
  worldwideGross: string | null,
  writer: string,
  year: number,
  id: string | null,
  /** Theatrical run grouping: not_opened | tracking | finished */
  runPhase?: RunPhase | null,
  runPhaseAt?: string | null,
  /** Newest domestic weekly period gross (dollars), from GET /api/guesses. */
  latestWeeklyGross?: number | null,
  /** Latest international week-over-week add (dollars), from GET /api/guesses. */
  latestIntlWeeklyGross?: number | null,
};

/** Compact movie payload attached to GET /api/guesses. */
export type GuessMovieSnippet = {
  id: string;
  title: string;
  tmdbID: string | number;
  poster: string | null;
  released: string | Date | null;
  domesticOpening: string | null;
  internationalOpening: string | null;
  domesticGross: string | null;
  internationalGross: string | null;
  worldwideGross: string | null;
  rottenTomatoesScore: string | null;
  runPhase: RunPhase | null;
  runPhaseAt: string | null;
  /** Newest domestic weekly period gross in dollars. */
  latestWeeklyGross?: number | null;
  /** Latest international week-over-week add in dollars. */
  latestIntlWeeklyGross?: number | null;
};

export type SavedMovie = {
  id: string,
  createdAt: string,
  updatedAt: string,
}
& MovieData

export interface GuessUser {
  id: number;
  name: string;
  short_id: string;
}

export type Guess = {
  id: string,
  /** Omitted on other players' guesses unless they're a friend of the viewer. */
  user_id?: string,
  movie_id: string,
  domestic_opening: number,
  international_opening: number,
  final_domestic: number,
  final_international: number,
  rotten_tomatoes_score: number | null,
  createdAt: string,
  updatedAt: string,
  guess_user?: GuessUser;
  /** Set on guesses from the movie-guesses endpoint: the viewer's own guess. */
  is_viewer?: boolean;
  /** Set on guesses from the movie-guesses endpoint: the viewer follows this guesser. */
  is_friend?: boolean;
  /** Attached by GET /api/guesses for the Guesses page. */
  movie?: GuessMovieSnippet | null;
  /** Aggregate grade + placement vs all guesses on this movie. */
  standing?: GuessStanding | null;
};

export type MovieActuals = {
  domesticOpening: number | null;
  internationalOpening: number | null;
  worldwideOpening: number | null;
  finalDomestic: number | null;
  finalInternational: number | null;
  worldwideFinal: number | null;
  rottenTomatoesScore: number | null;
};

export type GuessComparison = {
  field: string;
  guess: number;
  actual: number;
  delta: number;
  percentError: number;
};

/** Accuracy-grid row: scored when actual is in, otherwise guess-only / awaiting. */
export type GuessFieldDisplay = {
  field: string;
  guess: number;
  actual: number | null;
  delta: number | null;
  percentError: number | null;
};

export type GuessVsGuess = {
  field: string;
  guessA: number;
  guessB: number;
  actual: number;
  winner: "A" | "B" | "tie";
};

export type CategoryLeaderboard = {
  field: string;
  totalGuesses: number;
  userRank: number; 
  percentile: number;
  bestError: number;
  medianError: number;
};

export type OverallPerformance = {
  overallRank: number;
  totalGuesses: number;
  percentile: number;
};

/** Attached by GET /api/guesses when the movie has scorable actuals. */
export type GuessStanding = {
  overallScore: number;
  overallRank: number;
  totalGuesses: number;
  percentile: number;
  tier: "nailed" | "close" | "off";
  scoreMode: "box_office" | "rt";
};

export type Category = {
  id: string;
  slug: string;
  lobby_label: string | null;
  comp_label: string | null;
  sort_order: number;
  is_active: boolean;
  display_in_lobby: boolean;
  createdAt?: string;
  updatedAt?: string;
  membershipCount?: number;
  movies?: LobbyMovie[];
};

export type AdminDayCount = {
  day: string;
  count: number;
};

export type AdminTopMovie = {
  movieId: string;
  guessCount: number;
  title: string;
  tmdbID: number | string | null;
  year: number | null;
  poster: string | null;
};

export type AdminEngagementStats = {
  generatedAt: string;
  guesses: {
    total: number;
    today: number;
    last7d: number;
    last30d: number;
    byDay: AdminDayCount[];
  };
  users: {
    total: number;
    today: number;
    last7d: number;
    last30d: number;
  };
  movies: {
    total: number;
    topByGuesses: AdminTopMovie[];
  };
};

export type JobRunError = {
  stage: string;
  movieId?: string | null;
  title?: string | null;
  message: string;
  at?: string;
};

export type RefreshScope = "full" | "current";

export type MovieRefreshSummary = {
  scope?: RefreshScope;
  moviesTotal?: number;
  /** All movies in the database; `moviesTotal` is the scoped subset. */
  moviesInDatabase?: number;
  moviesUpdated?: number;
  moviesSkipped?: number;
  moviesFailed?: number;
  boxOfficeRefreshed?: number;
  boxOfficeSkipped?: number;
  boxOfficeFailed?: number;
  territoriesRefreshed?: number;
  territoriesSkipped?: number;
  territoriesFailed?: number;
  territoryMarketsDue?: number;
  territoryMarketsScraped?: number;
  territoryMarketsFailed?: number;
  territoryMarketsUnavailable?: number;
  errors?: JobRunError[];
  errorsTruncated?: boolean;
  /** Present only while the run is in flight. */
  current?: MovieRefreshProgress;
};

export type MovieRefreshPhase = "metadata" | "domestic" | "foreign" | "run_phase";

export type MovieRefreshProgress = {
  phase: MovieRefreshPhase;
  /** Zero-based position of the current item within the phase. */
  index: number;
  total: number;
  title?: string;
  /** Metadata phase: titles in the current concurrent batch. */
  titles?: string[];
  territory?: {
    market: string | null;
    region: string | null;
    index: number;
    total: number;
  };
  at: string;
};

export type JobRun = {
  id: string;
  job: string;
  trigger: string | null;
  status: "running" | "success" | "partial" | "failed" | string;
  startedAt: string;
  finishedAt: string | null;
  summary: MovieRefreshSummary | null;
  createdAt?: string;
  updatedAt?: string;
};

export type LobbyMovie = {
  id: string;
  tmdbID: string | number;
  imdbID: string;
  title: string;
  year: number;
  poster: string;
  plot?: string;
  rated?: string;
  released?: Date | string | null;
  budget?: string | null;
  director?: string | null;
  actors?: string | null;
  genre?: string | null;
  sortOrder?: number;
};

export type LobbySection = {
  id: string;
  slug: string;
  label: string;
  sortOrder: number;
  movies: LobbyMovie[];
};

export type CompMovie = {
  id: string;
  tmdbID: string | number;
  imdbID: string;
  title: string;
  acronym?: string | null;
  year: number;
  poster: string;
  released?: Date | string | null;
  domesticOpening: string | null;
  internationalOpening: string | null;
  domesticGross: string | null;
  internationalGross: string | null;
  rottenTomatoesScore: string | null;
  reason: string | null;
  sortOrder: number;
};

export type CompGroup = {
  id: string;
  label: string | null;
  categoryId: string | null;
  sortOrder: number;
  source?: "category" | "manual" | "borrowed";
  movies: CompMovie[];
};

export type MovieCategoryLink = {
  id: string;
  movieId: string;
  categoryId: string;
  sortOrder: number;
  category: Pick<
    Category,
    | "id"
    | "slug"
    | "lobby_label"
    | "comp_label"
    | "sort_order"
    | "is_active"
    | "display_in_lobby"
  > | null;
};

export type BorrowedCategoryLink = MovieCategoryLink;

export type BoxOfficePoint = {
  period: number | null;
  startDate: string;
  endDate: string;
  gross: number | null;
  grossToDate: number | null;
  isEstimate: boolean;
  rank?: number | null;
  theaters?: number | null;
  region?: string;
  updatedAt?: string;
};

export type BomTerritory = {
  market: string;
  region: string | null;
  releaseId: string;
  releaseDate: string | null;
  opening: number | null;
  gross: number | null;
  periodsScrapedAt: string | null;
};

export type InternationalWeeklyPoint = {
  period: number;
  weekEnding: string;
  grossToDate: number;
  territoriesReporting: number;
  territoriesToDate: number;
};

export type GrossSnapshot = {
  scope: "domestic" | "international";
  capturedOn: string;
  gross: number;
};

export type InternationalHistory = {
  territories: BomTerritory[];
  weekly: InternationalWeeklyPoint[];
  totals: GrossSnapshot[];
};

export type InternationalRefreshResult = {
  territories: number;
  snapshots: number;
  total: number;
  due: number;
  scraped: number;
  rows: number;
  failed: number;
};

export type BoxOfficeHistory = {
  weekly: BoxOfficePoint[];
  weekend: BoxOfficePoint[];
  international?: InternationalHistory;
  tracked?: boolean;
};

export type CompGroupInput = {
  categoryId?: string | null;
  label?: string | null;
  sortOrder?: number;
  items: Array<{
    movieId: string;
    sortOrder?: number;
    reason?: string | null;
  }>;
};

