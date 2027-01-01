import { apiClient } from "./apiClient";
import { Guess } from "../types";

export const postGuess = async (guessData: Record<string, any>) => {
  return apiClient<{
    status: number;
    message: string;
    data: Guess;
  }>('/api/guess', {
    method: 'POST',
    body: guessData,
  });
};


export const getGuessesForUser = async (user_id: string) => {
  return apiClient<{
    status: number;
    message: string;
    data: Guess[];
  }>(`/api/guesses?user_id=${encodeURIComponent(user_id)}`);
};

export const getGuessFromId = async (guess_id: string) => {
  const response = await fetch(`/api/guess/id/${guess_id}`);
  const data = await response.json();

  if (!response.ok) {
    console.log("error!", data.error)
    throw new Error(data.error || "Failed to fetch guess");
  }

  return data;
};

/** Sends the JWT when present so the server can flag friends' guesses; strangers' guesses come back anonymized. */
export const getAllGuessesForMovie = (
  movie_id: string,
  opts?: { full?: boolean }
) => {
  const params = opts?.full ? "?full=1" : "";
  return apiClient<{ data: Guess[] }>(
    `/api/guesses/movie_id/${movie_id}${params}`
  );
};