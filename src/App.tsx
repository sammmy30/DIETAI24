import { AlertCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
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

export default function App() {
  const [activePage, setActivePage] = useState<AppPage>(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('page');
    if (p === 'scanner' || p === 'journal' || p === 'analytics') return p;
    if (params.get('autostart') === '1') return 'scanner';
    return 'home';
  });

  const [healthStatus, setHealthStatus] = useState<BackendHealthStatus | null>(null);
  const [foods, setFoods] = useState<FoodDatabaseEntry[]>(INDIAN_FOODS);
  const [meals, setMeals] = useState<SavedMeal[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState<string | null>(null);

  const [scannerInitialFile, setScannerInitialFile] = useState<File | null>(null);
  const [scannerPresetId, setScannerPresetId] = useState<string | null>(null);
  const [scannerStartCamera, setScannerStartCamera] = useState(false);
  const [selectedJournalMealId, setSelectedJournalMealId] = useState<string | null>(null);

  const loadAllData = useCallback(async () => {
    try {
      setBackendError(null);
      const [healthRes, foodsRes, mealsRes, analyticsRes] = await Promise.all([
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

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleSaveProfile = async (patch: Partial<UserProfile>) => {
    const updated = await updateProfile(patch);
    setProfile(updated);
    const refreshed = await fetchAnalytics().catch(() => null);
    if (refreshed) setAnalytics(refreshed);
  };

  const handleMealSaved = async () => {
    await loadAllData();
  };

  const handleDeleteMeal = async (mealId: string) => {
    await deleteMeal(mealId);
    await loadAllData();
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
      <TopBar activePage={activePage} onNavigate={setActivePage} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {backendError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-2xl bg-[#FDF4ED] border border-[#ECCBB3] text-sm text-[#7A3A14] flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{backendError}</span>
            </div>
            <button
              type="button"
              onClick={loadAllData}
              className="px-3.5 py-1.5 rounded-xl bg-white border border-[#ECCBB3] text-xs font-semibold hover:bg-[#FAF8F3] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-6">
            <div className="h-72 rounded-3xl bg-white border border-[#D9E6DC] animate-pulse" />
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-28 rounded-2xl bg-white border border-[#D9E6DC] animate-pulse" />
              ))}
            </div>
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

            {activePage === 'journal' && (
              <MealJournalPage
                meals={meals}
                initialExpandedMealId={selectedJournalMealId}
                onDeleteMeal={handleDeleteMeal}
                onGoToScanner={() => setActivePage('scanner')}
              />
            )}

            {activePage === 'analytics' && (
              <AnalyticsPage
                profile={profile}
                todayTotals={todayTotals}
                weeklyCalories={analytics?.weeklyCalories ?? []}
                onSaveProfile={handleSaveProfile}
              />
            )}
          </>
        )}
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 border-t border-[#D9E6DC]/70 text-xs text-[#52635A] flex flex-wrap items-center justify-between gap-2">
        <span>DIETAI24 · From Food Image to Complete Nutritional Analysis</span>
        <span>
          Nutritional figures are estimates grounded in IFCT 2017 / ICMR-NIN tables and are not
          medical advice.
        </span>
      </footer>
    </div>
  );
}
