import { INDIAN_FOODS } from '../data/indianFoods';
import type {
  DetectedFoodItem,
  FoodDatabaseEntry,
  HealthLabel,
  ItemHealthAssessment,
  MealTotals,
  OverallMealAssessment,
  PortionNutrition,
  RecommendationItem,
} from '../types/nutrition';

const round1 = (value: number): number => Math.round(value * 10) / 10;

export function calculatePortionNutrition(
  food: FoodDatabaseEntry,
  grams: number,
): PortionNutrition {
  const safeGrams = Math.max(0, Number.isFinite(grams) ? grams : 0);
  const scale = (per100: number): number => (per100 * safeGrams) / 100;

  return {
    weightG: Math.round(safeGrams),
    calories: Math.round(scale(food.caloriesPer100g)),
    proteinG: round1(scale(food.proteinPer100g)),
    carbsG: round1(scale(food.carbsPer100g)),
    fatG: round1(scale(food.fatPer100g)),
    saturatedFatG:
      food.saturatedFatPer100g !== null ? round1(scale(food.saturatedFatPer100g)) : null,
    sugarG: food.sugarPer100g !== null ? round1(scale(food.sugarPer100g)) : null,
    fiberG: food.fiberPer100g !== null ? round1(scale(food.fiberPer100g)) : null,
    sodiumMg:
      food.sodiumMgPer100g !== null ? Math.round(scale(food.sodiumMgPer100g)) : null,
  };
}

export function assessFoodItem(
  food: FoodDatabaseEntry,
  portion: PortionNutrition,
): ItemHealthAssessment {
  const flags: HealthLabel[] = [];

  if (portion.sugarG !== null && portion.sugarG >= 12) {
    flags.push('High in added sugar');
  }
  if (
    portion.sodiumMg !== null &&
    portion.sodiumMg >= 450 &&
    (food.measurementType === 'database-measured' || food.id === 'mango-pickle')
  ) {
    flags.push('High in sodium');
  }
  if (portion.saturatedFatG !== null && portion.saturatedFatG >= 5) {
    flags.push('High in saturated fat');
  }
  if (
    portion.fiberG !== null &&
    portion.fiberG < 1.2 &&
    portion.calories >= 120 &&
    food.category !== 'Dairy' &&
    food.category !== 'Non-vegetarian foods'
  ) {
    flags.push('Low in fiber');
  }

  let label: HealthLabel;
  let explanation: string;

  if (
    flags.includes('High in added sugar') ||
    flags.includes('High in saturated fat') ||
    flags.includes('High in sodium')
  ) {
    label = flags[0];
    if (label === 'High in added sugar') {
      explanation = `This ${portion.weightG} g serving contributes about ${portion.sugarG} g of sugar. Pair with protein or enjoy as an occasional treat.`;
    } else if (label === 'High in sodium') {
      explanation = `This ${portion.weightG} g serving has roughly ${portion.sodiumMg} mg of sodium. Balancing with fresh vegetables or plain curd helps moderate overall salt intake.`;
    } else {
      explanation = `This ${portion.weightG} g serving contains around ${portion.saturatedFatG} g saturated fat. Pairing with steamed grains or salad keeps the plate balanced.`;
    }
  } else if (
    (portion.proteinG >= 6 || (portion.fiberG !== null && portion.fiberG >= 3.2)) &&
    portion.calories <= 280
  ) {
    label = 'Generally nutrient-rich';
    explanation = `Offers meaningful ${portion.proteinG >= 6 ? 'protein' : 'dietary fiber'} (${portion.proteinG} g protein${portion.fiberG !== null ? `, ${portion.fiberG} g fiber` : ''}) relative to its calorie contribution.`;
  } else if (flags.includes('Low in fiber') && portion.fatG >= 10) {
    label = 'Enjoy in moderation';
    explanation = `Calorie-dense at ${portion.calories} kcal with limited fiber (${portion.fiberG ?? 0} g). Works best alongside high-fiber lentils or vegetables.`;
  } else if (flags.includes('Low in fiber')) {
    label = 'Low in fiber';
    explanation = `Provides steady energy (${portion.carbsG} g carbs) with ${portion.fiberG} g fiber. Pairing with dal, sambar, or vegetables adds fiber and satiety.`;
  } else {
    label = 'Balanced choice';
    explanation = `Moderate energy (${portion.calories} kcal) with balanced macronutrients for a typical ${portion.weightG} g serving.`;
  }

  return {
    label,
    secondaryFlags: flags.filter((f) => f !== label),
    explanation,
  };
}

export function calculateMealTotals(items: DetectedFoodItem[]): MealTotals {
  let totalWeightG = 0;
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  let satFatSum = 0;
  let hasSatFat = false;
  let sugarSum = 0;
  let hasSugar = false;
  let fiberSum = 0;
  let hasFiber = false;
  let sodiumSum = 0;
  let hasSodium = false;
  let hasMissingSodium = false;
  const missingSet = new Set<string>();

  for (const item of items) {
    const n = item.nutrition;
    totalWeightG += n.weightG;
    calories += n.calories;
    proteinG += n.proteinG;
    carbsG += n.carbsG;
    fatG += n.fatG;

    if (n.saturatedFatG !== null) {
      satFatSum += n.saturatedFatG;
      hasSatFat = true;
    } else {
      missingSet.add('Saturated fat');
    }

    if (n.sugarG !== null) {
      sugarSum += n.sugarG;
      hasSugar = true;
    } else {
      missingSet.add('Sugar');
    }

    if (n.fiberG !== null) {
      fiberSum += n.fiberG;
      hasFiber = true;
    } else {
      missingSet.add('Dietary fiber');
    }

    if (n.sodiumMg !== null) {
      sodiumSum += n.sodiumMg;
      hasSodium = true;
    } else {
      hasMissingSodium = true;
      missingSet.add('Sodium');
    }
  }

  return {
    totalWeightG: Math.round(totalWeightG),
    calories: Math.round(calories),
    proteinG: round1(proteinG),
    carbsG: round1(carbsG),
    fatG: round1(fatG),
    saturatedFatG: hasSatFat ? round1(satFatSum) : null,
    sugarG: hasSugar ? round1(sugarSum) : null,
    fiberG: hasFiber ? round1(fiberSum) : null,
    sodiumMg: hasSodium && !hasMissingSodium ? Math.round(sodiumSum) : null,
    missingNutrients: Array.from(missingSet),
  };
}

export function calculateMacroPercentages(
  totals: Pick<MealTotals, 'proteinG' | 'carbsG' | 'fatG'>,
): { proteinPct: number; carbsPct: number; fatPct: number } {
  const proteinKcal = Math.max(0, totals.proteinG) * 4;
  const carbsKcal = Math.max(0, totals.carbsG) * 4;
  const fatKcal = Math.max(0, totals.fatG) * 9;
  const totalMacroKcal = proteinKcal + carbsKcal + fatKcal;

  if (totalMacroKcal <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  }

  const raw = [
    { key: 'protein' as const, val: (proteinKcal / totalMacroKcal) * 100 },
    { key: 'carbs' as const, val: (carbsKcal / totalMacroKcal) * 100 },
    { key: 'fat' as const, val: (fatKcal / totalMacroKcal) * 100 },
  ];

  const rounded = {
    protein: Math.round(raw[0].val),
    carbs: Math.round(raw[1].val),
    fat: Math.round(raw[2].val),
  };

  const diff = 100 - (rounded.protein + rounded.carbs + rounded.fat);
  if (diff !== 0) {
    const largest = [...raw].sort((a, b) => b.val - a.val)[0].key;
    rounded[largest] = Math.max(0, rounded[largest] + diff);
  }

  return {
    proteinPct: rounded.protein,
    carbsPct: rounded.carbs,
    fatPct: rounded.fat,
  };
}

export function assessCompleteMeal(
  items: DetectedFoodItem[],
  totals: MealTotals,
): OverallMealAssessment {
  const guidanceNote =
    'General nutritional guidance based on estimated portions and IFCT/ICMR reference values—not medical advice.';

  if (items.length === 0) {
    return {
      label: 'Balanced choice',
      highlights: [],
      explanation: 'Add or detect at least one food item to review the meal nutrition balance.',
      suggestions: ['Upload a clear top-down photo or add items manually to begin.'],
      guidanceNote,
    };
  }

  const categories = new Set(items.map((item) => item.category));
  const highlights: HealthLabel[] = [];
  const suggestions: string[] = [];

  const hasProteinSource = totals.proteinG >= 14;
  const hasGoodFiber = totals.fiberG !== null && totals.fiberG >= 6;
  const lowFiber = totals.fiberG !== null && totals.fiberG < 4 && totals.calories >= 250;
  const highSugar = totals.sugarG !== null && totals.sugarG >= 18;
  const highSodium = totals.sodiumMg !== null && totals.sodiumMg >= 1100;
  const highSatFat = totals.saturatedFatG !== null && totals.saturatedFatG >= 12;

  if (highSugar) highlights.push('High in added sugar');
  if (highSodium) highlights.push('High in sodium');
  if (highSatFat) highlights.push('High in saturated fat');
  if (lowFiber) highlights.push('Low in fiber');

  const hasVegetablesOrFruit =
    categories.has('Vegetables') ||
    categories.has('Fruits') ||
    items.some((i) =>
      ['sambar', 'vegetable-curry', 'bhindi-sabzi', 'aloo-gobi'].includes(i.foodId ?? ''),
    );

  if (!hasVegetablesOrFruit) {
    suggestions.push(
      'Adding a katori of cucumber salad, sabzi, or a fresh fruit would boost fiber and micronutrient variety.',
    );
  }
  if (!hasProteinSource) {
    suggestions.push(
      'Including dal, curd, paneer, or an egg/lean protein serving can improve protein satiety.',
    );
  }
  if (lowFiber && hasVegetablesOrFruit) {
    suggestions.push(
      'Swapping part of refined grains for whole-wheat chapati or extra lentils raises dietary fiber.',
    );
  }
  if (highSodium) {
    suggestions.push(
      'This meal is relatively high in sodium; pairing with plain curd or unsalted salad helps balance salt intake.',
    );
  }
  if (highSugar) {
    suggestions.push(
      'Keep dessert portions small and pair sweet items with fiber-rich foods to steady energy release.',
    );
  }
  if (suggestions.length === 0) {
    suggestions.push(
      'Good mix of food groups and fiber—stay hydrated with water or lightly spiced buttermilk.',
    );
  }

  let label: HealthLabel;
  let explanation: string;

  if (hasProteinSource && hasGoodFiber && !highSugar && !highSodium && !highSatFat && categories.size >= 2) {
    label = 'Generally nutrient-rich';
    explanation = `Your plate combines ${categories.size} food groups with ${totals.proteinG} g protein and ${totals.fiberG} g dietary fiber, keeping sugar and saturated fat moderate.`;
  } else if (highSugar || highSatFat || highSodium) {
    label = 'Enjoy in moderation';
    explanation = `Your meal provides ${totals.calories} kcal across ${items.length} item${items.length > 1 ? 's' : ''}, with elevated ${highlights
      .map((h) => h.toLowerCase().replace('high in ', ''))
      .join(' and ')} for the combined portions.`;
  } else if (lowFiber) {
    label = 'Low in fiber';
    explanation = `Your meal delivers ${totals.carbsG} g carbohydrates and ${totals.proteinG} g protein, while total fiber (${totals.fiberG ?? 0} g) is on the lower side.`;
  } else {
    label = 'Balanced choice';
    explanation = `Your meal provides ${totals.calories} kcal, ${totals.proteinG} g protein, and ${totals.carbsG} g carbohydrates across ${items.length} item${items.length > 1 ? 's' : ''}.`;
  }

  return {
    label,
    highlights,
    explanation,
    suggestions,
    guidanceNote,
  };
}

export function matchFoodByName(
  query: string,
  foods: FoodDatabaseEntry[] = INDIAN_FOODS,
): FoodDatabaseEntry | null {
  const normalized = query
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ');
  if (!normalized || normalized.length < 2) return null;

  const exact = foods.find(
    (f) =>
      f.name.toLowerCase() === normalized ||
      f.id.toLowerCase() === normalized ||
      f.aliases.some((a) => a.toLowerCase() === normalized),
  );
  if (exact) return exact;

  const queryTokens = new Set(normalized.split(' ').filter((w) => w.length >= 2));
  let bestFood: FoodDatabaseEntry | null = null;
  let bestScore = 0;

  for (const f of foods) {
    const candidates = [f.name.toLowerCase(), ...f.aliases.map((a) => a.toLowerCase())];
    for (const candidate of candidates) {
      let score = 0;
      const candidateTokens = candidate.split(' ').filter((w) => w.length >= 2);
      const allCandidateTokensInQuery =
        candidateTokens.length > 0 && candidateTokens.every((t) => queryTokens.has(t));
      const allQueryTokensInCandidate =
        queryTokens.size > 0 && Array.from(queryTokens).every((t) => candidateTokens.includes(t));

      if (allCandidateTokensInQuery && candidate.length >= 3) {
        score = 80 + candidate.length;
      } else if (allQueryTokensInCandidate && normalized.length >= 3) {
        score = 60 + normalized.length;
      } else if (
        normalized.length >= 4 &&
        (candidate.includes(normalized) || normalized.includes(candidate)) &&
        candidate.length >= 4
      ) {
        score = 20 + Math.min(candidate.length, normalized.length);
      }

      if (score > bestScore) {
        bestScore = score;
        bestFood = f;
      }
    }
  }

  return bestScore >= 24 ? bestFood : null;
}

export function generateRecommendations(
  foods: FoodDatabaseEntry[],
  preference: 'veg' | 'non-veg' | 'both',
): RecommendationItem[] {
  const filtered = foods.filter((food) => {
    if (preference === 'veg') return food.dietaryType === 'veg';
    if (preference === 'non-veg') return food.dietaryType === 'non-veg';
    return true;
  });

  const scored = filtered
    .filter((f) => f.category !== 'Desserts' && f.id !== 'mango-pickle')
    .map((food) => {
      const portion = calculatePortionNutrition(food, food.defaultPortionG);
      const fiberVal = portion.fiberG ?? 0;
      const sugarVal = portion.sugarG ?? 0;
      const satVal = portion.saturatedFatG ?? 0;

      // Nutrient balance score from real DB figures: reward protein + fiber, penalize excess sugar/sat fat
      const score =
        portion.proteinG * 2.4 +
        fiberVal * 2.2 -
        sugarVal * 0.6 -
        satVal * 0.8 +
        (food.category === 'Curries' || food.category === 'Breakfast' || food.category === 'Fruits'
          ? 3
          : 0);

      let reason: string;
      if (portion.proteinG >= 10 && fiberVal >= 2) {
        reason = `Provides ${portion.proteinG} g protein and ${fiberVal} g fiber in a ${food.portionLabel} (${portion.weightG} g).`;
      } else if (fiberVal >= 4) {
        reason = `Rich in dietary fiber (${fiberVal} g) while staying around ${portion.calories} kcal per ${food.portionLabel}.`;
      } else if (portion.proteinG >= 8) {
        reason = `Strong protein option (${portion.proteinG} g) to balance grain-heavy Indian meals.`;
      } else {
        reason = `Light, balanced ${food.category.toLowerCase()} option with ${portion.calories} kcal per ${food.portionLabel}.`;
      }

      return {
        score,
        item: {
          food,
          suggestedGrams: food.defaultPortionG,
          nutrition: portion,
          reason,
        },
      };
    })
    .sort((a, b) => b.score - a.score);

  // Pick diverse categories up to 6 items
  const picked: RecommendationItem[] = [];
  const usedCategories = new Set<string>();
  for (const entry of scored) {
    if (picked.length >= 6) break;
    if (!usedCategories.has(entry.item.food.category) || picked.length >= 4) {
      picked.push(entry.item);
      usedCategories.add(entry.item.food.category);
    }
  }

  return picked;
}

export function buildDetectedItemFromFood(
  food: FoodDatabaseEntry,
  grams: number,
  options?: {
    detectionId?: string;
    detectedLabel?: string;
    confidence?: number;
    uncertain?: boolean;
    uncertaintyNote?: string;
    bbox?: { x: number; y: number; width: number; height: number };
    portionEstimateNote?: string;
  },
): DetectedFoodItem {
  const nutrition = calculatePortionNutrition(food, grams);
  const health = assessFoodItem(food, nutrition);

  return {
    detectionId: options?.detectionId ?? `item-${food.id}-${Math.random().toString(36).slice(2, 7)}`,
    detectedLabel: options?.detectedLabel ?? food.name,
    foodId: food.id,
    foodName: food.name,
    category: food.category,
    confidence: options?.confidence ?? 1.0,
    uncertain: options?.uncertain ?? false,
    uncertaintyNote: options?.uncertaintyNote,
    portionEstimateNote:
      options?.portionEstimateNote ??
      `Approximate visual estimate (~${Math.round(grams)} g; ${food.portionLabel})`,
    estimatedGrams: Math.round(grams),
    bbox: options?.bbox ?? { x: 10, y: 10, width: 30, height: 30 },
    nutrition,
    per100g: food,
    health,
  };
}
