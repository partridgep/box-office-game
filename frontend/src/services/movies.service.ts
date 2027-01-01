import { BoxOfficeHistory, InternationalRefreshResult, MovieData, RefreshScope, RunPhase, SavedMovie } from '../types';
import { apiClient } from './apiClient';
import { tryRefreshAfterUnauthorized } from './authSession';

export async function getMovieRunPhases(
  movieIds: string[]
): Promise<Record<string, RunPhase>> {
  const unique = [...new Set(movieIds.filter(Boolean))];
  if (unique.length === 0) return {};
  const response = await fetch(
    `/api/movies/run-phases?ids=${encodeURIComponent(unique.join(','))}`
  );
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to fetch run phases');
  }
  const data = await response.json();
  return (data.phases ?? {}) as Record<string, RunPhase>;
}

export const searchMovies = async (search: string, year?: string | number) => {
  const params = new URLSearchParams({ search });
  if (year !== undefined && year !== null && String(year).trim() !== '') {
    params.set('year', String(year).trim());
  }
  const results = await apiClient<Array<{ Title: string; Year: string; Poster: string; tmdbID: string | number }>>(
    `/api/search-movies?${params}`
  );
  return results.map((movie) => ({
    ...movie,
    tmdbID: String(movie.tmdbID),
  }));
};

export const getMovieBoxOffice = async (movieId: string): Promise<BoxOfficeHistory> => {
  const response = await fetch(`/api/movies/${movieId}/box-office`);
  if (!response.ok) throw new Error('Failed to fetch box office history');
  return response.json();
};

export const refreshMovieBoxOffice = async (movieId: string): Promise<BoxOfficeHistory> => {
  return apiClient<BoxOfficeHistory>(`/api/movies/${movieId}/box-office/refresh`, {
    method: 'POST',
  });
};

export const refreshMovieInternationalBoxOffice = async (
  movieId: string,
  opts?: { force?: boolean }
): Promise<BoxOfficeHistory & { refreshResult: InternationalRefreshResult }> => {
  return apiClient<BoxOfficeHistory & { refreshResult: InternationalRefreshResult }>(
    `/api/movies/${movieId}/box-office/international/refresh`,
    {
      method: 'POST',
      body: { force: Boolean(opts?.force) },
    }
  );
};

export const getMovieDetails = async (tmdbID: string) => {
  const response = await fetch(`/api/movie?id=${tmdbID}`);
  if (!response.ok) throw new Error('Failed to fetch movie');
  return response.json();
};

export const getAdminMovieDetails = async (tmdbID: string) => {
  return apiClient<MovieData>(`/api/admin/movie?id=${encodeURIComponent(tmdbID)}`);
};

export const saveMovieDetails = async (movieData: MovieData | Record<string, unknown>) => {
  return apiClient<{ movie: SavedMovie }>('/api/movie/save', {
    method: 'POST',
    body: movieData,
  });
};

export const updateMovieDetails = async (movieData: Record<string, any>) => {
  return apiClient<{ message: string; movie: SavedMovie }>(`/api/movie/${movieData.tmdbID}`, {
    method: 'PUT',
    body: movieData,
  });
};

/** Starts a background refresh; resolves as soon as the server accepts it. */
export const updateAllMovies = async (
  scope: RefreshScope = 'full',
): Promise<{
  jobRunId: string | null;
  alreadyRunning: boolean;
}> => {
  const startRefresh = async (retried = false): Promise<{
    jobRunId: string | null;
    alreadyRunning: boolean;
  }> => {
    const token = localStorage.getItem('jwt');
    const response = await fetch(`/api/refresh-movies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ scope }),
    });

    if (response.status === 401 && !retried) {
      const refreshed = await tryRefreshAfterUnauthorized();
      if (refreshed) return startRefresh(true);
    }

    const body = await response.json().catch(() => ({}));
    if (response.status === 409) {
      return { jobRunId: body.jobRunId ?? null, alreadyRunning: true };
    }
    if (!response.ok) {
      throw new Error(body.error || body.message || 'Failed to start refresh');
    }

    return { jobRunId: body.jobRunId ?? null, alreadyRunning: false };
  };

  return startRefresh();
};

export const deleteMovie = async (imdbID: string) => {
  return apiClient<{ message: string }>(`/api/movie/delete?imdbID=${encodeURIComponent(imdbID)}`, {
    method: 'DELETE',
  });
};

export const fetchBoxOfficeData = async (imdbID: string) => {
  const response = await fetch(`/api/box-office?id=${imdbID}`);
  if (!response.ok) throw new Error('Failed to fetch box office data');
  return response.json();
};

export const fetchRottenTomatoesScore = async (title: string) => {
  const response = await fetch(`/api/rotten-tomatoes?title=${title}`);
  if (!response.ok) throw new Error('Failed to fetch rotten tomatoes data');
  return response.json();
};

export const getSavedMovies = async () => {
  const response = await fetch(`/api/all-movies`);
  if (!response.ok) throw new Error('Failed to fetch movies');
  return response.json();
};