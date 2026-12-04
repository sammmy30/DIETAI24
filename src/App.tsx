
import { AlertCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';

import { auth } from './lib/firebase';
import { AuthPage } from './components/AuthPage';

import { TopBar, type AppPage } from './components/TopBar';
import { INDIAN_FOODS } from './data/indianFoods';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { HomePage } from './pages/HomePage';
import { MealJournalPage } from './pages/MealJournalPage';
import { ScannerPage } from './pages/ScannerPage';

import {
  deleteMeal,
  fetchAnalytics,
  fetchFoods,
  fetchHealth,
  fetchMeals,
  updateProfile,
  type AnalyticsResponse,
} from './services/api';

import type {
  BackendHealthStatus,
  FoodDatabaseEntry,
  SavedMeal,
  UserProfile,
} from './types/nutrition';

const DEFAULT_PROFILE: UserProfile = {
  name: '',
  age: null,
  dietPreference: 'both',
  dailyCalorieGoal: 2000,
  dailyProteinGoal: 60,
  dailyCarbsGoal: 260,
  dailyFatGoal: 65,
  dailyFiberGoal: 30,
  skippedProfile: false,
};

// Guest personalization is temporary and limited to this browser tab.
function getGuestProfile(): UserProfile {
  try {
    const saved = sessionStorage.getItem('dietai24_guest_profile');

    if (saved) {
      return {
        ...DEFAULT_PROFILE,
        ...JSON.parse(saved),
      };
    }
  } catch {
    // Use default profile if stored data is invalid.
  }

  return { ...DEFAULT_PROFILE };
}

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuthPage, setShowAuthPage] = useState(false);

  const [activePage, setActivePage] = useState<AppPage>(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page');

    if (p === 'scanner' || p === 'journal' || p === 'analytics') {
      return p;
    }

    if (params.get('autostart') === '1') {
      return 'scanner';
    }

    return 'home';
  });

  const [healthStatus, setHealthStatus] =
    useState<BackendHealthStatus | null>(null);

  const [foods, setFoods] =
    useState<FoodDatabaseEntry[]>(INDIAN_FOODS);

  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [analytics, setAnalytics] =
    useState<AnalyticsResponse | null>(null);

  const [profile, setProfile] =
    useState<UserProfile>(getGuestProfile);

  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] =
    useState<string | null>(null);

  const [scannerInitialFile, setScannerInitialFile] =
    useState<File | null>(null);

  const [scannerPresetId, setScannerPresetId] =
    useState<string | null>(null);

  const [scannerStartCamera, setScannerStartCamera] =
    useState(false);

  const [selectedJournalMealId, setSelectedJournalMealId] =
    useState<string | null>(null);

  // Listen for Firebase login, logout and restored sessions.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      setShowAuthPage(false);
    });

    return unsubscribe;
  }, []);

  // Load personal data belonging to the authenticated Firebase user.
  const loadAllData = useCallback(async () => {
    try {
      setBackendError(null);

      const [
        healthRes,
        foodsRes,
        mealsRes,
        analyticsRes,
      ] = await Promise.all([
        fetchHealth(),
        fetchFoods(),
        fetchMeals(),
        fetchAnalytics(),
      ]);

      setHealthStatus(healthRes);
      setFoods(foodsRes);
      setMeals(mealsRes);
      setAnalytics(analyticsRes);
      setProfile(analyticsRes.profile);
    } catch (err: unknown) {
      setBackendError(
        err instanceof Error
          ? err.message
          : 'Nutrition server is currently unavailable. Please refresh in a moment.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Handle signed-in and guest users separately.
  useEffect(() => {
    if (!authReady) return;

    if (authUser) {
      setLoading(true);

      // Never display the previous guest's profile while loading.
      setProfile({ ...DEFAULT_PROFILE });
      setMeals([]);
      setAnalytics(null);

      loadAllData();
    } else {
      setMeals([]);
      setAnalytics(null);
      setProfile(getGuestProfile());
      setBackendError(null);
      setLoading(true);

      Promise.all([fetchHealth(), fetchFoods()])
        .then(([healthRes, foodsRes]) => {
          setHealthStatus(healthRes);
          setFoods(foodsRes);
        })
        .catch(() => {
          setHealthStatus(null);
          setFoods(INDIAN_FOODS);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [authReady, authUser, loadAllData]);

  // Save guest profiles temporarily or authenticated profiles privately.
  const handleSaveProfile = async (
    patch: Partial<UserProfile>,
  ) => {
    if (!authUser) {
      const updated = {
        ...profile,
        ...patch,
      };

      setProfile(updated);

      sessionStorage.setItem(
        'dietai24_guest_profile',
        JSON.stringify(updated),
      );

      return;
    }

    const updated = await updateProfile(patch);

    setProfile(updated);

    const refreshed = await fetchAnalytics().catch(() => null);

    if (refreshed) {
      setAnalytics(refreshed);
    }
  };

  const handleMealSaved = async () => {
    if (authUser) {
      await loadAllData();
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    if (!authUser) {
      setShowAuthPage(true);
      return;
    }

    await deleteMeal(mealId);
    await loadAllData();
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);

      setActivePage('home');
      setShowAuthPage(false);
      setMeals([]);
      setAnalytics(null);
      setProfile(getGuestProfile());
    } catch (err) {
      setBackendError(
        err instanceof Error
          ? err.message
          : 'Unable to log out. Please try again.',
      );
    }
  };

  const handleQuickUploadFile = (file: File) => {
    setScannerInitialFile(file);
    setScannerPresetId(null);
    setScannerStartCamera(false);
    setActivePage('scanner');
  };

  const handleLaunchCamera = () => {
    setScannerInitialFile(null);
    setScannerPresetId(null);
    setScannerStartCamera(true);
    setActivePage('scanner');
  };

  const handleTryDemoThali = () => {
    setScannerInitialFile(null);
    setScannerPresetId('demo-thali');
    setScannerStartCamera(false);
    setActivePage('scanner');
  };

  const handleInspectSavedMeal = (meal: SavedMeal) => {
    if (!authUser) {
      setShowAuthPage(true);
      return;
    }

    setSelectedJournalMealId(meal.id);
    setActivePage('journal');
  };

  const todayTotals = analytics?.todayTotals ?? {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    sugarG: 0,
    fiberG: 0,
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#18241E] flex flex-col pb-20 md:pb-10">

      <TopBar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      {/* Account controls */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-3 flex justify-end items-center gap-3">

        {authUser ? (
          <>
            <span className="text-xs sm:text-sm text-[#52635A] truncate max-w-[180px]">
              {authUser.email}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl border border-[#D9E6DC] bg-white text-sm font-semibold hover:bg-[#F1F5F0]"
            >
              Logout
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setShowAuthPage(true)}
            className="px-5 py-2 rounded-xl bg-[#315C43] text-white text-sm font-semibold hover:bg-[#254A35]"
          >
            Login / Sign Up
          </button>
        )}

      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">

        {/* Authentication page */}
        {showAuthPage ? (
          <div>
            <button
              type="button"
              onClick={() => setShowAuthPage(false)}
              className="mb-4 px-4 py-2 rounded-xl border border-[#D9E6DC] bg-white text-sm font-semibold"
            >
              ← Back to Home
            </button>

            <AuthPage />
          </div>
        ) : !authReady || loading ? (

          /* Loading screen */
          <div className="space-y-6">
            <div className="h-72 rounded-3xl bg-white border border-[#D9E6DC] animate-pulse" />

            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-2xl bg-white border border-[#D9E6DC] animate-pulse"
                />
              ))}
            </div>
          </div>

        ) : (
          <>
            {backendError && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-2xl bg-[#FDF4ED] border border-[#ECCBB3] text-sm text-[#7A3A14] flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle
                    className="w-5 h-5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{backendError}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (authUser) {
                      loadAllData();
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-[#ECCBB3] text-xs font-semibold hover:bg-[#FAF8F3]"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Guest scanner notice */}
            {activePage === 'scanner' && !authUser && (
              <div className="mb-5 p-4 rounded-2xl bg-white border border-[#D9E6DC] text-sm flex flex-wrap items-center justify-between gap-3">
                <span>
                  You can scan meals without login. Sign in to save meals to your personal journal.
                </span>

                <button
                  type="button"
                  onClick={() => setShowAuthPage(true)}
                  className="font-semibold text-[#315C43] hover:underline"
                >
                  Sign in
                </button>
              </div>
            )}

            {/* Guest access to protected pages */}
            {!authUser &&
              (activePage === 'journal' || activePage === 'analytics') ? (

              <div className="max-w-lg mx-auto text-center bg-white rounded-3xl border border-[#D9E6DC] p-8 sm:p-10">
                <h2 className="text-2xl font-bold mb-3">
                  Sign in to continue
                </h2>

                <p className="text-sm text-[#52635A] mb-6">
                  Create an account or log in to access your personal meal journal, saved meals and nutrition analytics.
                </p>

                <button
                  type="button"
                  onClick={() => setShowAuthPage(true)}
                  className="px-6 py-3 rounded-xl bg-[#315C43] text-white font-semibold hover:bg-[#254A35]"
                >
                  Login / Sign Up
                </button>

                <button
                  type="button"
                  onClick={() => setActivePage('home')}
                  className="block mx-auto mt-4 text-sm text-[#52635A] hover:underline"
                >
                  Back to Home
                </button>
              </div>

            ) : (
              <>
                {activePage === 'home' && (
                  <HomePage
                    profile={profile}
                    todayTotals={todayTotals}
                    recentMeals={meals}
                    onSaveProfile={handleSaveProfile}
                    onNavigate={setActivePage}
                    onQuickUploadFile={handleQuickUploadFile}
                    onLaunchCamera={handleLaunchCamera}
                    onTryDemoThali={handleTryDemoThali}
                    onInspectSavedMeal={handleInspectSavedMeal}
                  />
                )}

                {activePage === 'scanner' && (
                  <ScannerPage
                    allFoods={foods}
                    healthStatus={healthStatus}
                    initialFile={scannerInitialFile}
                    initialPresetId={scannerPresetId}
                    startWithCamera={scannerStartCamera}
                    onClearInitialIntent={() => {
                      setScannerInitialFile(null);
                      setScannerPresetId(null);
                      setScannerStartCamera(false);
                    }}
                    onMealSaved={handleMealSaved}
                  />
                )}

                {activePage === 'journal' && authUser && (
                  <MealJournalPage
                    meals={meals}
                    initialExpandedMealId={selectedJournalMealId}
                    onDeleteMeal={handleDeleteMeal}
                    onGoToScanner={() => setActivePage('scanner')}
                  />
                )}

                {activePage === 'analytics' && authUser && (
                  <AnalyticsPage
                    profile={profile}
                    todayTotals={todayTotals}
                    weeklyCalories={analytics?.weeklyCalories ?? []}
                    onSaveProfile={handleSaveProfile}
                  />
                )}
              </>
            )}
          </>
        )}

      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 border-t border-[#D9E6DC]/70 text-xs text-[#52635A] flex flex-wrap items-center justify-between gap-2">
        <span>
          DIETAI24 · From Food Image to Complete Nutritional Analysis
        </span>

        <span>
          Nutritional figures are estimates grounded in IFCT 2017 / ICMR-NIN tables and are not medical advice.
        </span>
      </footer>

    </div>
  );
}
