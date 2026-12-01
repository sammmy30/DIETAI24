export type FoodCategory =
  | 'Breakfast'
  | 'Rice dishes'
  | 'Breads'
  | 'Curries'
  | 'Vegetables'
  | 'Fruits'
  | 'Snacks'
  | 'Dairy'
  | 'Desserts'
  | 'Non-vegetarian foods';

export type DietaryType = 'veg' | 'non-veg';

export type MealSlot = 'Breakfast' | 'Lunch' | 'Evening snacks' | 'Dinner';

export type HealthLabel =
  | 'Generally nutrient-rich'
  | 'Balanced choice'
  | 'Enjoy in moderation'
  | 'High in added sugar'
  | 'High in sodium'
  | 'High in saturated fat'
  | 'Low in fiber';

export interface FoodDatabaseEntry {
  id: string;
  name: string;
  aliases: string[];
  category: FoodCategory;
  dietaryType: DietaryType;
  defaultPortionG: number;
  portionLabel: string;
  source: string;
  measurementType: 'database-measured' | 'recipe-estimate';
  caloriesPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  saturatedFatPer100g: number | null;
  sugarPer100g: number | null;
  fiberPer100g: number | null;
  sodiumMgPer100g: number | null;
  imageUrl?: string;
}

export interface PortionNutrition {
  weightG: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  saturatedFatG: number | null;
  sugarG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
}

export interface BoundingBox {
  /** Normalized 0..100 percentages relative to image frame */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ItemHealthAssessment {
  label: HealthLabel;
  secondaryFlags: HealthLabel[];
  explanation: string;
}

export interface DetectedFoodItem {
  detectionId: string;
  detectedLabel: string;
  foodId: string | null;
  foodName: string;
  category: FoodCategory;
  confidence: number;
  uncertain: boolean;
  uncertaintyNote?: string;
  portionEstimateNote: string;
  estimatedGrams: number;
  bbox: BoundingBox;
  nutrition: PortionNutrition;
  per100g: FoodDatabaseEntry | null;
  health: ItemHealthAssessment;
}

export interface MealTotals {
  totalWeightG: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  saturatedFatG: number | null;
  sugarG: number | null;
  fiberG: number | null;
  sodiumMg: number | null;
  missingNutrients: string[];
}

export interface OverallMealAssessment {
  label: HealthLabel;
  highlights: HealthLabel[];
  explanation: string;
  suggestions: string[];
  guidanceNote: string;
}

export interface MealAnalysisResponse {
  analysisId: string;
  mode: 'live-vision' | 'demo-preset';
  engineLabel: string;
  mealTitle?: string;
  mealDescription?: string;
  imageWidth: number;
  imageHeight: number;
  items: DetectedFoodItem[];
  totals: MealTotals;
  overallAssessment: OverallMealAssessment;
  noFoodDetected?: boolean;
  message?: string;
}

export interface SavedMeal {
  id: string;
  mealName: string;
  mealCategory: MealSlot;
  imageUrl: string;
  scannedAt: string;
  mode: 'live-vision' | 'demo-preset' | 'manual';
  items: DetectedFoodItem[];
  totals: MealTotals;
  overallAssessment: OverallMealAssessment;
}

export interface UserProfile {
  name: string;
  age: number | null;
  dietPreference: 'veg' | 'non-veg' | 'both';
  dailyCalorieGoal: number;
  dailyProteinGoal: number;
  dailyCarbsGoal: number;
  dailyFatGoal: number;
  dailyFiberGoal: number;
  skippedProfile: boolean;
}

export interface RecommendationItem {
  food: FoodDatabaseEntry;
  suggestedGrams: number;
  nutrition: PortionNutrition;
  reason: string;
}

export interface BackendHealthStatus {
  status: 'ok';
  database: 'sqlite';
  mode: 'live-vision-pipeline' | 'demo-mode';
  yoloWeightsLoaded: boolean;
  mobilenetWeightsLoaded: boolean;
  visionFallbackActive: boolean;
  foodsCount: number;
  message: string;
}
