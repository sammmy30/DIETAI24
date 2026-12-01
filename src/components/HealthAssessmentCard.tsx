import { AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import type { HealthLabel, OverallMealAssessment } from '../types/nutrition';

interface HealthAssessmentCardProps {
  assessment: OverallMealAssessment;
}

export function getHealthStyle(label: HealthLabel) {
  switch (label) {
    case 'Generally nutrient-rich':
      return {
        surface: 'bg-[#E7F1EA] border-[#B7D6C2] text-[#143326]',
        icon: CheckCircle2,
      };
    case 'Balanced choice':
      return {
        surface: 'bg-[#F1F7F2] border-[#D9E6DC] text-[#1B4332]',
        icon: CheckCircle2,
      };
    case 'Enjoy in moderation':
      return {
        surface: 'bg-[#FEF7EC] border-[#F0D9B5] text-[#6E450A]',
        icon: Info,
      };
    case 'High in added sugar':
    case 'High in sodium':
    case 'High in saturated fat':
    case 'Low in fiber':
      return {
        surface: 'bg-[#FDF4ED] border-[#ECCBB3] text-[#7A3A14]',
        icon: AlertCircle,
      };
  }
}

export function HealthAssessmentCard({ assessment }: HealthAssessmentCardProps) {
  const style = getHealthStyle(assessment.label);
  const Icon = style.icon;

  return (
    <section
      aria-label="Meal nutritional assessment"
      className="bg-white rounded-2xl border border-[#D9E6DC] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <p className="text-sm font-medium text-[#52796F]">Healthy or Not? — Meal Balance</p>
          <h3 className="text-xl font-bold text-[#18241E] mt-1">{assessment.label}</h3>
        </div>
        <div
          className={`px-3.5 py-2 rounded-xl border text-sm font-semibold flex items-center gap-2 ${style.surface}`}
        >
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="whitespace-nowrap">{assessment.label}</span>
        </div>
      </div>

      <p className="text-[15px] text-[#18241E] leading-relaxed">{assessment.explanation}</p>

      {assessment.highlights.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#6E450A]">
          <span className="font-medium">Things to keep in mind:</span>
          <span>{assessment.highlights.join(' · ')}</span>
        </div>
      )}

      <div className="mt-5 pt-4 border-t border-[#E6EFE8]">
        <h4 className="text-sm font-semibold text-[#1B4332] flex items-center gap-2 mb-2.5">
          <Sparkles className="w-4 h-4 text-[#52796F]" aria-hidden="true" />
          <span>Ways to balance this meal</span>
        </h4>
        <ul className="space-y-2">
          {assessment.suggestions.map((tip, idx) => (
            <li key={idx} className="text-sm text-[#35463E] leading-relaxed flex items-start gap-2.5">
              <span className="text-[#52796F] font-semibold mt-0.5" aria-hidden="true">
                •
              </span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 pt-3 border-t border-[#F0F4F1] text-xs text-[#52635A]">
        {assessment.guidanceNote}
      </p>
    </section>
  );
}
