import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { UserProfile } from '../types/nutrition';

interface AnalyticsPageProps {
  profile: UserProfile;
  todayTotals: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    sugarG: number;
    fiberG: number;
  };
  weeklyCalories: Array<{ date: string; label: string; calories: number; mealCount: number }>;
  onSaveProfile: (patch: Partial<UserProfile>) => Promise<void>;
}

export function AnalyticsPage({
  profile,
  todayTotals,
  weeklyCalories,
  onSaveProfile,
}: AnalyticsPageProps) {
  const [goalInput, setGoalInput] = useState(String(profile.dailyCalorieGoal));
  const [savingGoal, setSavingGoal] = useState(false);

  const handleGoalSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(goalInput);
    if (!Number.isFinite(num) || num < 800 || num > 5000) return;
    setSavingGoal(true);
    try {
      await onSaveProfile({ dailyCalorieGoal: Math.round(num) });
    } finally {
      setSavingGoal(false);
    }
  };

  const progressRows = [
    { label: 'Daily Calories', current: todayTotals.calories, goal: profile.dailyCalorieGoal, unit: 'kcal' },
    { label: 'Protein', current: todayTotals.proteinG, goal: profile.dailyProteinGoal, unit: 'g' },
    { label: 'Carbohydrates', current: todayTotals.carbsG, goal: profile.dailyCarbsGoal, unit: 'g' },
    { label: 'Total Fat', current: todayTotals.fatG, goal: profile.dailyFatGoal, unit: 'g' },
    { label: 'Dietary Fiber', current: todayTotals.fiberG, goal: profile.dailyFiberGoal, unit: 'g' },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#52796F]">Daily &amp; Weekly Overview</p>
          <h1 className="font-display text-3xl font-extrabold text-[#18241E] mt-1">
            Nutrition Analytics
          </h1>
          <p className="text-sm text-[#52635A] mt-1">
            Daily targets are general reference estimates or your own chosen goals—not medical
            prescriptions.
          </p>
        </div>

        <form onSubmit={handleGoalSave} className="flex items-end gap-2 bg-white border border-[#D9E6DC] rounded-2xl p-3">
          <div>
            <label htmlFor="daily-kcal-goal" className="block text-xs font-medium text-[#52635A]">
              Your Daily Calorie Goal (kcal)
            </label>
            <input
              id="daily-kcal-goal"
              type="number"
              min={800}
              max={5000}
              step={50}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="mt-1 w-32 h-9 px-3 rounded-lg border border-[#D9E6DC] bg-[#FAF8F3] font-mono text-sm tabular-nums"
            />
          </div>
          <button
            type="submit"
            disabled={savingGoal}
            className="h-9 px-4 rounded-lg bg-[#1B4332] text-white text-xs font-semibold hover:bg-[#143326] cursor-pointer"
          >
            Update
          </button>
        </form>
      </div>

      {/* Daily Progress Bars */}
      <section className="bg-white rounded-2xl border border-[#D9E6DC] p-6 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-[#18241E]">Today&apos;s Daily Progress</h2>
          <span className="text-xs text-[#52635A] tabular-nums">
            Sugar today: {todayTotals.sugarG} g
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          {progressRows.map((row) => {
            const pct = Math.min(100, Math.round((row.current / row.goal) * 100));
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex justify-between text-sm tabular-nums">
                  <span className="font-medium text-[#18241E]">{row.label}</span>
                  <span className="font-mono text-[#52635A]">
                    <strong className="text-[#1B4332]">{row.current}</strong> / {row.goal} {row.unit}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#E7F1EA] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1B4332]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Weekly Calories Chart */}
      <section className="bg-white rounded-2xl border border-[#D9E6DC] p-6">
        <h2 className="text-lg font-bold text-[#18241E]">Weekly Calorie Intake</h2>
        <p className="text-xs text-[#52635A] mt-0.5">Last 7 days from saved meals</p>
        <div className="h-64 mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyCalories}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6EFE8" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#52635A', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#52635A', fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(val) => [`${val ?? 0} kcal`, 'Calories']}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #D9E6DC',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="calories" fill="#1B4332" radius={[8, 8, 0, 0]} maxBarSize={44} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
