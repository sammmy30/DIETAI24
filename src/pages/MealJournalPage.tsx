import { Calendar, ChevronDown, ChevronUp, Trash2, Utensils } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { MealSlot, SavedMeal } from '../types/nutrition';

interface MealJournalPageProps {
  meals: SavedMeal[];
  initialExpandedMealId?: string | null;
  onDeleteMeal: (mealId: string) => Promise<void>;
  onGoToScanner: () => void;
}

const SLOTS: Array<'All' | MealSlot> = [
  'All',
  'Breakfast',
  'Lunch',
  'Evening snacks',
  'Dinner',
];

export function MealJournalPage({
  meals,
  initialExpandedMealId,
  onDeleteMeal,
  onGoToScanner,
}: MealJournalPageProps) {
  const [slotFilter, setSlotFilter] = useState<'All' | MealSlot>('All');
  const [expandedId, setExpandedId] = useState<string | null>(
    initialExpandedMealId ?? meals[0]?.id ?? null,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (initialExpandedMealId) {
      setExpandedId(initialExpandedMealId);
    }
  }, [initialExpandedMealId]);

  const filteredMeals = useMemo(() => {
    if (slotFilter === 'All') return meals;
    return meals.filter((m) => m.mealCategory === slotFilter);
  }, [meals, slotFilter]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayTotals = useMemo(() => {
    return meals
      .filter((m) => m.scannedAt.slice(0, 10) === todayKey)
      .reduce(
        (acc, m) => ({
          calories: acc.calories + m.totals.calories,
          proteinG: Math.round((acc.proteinG + m.totals.proteinG) * 10) / 10,
          carbsG: Math.round((acc.carbsG + m.totals.carbsG) * 10) / 10,
          fatG: Math.round((acc.fatG + m.totals.fatG) * 10) / 10,
          fiberG: Math.round((acc.fiberG + (m.totals.fiberG ?? 0)) * 10) / 10,
        }),
        { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 },
      );
  }, [meals, todayKey]);

  const handleDelete = async (mealId: string) => {
    setDeletingId(mealId);
    try {
      await onDeleteMeal(mealId);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#52796F]">Saved Meal History</p>
          <h1 className="font-display text-3xl font-extrabold text-[#18241E] mt-1">
            Meal Journal
          </h1>
          <p className="text-sm text-[#52635A] mt-1">
            Review past scanned meals, item portions, and daily nutrition totals stored in SQLite.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToScanner}
          className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] transition-colors cursor-pointer"
        >
          Scan Another Meal
        </button>
      </div>

      {/* Today's Totals Summary Bar */}
      <section
        aria-label="Today's journal nutrition totals"
        className="bg-white rounded-2xl border border-[#D9E6DC] p-5 grid grid-cols-2 sm:grid-cols-5 gap-4"
      >
        <div>
          <div className="text-xs text-[#52635A]">Today&apos;s Calories</div>
          <div className="font-display text-2xl font-extrabold text-[#1B4332] tabular-nums">
            {todayTotals.calories} kcal
          </div>
        </div>
        <div>
          <div className="text-xs text-[#52635A]">Protein</div>
          <div className="font-mono text-lg font-bold text-[#18241E] tabular-nums">
            {todayTotals.proteinG} g
          </div>
        </div>
        <div>
          <div className="text-xs text-[#52635A]">Carbohydrates</div>
          <div className="font-mono text-lg font-bold text-[#18241E] tabular-nums">
            {todayTotals.carbsG} g
          </div>
        </div>
        <div>
          <div className="text-xs text-[#52635A]">Fat</div>
          <div className="font-mono text-lg font-bold text-[#18241E] tabular-nums">
            {todayTotals.fatG} g
          </div>
        </div>
        <div>
          <div className="text-xs text-[#52635A]">Fiber</div>
          <div className="font-mono text-lg font-bold text-[#18241E] tabular-nums">
            {todayTotals.fiberG} g
          </div>
        </div>
      </section>

      {/* Meal Slot Filters */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Meal category filter">
        {SLOTS.map((slot) => {
          const active = slotFilter === slot;
          return (
            <button
              key={slot}
              type="button"
              onClick={() => setSlotFilter(slot)}
              className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#1B4332] text-white'
                  : 'bg-white border border-[#D9E6DC] text-[#35463E] hover:bg-[#F1F7F2]'
              }`}
            >
              {slot}
            </button>
          );
        })}
      </div>

      {/* Saved Meals List */}
      {filteredMeals.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#D9E6DC] p-10 text-center">
          <Utensils className="w-8 h-8 text-[#52796F] mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#18241E]">No saved meals in this view</h2>
          <p className="text-sm text-[#52635A] mt-1">
            Scan a meal and click &ldquo;Save Meal&rdquo; to keep it in your journal.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMeals.map((meal) => {
            const isExpanded = expandedId === meal.id;
            const dateLabel = new Date(meal.scannedAt).toLocaleString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });

            return (
              <article
                key={meal.id}
                className="bg-white rounded-2xl border border-[#D9E6DC] overflow-hidden"
              >
                <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={meal.imageUrl}
                      alt={meal.mealName}
                      referrerPolicy="no-referrer"
                      className="w-20 h-16 rounded-xl object-cover shrink-0 bg-[#E7F1EA]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs text-[#52796F] flex items-center gap-1.5">
                        <span className="font-semibold">{meal.mealCategory}</span>
                        <span aria-hidden="true">·</span>
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{dateLabel}</span>
                      </div>
                      <h2 className="text-lg font-bold text-[#18241E] truncate mt-0.5">
                        {meal.mealName}
                      </h2>
                      <div className="text-sm text-[#52635A] tabular-nums mt-0.5">
                        <strong className="text-[#1B4332]">{meal.totals.calories} kcal</strong> ·{' '}
                        {meal.totals.proteinG} g protein · {meal.totals.carbsG} g carbs ·{' '}
                        {meal.totals.fatG} g fat · {meal.overallAssessment.label}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : meal.id)}
                      aria-expanded={isExpanded}
                      className="px-4 py-2 min-h-[40px] rounded-xl bg-[#F1F7F2] border border-[#D9E6DC] text-xs font-semibold text-[#1B4332] hover:bg-[#E7F1EA] flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === meal.id}
                      onClick={() => handleDelete(meal.id)}
                      aria-label={`Delete ${meal.mealName}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#D9E6DC] text-[#52635A] hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-3 border-t border-[#E6EFE8] bg-[#FAF8F3] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {meal.items.map((item) => (
                        <div
                          key={item.detectionId}
                          className="bg-white rounded-xl border border-[#D9E6DC] p-3.5 text-sm"
                        >
                          <div className="flex justify-between items-baseline gap-2">
                            <span className="font-bold text-[#18241E]">{item.foodName}</span>
                            <span className="font-mono text-xs text-[#52635A] tabular-nums">
                              ~{item.estimatedGrams} g
                            </span>
                          </div>
                          <div className="mt-1.5 text-xs text-[#52635A] tabular-nums">
                            {item.nutrition.calories} kcal · P {item.nutrition.proteinG}g · C{' '}
                            {item.nutrition.carbsG}g · F {item.nutrition.fatG}g
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-xs text-[#35463E]">
                      <strong className="text-[#1B4332]">Meal Assessment:</strong>{' '}
                      {meal.overallAssessment.explanation}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
