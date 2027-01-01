import {
  BorrowedCategoryLink,
  Category,
  CompGroup,
  CompGroupInput,
  LobbySection,
  MovieCategoryLink,
} from "../types";
import { apiClient } from "./apiClient";

export const getCategories = async (): Promise<Category[]> => {
  const response = await fetch("/api/categories");
  if (!response.ok) throw new Error("Failed to fetch categories");
  return response.json();
};

export const getCategory = async (id: string): Promise<Category> => {
  const response = await fetch(`/api/categories/${id}`);
  if (!response.ok) throw new Error("Failed to fetch category");
  return response.json();
};

export const createCategory = async (data: {
  slug?: string;
  lobby_label?: string | null;
  comp_label?: string | null;
  sort_order?: number;
  is_active?: boolean;
  display_in_lobby?: boolean;
}): Promise<Category> => {
  return apiClient<Category>("/api/categories", {
    method: "POST",
    body: data,
  });
};

export const updateCategory = async (
  id: string,
  data: Partial<{
    slug: string;
    lobby_label: string | null;
    comp_label: string | null;
    sort_order: number;
    is_active: boolean;
    display_in_lobby: boolean;
  }>
): Promise<Category> => {
  return apiClient<Category>(`/api/categories/${id}`, {
    method: "PUT",
    body: data,
  });
};

export const deleteCategory = async (id: string): Promise<void> => {
  await apiClient(`/api/categories/${id}`, { method: "DELETE" });
};

export const reorderCategories = async (
  categoryIds: string[]
): Promise<Category[]> => {
  return apiClient<Category[]>("/api/categories/reorder", {
    method: "PUT",
    body: { categoryIds },
  });
};

export const setCategoryMovies = async (
  id: string,
  movieIds: string[]
): Promise<Category> => {
  return apiClient<Category>(`/api/categories/${id}/movies`, {
    method: "PUT",
    body: { movieIds },
  });
};

export const getLobbySections = async (): Promise<LobbySection[]> => {
  const response = await fetch("/api/lobby");
  if (!response.ok) throw new Error("Failed to fetch lobby sections");
  return response.json();
};

export const getCompGroups = async (
  movieId: string,
  opts?: { manualOnly?: boolean }
): Promise<CompGroup[]> => {
  const params = opts?.manualOnly ? "?manualOnly=1" : "";
  const response = await fetch(`/api/movies/${movieId}/comp-groups${params}`);
  if (!response.ok) throw new Error("Failed to fetch comp groups");
  return response.json();
};

export const replaceCompGroups = async (
  movieId: string,
  groups: CompGroupInput[]
): Promise<CompGroup[]> => {
  return apiClient<CompGroup[]>(`/api/movies/${movieId}/comp-groups`, {
    method: "PUT",
    body: groups,
  });
};

export const getMovieCategoryMemberships = async (
  movieId: string
): Promise<MovieCategoryLink[]> => {
  const response = await fetch(`/api/movies/${movieId}/categories`);
  if (!response.ok) throw new Error("Failed to fetch category memberships");
  return response.json();
};

export const setMovieCategoryMemberships = async (
  movieId: string,
  categoryIds: string[]
): Promise<MovieCategoryLink[]> => {
  return apiClient<MovieCategoryLink[]>(`/api/movies/${movieId}/categories`, {
    method: "PUT",
    body: { categoryIds },
  });
};

export const getBorrowedCategories = async (
  movieId: string
): Promise<BorrowedCategoryLink[]> => {
  const response = await fetch(
    `/api/movies/${movieId}/borrowed-categories`
  );
  if (!response.ok) throw new Error("Failed to fetch borrowed categories");
  return response.json();
};

export const setBorrowedCategories = async (
  movieId: string,
  categoryIds: string[]
): Promise<BorrowedCategoryLink[]> => {
  return apiClient<BorrowedCategoryLink[]>(
    `/api/movies/${movieId}/borrowed-categories`,
    {
      method: "PUT",
      body: { categoryIds },
    }
  );
};
