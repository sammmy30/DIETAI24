
import type {
  BackendHealthStatus,
  FoodDatabaseEntry,
  MealAnalysisResponse,
  MealSlot,
  RecommendationItem,
  SavedMeal,
  UserProfile,
} from '../types/nutrition';

import { auth } from '../lib/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

// Get the Firebase ID token for the currently signed-in user.
async function getAuthHeaders(
  json = false,
): Promise<Record<string, string>> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Authentication required. Please sign in and try again.');
  }

  const token = await user.getIdToken();

  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    Authorization: `Bearer ${token}`,
  };
}

async function handleResponse<T>(res: Response): Promise<T> {
  const rawText = await res.text().catch(() => '');
  let data: unknown = null;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errObj = (data ?? {}) as { error?: string; detail?: string };
    const message =
      errObj.error ||
      errObj.detail ||
      (res.status >= 500
        ? 'The meal analysis server is temporarily busy. Please try again in a moment.'
        : `Request failed (${res.status})`);

    throw new Error(message);
  }

  if (!data || typeof data !== 'object') {
    throw new Error(
      'Received an unexpected response from the server. Please refresh and try scanning again.',
    );
  }

  return data as T;
}

export async function fetchHealth(): Promise<BackendHealthStatus> {
  const res = await fetch(`${API_BASE}/api/health`);
  return handleResponse<BackendHealthStatus>(res);
}

export async function fetchFoods(
  search = '',
  category = '',
): Promise<FoodDatabaseEntry[]> {
  const params = new URLSearchParams();

  if (search) params.set('search', search);
  if (category && category !== 'All') params.set('category', category);

  const query = params.toString();
  const res = await fetch(`${API_BASE}/api/foods${query ? `?${query}` : ''}`);
  const data = await handleResponse<{ foods?: FoodDatabaseEntry[] }>(res);

  return Array.isArray(data.foods) ? data.foods : [];
}

export async function predictMealFromFile(
  file: File,
): Promise<MealAnalysisResponse> {
  const form = new FormData();
  form.append('image', file);

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 65000);

  try {
    const res = await fetch(`${API_BASE}/api/predict`, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });

    const parsed = await handleResponse<MealAnalysisResponse>(res);

    return {
      ...parsed,
      items: Array.isArray(parsed.items) ? parsed.items : [],
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'Meal analysis took longer than expected. Please try again with a clearer photo or try a Demo Plate.',
      );
    }

    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function predictMealFromPreset(
  presetId: string,
): Promise<MealAnalysisResponse> {
  const res = await fetch(`${API_BASE}/api/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ presetId }),
  });

  const parsed = await handleResponse<MealAnalysisResponse>(res);

  return {
    ...parsed,
    items: Array.isArray(parsed.items) ? parsed.items : [],
  };
}

export async function fetchMeals(): Promise<SavedMeal[]> {
  const res = await fetch(`${API_BASE}/api/meals`, {
    headers: await getAuthHeaders(),
  });

  const data = await handleResponse<{ meals: SavedMeal[] }>(res);
  return data.meals;
}

export async function saveMeal(payload: {
  mealName: string;
  mealCategory: MealSlot;
  imageUrl: string;
  mode: SavedMeal['mode'];
  items: SavedMeal['items'];
}): Promise<SavedMeal> {
  const res = await fetch(`${API_BASE}/api/meals`, {
    method: 'POST',
    headers: await getAuthHeaders(true),
    body: JSON.stringify(payload),
  });

  const data = await handleResponse<{ meal: SavedMeal }>(res);
  return data.meal;
}

export async function deleteMeal(mealId: string): Promise<void> {
  const res = await fetch(
    `${API_BASE}/api/meals/${encodeURIComponent(mealId)}`,
    {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    },
  );

  await handleResponse<{ deleted: boolean }>(res);
}

export async function fetchProfile(): Promise<UserProfile> {
  const res = await fetch(`${API_BASE}/api/profile`, {
    headers: await getAuthHeaders(),
  });

  const data = await handleResponse<{ profile: UserProfile }>(res);
  return data.profile;
}

export async function updateProfile(
  patch: Partial<UserProfile>,
): Promise<UserProfile> {
  const res = await fetch(`${API_BASE}/api/profile`, {
    method: 'PUT',
    headers: await getAuthHeaders(true),
    body: JSON.stringify(patch),
  });

  const data = await handleResponse<{ profile: UserProfile }>(res);
  return data.profile;
}

export interface AnalyticsResponse {
  profile: UserProfile;
  todayTotals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    sugarG: number;
    fiberG: number;
  };
  todayMealsCount: number;
  totalSavedMeals: number;
  weeklyCalories: Array<{
    date: string;
    label: string;
    calories: number;
    mealCount: number;
  }>;
  presets: Array<{
    id: string;
    title: string;
    subtitle: string;
    imageUrl: string;
    mealCategory: MealSlot;
  }>;
}

export async function fetchAnalytics(): Promise<AnalyticsResponse> {
  const res = await fetch(`${API_BASE}/api/analytics`, {
    headers: await getAuthHeaders(),
  });

  return handleResponse<AnalyticsResponse>(res);
}

export async function fetchRecommendations(
  preference?: 'veg' | 'non-veg' | 'both',
): Promise<{
  preference: 'veg' | 'non-veg' | 'both';
  recommendations: RecommendationItem[];
}> {
  const query = preference
    ? `?preference=${encodeURIComponent(preference)}`
    : '';

  const res = await fetch(`${API_BASE}/api/recommendations${query}`, {
    headers: await getAuthHeaders(),
  });

  return handleResponse(res);
}
