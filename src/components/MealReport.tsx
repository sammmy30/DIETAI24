import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { calculateMacroPercentages } from '../lib/nutritionEngine';
import type { MealTotals, OverallMealAssessment } from '../types/nutrition';
import { HealthAssessmentCard } from './HealthAssessmentCard';

interface MealReportProps {
  mealTitle: string;
  mealDescription: string;
  totals: MealTotals;
  overallAssessment: OverallMealAssessment;
}

const MACRO_COLORS = ['#1B4332', '#52796F', '#C58B3A'];

export function MealReport({
  mealTitle,
  mealDescription,
  totals,
  overallAssessment,
}: MealReportProps) {
  const { proteinPct, carbsPct, fatPct } = calculateMacroPercentages(totals);

  const macroChartData = [
    { name: 'Protein', pct: proteinPct, grams: totals.proteinG, value: Math.round(totals.proteinG * 4) },
    { name: 'Carbohydrates', pct: carbsPct, grams: totals.carbsG, value: Math.round(totals.carbsG * 4) },
    { name: 'Fat', pct: fatPct, grams: totals.fatG, value: Math.round(totals.fatG * 9) },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Clean Food Analysis Summary */}
      <section
        aria-label="Food analysis summary"
        className="bg-white rounded-2xl border border-[#D9E6DC] p-6 sm:p-7 space-y-6"
      >
        {/* Food Name + Estimated Quantity */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#52796F]">
              Food Analysis
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#18241E] mt-1 leading-tight">
              {mealTitle || 'Analyzed Meal'}
            </h2>
          </div>

          <div className="shrink-0 rounded-xl bg-[#F1F7F2] border border-[#D9E6DC] px-4 py-2.5 sm:text-right">
            <div className="text-xs font-medium text-[#52635A]">Estimated Quantity</div>
            <div className="font-mono text-xl font-bold text-[#1B4332] tabular-nums">
              ~{totals.totalWeightG} g
            </div>
          </div>
        </div>

        {/* AI-Generated Meal Description */}
        {mealDescription && (
          <p className="text-sm sm:text-[15px] leading-relaxed text-[#35463E] bg-[#FAF8F3] border border-[#E6EFE8] rounded-xl px-4 py-3.5">
            {mealDescription}
          </p>
        )}

        {/* Calories & Macronutrients Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-[#E6EFE8]">
          <div className="rounded-xl bg-[#F1F7F2]/70 border border-[#D9E6DC] p-4">
            <div className="text-xs font-medium text-[#52635A]">Total Calories</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-extrabold text-[#1B4332] tabular-nums">
                {totals.calories}
              </span>
              <span className="text-sm font-medium text-[#52635A]">kcal</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF8F3] border border-[#E6EFE8] p-4">
            <div className="text-xs font-medium text-[#52635A]">Protein</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#18241E] tabular-nums">
              {totals.proteinG} g
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF8F3] border border-[#E6EFE8] p-4">
            <div className="text-xs font-medium text-[#52635A]">Carbohydrates</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#18241E] tabular-nums">
              {totals.carbsG} g
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF8F3] border border-[#E6EFE8] p-4">
            <div className="text-xs font-medium text-[#52635A]">Fat</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#18241E] tabular-nums">
              {totals.fatG} g
            </div>
          </div>
        </div>

        {/* Macronutrient Percentage Split */}
        {macroChartData.length > 0 && (
          <div className="pt-4 border-t border-[#E6EFE8] flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-[#18241E]">Macronutrient Percentage Split</h3>
                <span className="text-xs text-[#52635A]">Share of total macronutrient energy</span>
              </div>

              {/* Clean Proportional Bar */}
              <div
                className="h-3 w-full rounded-full overflow-hidden flex bg-[#E7F1EA]"
                role="img"
                aria-label={`Protein ${proteinPct}%, Carbohydrates ${carbsPct}%, Fat ${fatPct}%`}
              >
                {proteinPct > 0 && (
                  <div
                    className="h-full bg-[#1B4332]"
                    style={{ width: `${proteinPct}%` }}
                  />
                )}
                {carbsPct > 0 && (
                  <div
                    className="h-full bg-[#52796F]"
                    style={{ width: `${carbsPct}%` }}
                  />
                )}
                {fatPct > 0 && (
                  <div
                    className="h-full bg-[#C58B3A]"
                    style={{ width: `${fatPct}%` }}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm pt-1">
                <div className="flex items-center justify-between sm:justify-start gap-2">
                  <span className="flex items-center gap-2 text-[#35463E]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#1B4332]" aria-hidden="true" />
                    <span>Protein</span>
                  </span>
                  <span className="font-mono font-bold text-[#18241E] tabular-nums">
                    {proteinPct}% ({totals.proteinG} g)
                  </span>
                </div>

                <div className="flex items-center justify-between sm:justify-start gap-2">
                  <span className="flex items-center gap-2 text-[#35463E]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#52796F]" aria-hidden="true" />
                    <span>Carbs</span>
                  </span>
                  <span className="font-mono font-bold text-[#18241E] tabular-nums">
                    {carbsPct}% ({totals.carbsG} g)
                  </span>
                </div>

                <div className="flex items-center justify-between sm:justify-start gap-2">
                  <span className="flex items-center gap-2 text-[#35463E]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#C58B3A]" aria-hidden="true" />
                    <span>Fat</span>
                  </span>
                  <span className="font-mono font-bold text-[#18241E] tabular-nums">
                    {fatPct}% ({totals.fatG} g)
                  </span>
                </div>
              </div>
            </div>

            {/* Clean Donut Visual */}
            <div className="w-28 h-28 shrink-0 self-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={macroChartData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={30}
                    outerRadius={48}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {macroChartData.map((_, idx) => (
                      <Cell key={idx} fill={MACRO_COLORS[idx % MACRO_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(_val, _name, item) => {
                      const payload = item?.payload as { pct?: number; grams?: number } | undefined;
                      return [`${payload?.pct ?? 0}% (${payload?.grams ?? 0} g)`, item?.name ?? 'Macro'];
                    }}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #D9E6DC',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* Healthy or Not? Section */}
      <HealthAssessmentCard assessment={overallAssessment} />
    </div>
  );
}
