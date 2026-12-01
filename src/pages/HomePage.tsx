import { ArrowRight, Camera, Check, Clock, Upload, User, Utensils } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import type { SavedMeal, UserProfile } from '../types/nutrition';
import type { AppPage } from '../components/TopBar';

interface HomePageProps {
  profile: UserProfile;
  todayTotals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    sugarG: number;
    fiberG: number;
  };
  recentMeals: SavedMeal[];
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<void>;
  onNavigate: (page: AppPage) => void;
  onQuickUploadFile: (file: File) => void;
  onLaunchCamera: () => void;
  onTryDemoThali: () => void;
  onInspectSavedMeal: (meal: SavedMeal) => void;
}

export function HomePage({
  profile,
  todayTotals,
  recentMeals,
  onSaveProfile,
  onNavigate,
  onQuickUploadFile,
  onLaunchCamera,
  onTryDemoThali,
  onInspectSavedMeal,
}: HomePageProps) {
  const [editingProfile, setEditingProfile] = useState(
    !profile.name && !profile.skippedProfile,
  );
  const [nameInput, setNameInput] = useState(profile.name);
  const [ageInput, setAgeInput] = useState(profile.age ? String(profile.age) : '');
  const [savingProfile, setSavingProfile] = useState(false);

  const greetingName = profile.name ? `Hello, ${profile.name}!` : 'Hello there!';

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const parsedAge = ageInput.trim() ? Number(ageInput) : null;
      await onSaveProfile({
        name: nameInput.trim(),
        age: parsedAge && Number.isFinite(parsedAge) ? parsedAge : null,
        skippedProfile: false,
      });
      setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSkipProfile = async () => {
    setSavingProfile(true);
    try {
      await onSaveProfile({ skippedProfile: true });
      setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onQuickUploadFile(file);
    }
  };

  const calPct = Math.min(100, Math.round((todayTotals.calories / profile.dailyCalorieGoal) * 100));
  const proteinPct = Math.min(100, Math.round((todayTotals.proteinG / profile.dailyProteinGoal) * 100));
  const carbsPct = Math.min(100, Math.round((todayTotals.carbsG / profile.dailyCarbsGoal) * 100));
  const fatPct = Math.min(100, Math.round((todayTotals.fatG / profile.dailyFatGoal) * 100));
  const fiberPct = Math.min(100, Math.round((todayTotals.fiberG / profile.dailyFiberGoal) * 100));

  return (
    <div className="space-y-10">
      {/* Hero Split Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#D9E6DC] p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-[#52796F]">
              DIETAI24 · AI-Powered Indian Food Nutrition Intelligence
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#18241E] leading-[1.15] [text-wrap:balance]">
              {greetingName} Let&apos;s understand what&apos;s on your plate.
            </h1>
            <p className="mt-4 text-base text-[#52635A] leading-relaxed max-w-xl">
              From food image to complete nutritional analysis. Upload or snap one photo of your
              meal to identify every dish, estimate gram portions, and check overall nutrition.
            </p>

            {/* Primary Scan Actions */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('scanner')}
                className="px-6 py-3.5 min-h-[48px] rounded-2xl bg-[#1B4332] text-white text-base font-bold hover:bg-[#143326] transition-colors flex items-center gap-2.5 cursor-pointer"
              >
                <Camera className="w-5 h-5" aria-hidden="true" />
                <span>SCAN MY MEAL</span>
              </button>

              <label className="px-5 py-3.5 min-h-[48px] rounded-2xl bg-[#F1F7F2] border border-[#D9E6DC] text-[#1B4332] text-sm font-semibold hover:bg-[#E7F1EA] transition-colors flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Upload Photo</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onClick={(e) => {
                    e.currentTarget.value = '';
                  }}
                  onChange={handleFilePick}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={onLaunchCamera}
                className="px-5 py-3.5 min-h-[48px] rounded-2xl bg-white border border-[#D9E6DC] text-[#18241E] text-sm font-semibold hover:bg-[#FAF8F3] transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#52796F]" aria-hidden="true" />
                <span>Take Photo</span>
              </button>
            </div>
          </div>

          {/* Lightweight Optional Name & Age Profile */}
          <div className="mt-8 pt-6 border-t border-[#E6EFE8]">
            {editingProfile ? (
              <form onSubmit={handleProfileSubmit} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#18241E]">
                    Personalize your greeting (optional — no login required)
                  </span>
                  <button
                    type="button"
                    onClick={handleSkipProfile}
                    disabled={savingProfile}
                    className="text-xs font-medium text-[#52635A] hover:text-[#1B4332] underline cursor-pointer"
                  >
                    Skip for now
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[160px]">
                    <label htmlFor="profile-name" className="sr-only">
                      Your name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      placeholder="Your name (e.g. Ananya)"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#D9E6DC] bg-[#FAF8F3] text-sm text-[#18241E] focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                  <div className="w-28">
                    <label htmlFor="profile-age" className="sr-only">
                      Your age
                    </label>
                    <input
                      id="profile-age"
                      type="number"
                      min={5}
                      max={110}
                      placeholder="Age"
                      value={ageInput}
                      onChange={(e) => setAgeInput(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-xl border border-[#D9E6DC] bg-[#FAF8F3] text-sm text-[#18241E] tabular-nums focus:outline-none focus:border-[#1B4332]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="h-11 px-4 rounded-xl bg-[#52796F] text-white text-sm font-semibold hover:bg-[#1B4332] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#52635A]">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[#52796F]" aria-hidden="true" />
                  <span>
                    {profile.name
                      ? `Signed locally as ${profile.name}${profile.age ? `, ${profile.age} yrs` : ''}`
                      : 'Using DIETAI24 directly — no account needed'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="text-sm font-medium text-[#1B4332] hover:underline cursor-pointer"
                >
                  {profile.name ? 'Edit Name & Age' : 'Add Name & Age'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Hero Food Showcase */}
        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#D9E6DC] bg-[#E7F1EA] relative min-h-[280px]">
          <img
            src="/src/assets/images/indian_thali_hero_1796144970681.jpg"
            alt="Wholesome Indian thali with dal tadka, vegetable curry, chapatis, steamed rice, curd, and cucumber salad"
            referrerPolicy="no-referrer"
            className="w-full h-full lg:h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex flex-col justify-end p-6 text-white">
            <p className="text-xs font-medium text-white/85">
              Multi-dish recognition · Rice, Dal, Chapati, Sabzi &amp; Curd
            </p>
            <div className="mt-2 flex items-center justify-between gap-4">
              <p className="font-display text-lg font-bold">See how a full thali breaks down</p>
              <button
                type="button"
                onClick={onTryDemoThali}
                className="px-4 py-2 rounded-xl bg-white text-[#1B4332] text-xs font-bold hover:bg-[#F1F7F2] transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
              >
                <span>Try Demo Scan</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Today's Nutrition & Simple Daily Progress */}
      <section aria-label="Today's nutrition overview" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#18241E]">Today&apos;s Nutrition</h2>
            <p className="text-sm text-[#52635A]">
              Approximate totals from your saved meals today · Reference goals are general estimates
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="text-sm font-semibold text-[#1B4332] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View Weekly Insights</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5">
            <div className="text-xs font-medium text-[#52635A]">Calories</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#1B4332] tabular-nums">
              {todayTotals.calories}
            </div>
            <div className="text-xs text-[#52635A] mt-0.5 tabular-nums">
              of {profile.dailyCalorieGoal} kcal
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1B4332]"
                style={{ width: `${calPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5">
            <div className="text-xs font-medium text-[#52635A]">Protein</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#18241E] tabular-nums">
              {todayTotals.proteinG} g
            </div>
            <div className="text-xs text-[#52635A] mt-0.5 tabular-nums">
              Goal ~{profile.dailyProteinGoal} g
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#52796F]"
                style={{ width: `${proteinPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5">
            <div className="text-xs font-medium text-[#52635A]">Carbs</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#18241E] tabular-nums">
              {todayTotals.carbsG} g
            </div>
            <div className="text-xs text-[#52635A] mt-0.5 tabular-nums">
              Goal ~{profile.dailyCarbsGoal} g
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#52796F]"
                style={{ width: `${carbsPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5">
            <div className="text-xs font-medium text-[#52635A]">Total Fat</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#18241E] tabular-nums">
              {todayTotals.fatG} g
            </div>
            <div className="text-xs text-[#52635A] mt-0.5 tabular-nums">
              Goal ~{profile.dailyFatGoal} g
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C58B3A]"
                style={{ width: `${fatPct}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5">
            <div className="text-xs font-medium text-[#52635A]">Sugar</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#18241E] tabular-nums">
              {todayTotals.sugarG} g
            </div>
            <div className="text-xs text-[#52635A] mt-0.5">Naturally &amp; added</div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#749C8C]"
                style={{ width: `${Math.min(100, Math.round((todayTotals.sugarG / 35) * 100))}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5">
            <div className="text-xs font-medium text-[#52635A]">Fiber</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#18241E] tabular-nums">
              {todayTotals.fiberG} g
            </div>
            <div className="text-xs text-[#52635A] mt-0.5 tabular-nums">
              Goal ~{profile.dailyFiberGoal} g
            </div>
            <div className="mt-3 h-1.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1B4332]"
                style={{ width: `${fiberPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Recent Meals */}
      <section aria-label="Recent meals" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#18241E]">Recent Meals</h2>
            <p className="text-sm text-[#52635A]">Your latest analyzed plates saved locally</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('journal')}
            className="text-sm font-semibold text-[#1B4332] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Open Meal Journal</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {recentMeals.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-8 text-center">
            <Utensils className="w-8 h-8 text-[#52796F] mx-auto mb-3" aria-hidden="true" />
            <h3 className="text-base font-semibold text-[#18241E]">No saved meals yet</h3>
            <p className="text-sm text-[#52635A] mt-1">
              Scan your first plate to see calories, macros, and meal balance here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="mt-4 px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] transition-colors cursor-pointer"
            >
              Scan My Meal
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentMeals.slice(0, 3).map((meal) => {
              const scannedLabel = new Date(meal.scannedAt).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              });

              return (
                <article
                  key={meal.id}
                  className="bg-white rounded-2xl border border-[#D9E6DC] overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-[#E7F1EA] overflow-hidden">
                    {meal.imageUrl ? (
                      <img
                        src={meal.imageUrl}
                        alt={meal.mealName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#52796F]">
                        <Utensils className="w-8 h-8" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs text-[#52635A] flex items-center gap-1.5">
                        <span>{meal.mealCategory}</span>
                        <span aria-hidden="true">·</span>
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{scannedLabel}</span>
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-[#18241E]">{meal.mealName}</h3>
                      <div className="mt-2 flex items-baseline gap-3 text-sm tabular-nums">
                        <span className="font-mono font-bold text-[#1B4332]">
                          {meal.totals.calories} kcal
                        </span>
                        <span className="text-[#52635A]">
                          {meal.totals.proteinG} g protein · {meal.items.length} items
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectSavedMeal(meal)}
                      className="mt-4 w-full py-2.5 px-4 rounded-xl bg-[#F1F7F2] border border-[#D9E6DC] text-[#1B4332] text-sm font-semibold hover:bg-[#E7F1EA] transition-colors cursor-pointer"
                    >
                      View Nutrition
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
