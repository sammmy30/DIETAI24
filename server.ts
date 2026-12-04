import dotenv from 'dotenv';
dotenv.config();

import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { DEMO_MEAL_PRESETS } from './src/data/demoPresets.ts';
import { INDIAN_FOODS } from './src/data/indianFoods.ts';
import { verifyFirebaseToken } from './src/lib/firebaseAdmin.ts';
import {
  assessCompleteMeal,
  buildDetectedItemFromFood,
  calculateMealTotals,
  generateRecommendations,
  matchFoodByName,
} from './src/lib/nutritionEngine.ts';
import type {
  BackendHealthStatus,
  DetectedFoodItem,
  FoodCategory,
  FoodDatabaseEntry,
  MealAnalysisResponse,
  MealSlot,
  SavedMeal,
  UserProfile,
} from './src/types/nutrition.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3000);
const DB_PATH = path.resolve(__dirname, process.env.SQLITE_DB_PATH ?? 'dietai24.db');
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

// Initialize SQLite Database
const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS foods (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    aliases_json TEXT NOT NULL,
    category TEXT NOT NULL,
    dietary_type TEXT NOT NULL,
    default_portion_g REAL NOT NULL,
    portion_label TEXT NOT NULL,
    source TEXT NOT NULL,
    measurement_type TEXT NOT NULL,
    calories_per_100g REAL NOT NULL,
    protein_per_100g REAL NOT NULL,
    carbs_per_100g REAL NOT NULL,
    fat_per_100g REAL NOT NULL,
    saturated_fat_per_100g REAL,
    sugar_per_100g REAL,
    fiber_per_100g REAL,
    sodium_mg_per_100g REAL,
    image_url TEXT
  );

  CREATE TABLE IF NOT EXISTS meals (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    meal_name TEXT NOT NULL,
    meal_category TEXT NOT NULL,
    image_url TEXT NOT NULL,
    scanned_at TEXT NOT NULL,
    mode TEXT NOT NULL,
    items_json TEXT NOT NULL,
    totals_json TEXT NOT NULL,
    assessment_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    age INTEGER,
    diet_preference TEXT NOT NULL,
    daily_calorie_goal INTEGER NOT NULL,
    daily_protein_goal INTEGER NOT NULL,
    daily_carbs_goal INTEGER NOT NULL,
    daily_fat_goal INTEGER NOT NULL,
    daily_fiber_goal INTEGER NOT NULL,
    skipped_profile INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
`);

// Migrate existing databases safely.
const mealColumns = db.prepare('PRAGMA table_info(meals)').all() as Array<{
  name: string;
}>;

if (!mealColumns.some((column) => column.name === 'user_id')) {
  db.exec('ALTER TABLE meals ADD COLUMN user_id TEXT');
}

function seedFoodsTable() {
  const upsert = db.prepare(`
    INSERT OR REPLACE INTO foods (
      id, name, aliases_json, category, dietary_type, default_portion_g,
      portion_label, source, measurement_type, calories_per_100g,
      protein_per_100g, carbs_per_100g, fat_per_100g,
      saturated_fat_per_100g, sugar_per_100g, fiber_per_100g,
      sodium_mg_per_100g, image_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const food of INDIAN_FOODS) {
    upsert.run(
      food.id,
      food.name,
      JSON.stringify(food.aliases),
      food.category,
      food.dietaryType,
      food.defaultPortionG,
      food.portionLabel,
      food.source,
      food.measurementType,
      food.caloriesPer100g,
      food.proteinPer100g,
      food.carbsPer100g,
      food.fatPer100g,
      food.saturatedFatPer100g,
      food.sugarPer100g,
      food.fiberPer100g,
      food.sodiumMgPer100g,
      food.imageUrl ?? null,
    );
  }
}

function getAllFoods(): FoodDatabaseEntry[] {
  const rows = db.prepare('SELECT * FROM foods ORDER BY name ASC').all() as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    aliases: JSON.parse(String(row.aliases_json)) as string[],
    category: row.category as FoodDatabaseEntry['category'],
    dietaryType: row.dietary_type as FoodDatabaseEntry['dietaryType'],
    defaultPortionG: Number(row.default_portion_g),
    portionLabel: String(row.portion_label),
    source: String(row.source),
    measurementType: row.measurement_type as FoodDatabaseEntry['measurementType'],
    caloriesPer100g: Number(row.calories_per_100g),
    proteinPer100g: Number(row.protein_per_100g),
    carbsPer100g: Number(row.carbs_per_100g),
    fatPer100g: Number(row.fat_per_100g),
    saturatedFatPer100g:
      row.saturated_fat_per_100g === null ? null : Number(row.saturated_fat_per_100g),
    sugarPer100g: row.sugar_per_100g === null ? null : Number(row.sugar_per_100g),
    fiberPer100g: row.fiber_per_100g === null ? null : Number(row.fiber_per_100g),
    sodiumMgPer100g:
      row.sodium_mg_per_100g === null ? null : Number(row.sodium_mg_per_100g),
    imageUrl: row.image_url ? String(row.image_url) : undefined,
  }));
}

function seedStarterData() {
  const seededFlag = db
    .prepare("SELECT value FROM app_meta WHERE key = 'seeded_initial_meals'")
    .get() as { value: string } | undefined;

  if (!seededFlag) {
    const foods = getAllFoods();
    const breakfastPreset = DEMO_MEAL_PRESETS.find((p) => p.id === 'demo-south-indian')!;
    const thaliPreset = DEMO_MEAL_PRESETS.find((p) => p.id === 'demo-thali')!;

    const buildPresetMeal = (
      preset: typeof breakfastPreset,
      id: string,
      scannedAt: string,
    ): SavedMeal => {
      const items: DetectedFoodItem[] = preset.items
        .map((seed) => {
          const food = foods.find((f) => f.id === seed.foodId);
          if (!food) return null;

          return buildDetectedItemFromFood(food, seed.estimatedGrams, {
            detectedLabel: seed.detectedLabel,
            confidence: seed.confidence,
            uncertain: seed.uncertain,
            uncertaintyNote: seed.uncertaintyNote,
            bbox: seed.bbox,
            portionEstimateNote: seed.portionEstimateNote,
          });
        })
        .filter((x): x is DetectedFoodItem => x !== null);

      const totals = calculateMealTotals(items);
      const overallAssessment = assessCompleteMeal(items, totals);

      return {
        id,
        mealName: preset.title,
        mealCategory: preset.mealCategory,
        imageUrl: preset.imageUrl,
        scannedAt,
        mode: 'demo-preset',
        items,
        totals,
        overallAssessment,
      };
    };

    const now = new Date();
    const todayMorning = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      8,
      30,
      0,
    ).toISOString();

    const yesterdayLunch = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

    const meal1 = buildPresetMeal(breakfastPreset, 'starter-breakfast-1', todayMorning);
    const meal2 = buildPresetMeal(thaliPreset, 'starter-thali-1', yesterdayLunch);

    // Legacy demo meals have no owner and are not visible in personal accounts.
    const insertMeal = db.prepare(`
      INSERT INTO meals (
        id, user_id, meal_name, meal_category, image_url, scanned_at,
        mode, items_json, totals_json, assessment_json
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const meal of [meal1, meal2]) {
      insertMeal.run(
        meal.id,
        meal.mealName,
        meal.mealCategory,
        meal.imageUrl,
        meal.scannedAt,
        meal.mode,
        JSON.stringify(meal.items),
        JSON.stringify(meal.totals),
        JSON.stringify(meal.overallAssessment),
      );
    }

    db.prepare(
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('seeded_initial_meals', '1')",
    ).run();
  }

  // Keep the old default profile only for database compatibility.
  const existingProfile = db.prepare(
    "SELECT id FROM profiles WHERE id = 'default'",
  ).get();

  if (!existingProfile) {
    db.prepare(`
      INSERT INTO profiles (
        id, name, age, diet_preference, daily_calorie_goal,
        daily_protein_goal, daily_carbs_goal, daily_fat_goal,
        daily_fiber_goal, skipped_profile, updated_at
      ) VALUES ('default', '', NULL, 'both', 2000, 60, 260, 65, 30, 0, ?)
    `).run(new Date().toISOString());
  }
}

seedFoodsTable();
seedStarterData();

// Each Firebase UID gets its own profile row.
function getProfile(userId: string): UserProfile {
  let row = db.prepare(
    'SELECT * FROM profiles WHERE id = ?',
  ).get(userId) as Record<string, unknown> | undefined;

  if (!row) {
    db.prepare(`
      INSERT INTO profiles (
        id, name, age, diet_preference, daily_calorie_goal,
        daily_protein_goal, daily_carbs_goal, daily_fat_goal,
        daily_fiber_goal, skipped_profile, updated_at
      ) VALUES (?, '', NULL, 'both', 2000, 60, 260, 65, 30, 0, ?)
    `).run(userId, new Date().toISOString());

    row = db.prepare(
      'SELECT * FROM profiles WHERE id = ?',
    ).get(userId) as Record<string, unknown> | undefined;
  }

  if (!row) {
    throw new Error('Could not create user profile.');
  }

  return {
    name: String(row.name ?? ''),
    age: row.age === null || row.age === undefined ? null : Number(row.age),
    dietPreference: (row.diet_preference as UserProfile['dietPreference']) ?? 'both',
    dailyCalorieGoal: Number(row.daily_calorie_goal ?? 2000),
    dailyProteinGoal: Number(row.daily_protein_goal ?? 60),
    dailyCarbsGoal: Number(row.daily_carbs_goal ?? 260),
    dailyFatGoal: Number(row.daily_fat_goal ?? 65),
    dailyFiberGoal: Number(row.daily_fiber_goal ?? 30),
    skippedProfile: Boolean(row.skipped_profile),
  };
}

// Only return meals owned by the signed-in Firebase user.
function getAllMeals(userId: string): SavedMeal[] {
  const rows = db
    .prepare('SELECT * FROM meals WHERE user_id = ? ORDER BY scanned_at DESC')
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    mealName: String(row.meal_name),
    mealCategory: row.meal_category as MealSlot,
    imageUrl: String(row.image_url),
    scannedAt: String(row.scanned_at),
    mode: row.mode as SavedMeal['mode'],
    items: JSON.parse(String(row.items_json)),
    totals: JSON.parse(String(row.totals_json)),
    overallAssessment: JSON.parse(String(row.assessment_json)),
  }));
}
function analyzeDemoPreset(presetId: string): MealAnalysisResponse | null {
  const preset = DEMO_MEAL_PRESETS.find((p) => p.id === presetId);
  if (!preset) return null;

  const foods = getAllFoods();
  const items: DetectedFoodItem[] = preset.items
    .map((seed, idx) => {
      const food = foods.find((f) => f.id === seed.foodId);
      if (!food) return null;
      return buildDetectedItemFromFood(food, seed.estimatedGrams, {
        detectionId: `det-${preset.id}-${idx + 1}`,
        detectedLabel: seed.detectedLabel,
        confidence: seed.confidence,
        uncertain: seed.uncertain,
        uncertaintyNote: seed.uncertaintyNote,
        bbox: seed.bbox,
        portionEstimateNote: seed.portionEstimateNote,
      });
    })
    .filter((x): x is DetectedFoodItem => x !== null);

  const totals = calculateMealTotals(items);
  const overallAssessment = assessCompleteMeal(items, totals);

  return {
    analysisId: `demo-${Date.now()}`,
    mode: 'demo-preset',
    engineLabel: 'Explicit Demo Mode (Calibrated Sample Meal ΓÇö Local YOLO/MobileNetV3 weights not loaded)',
    mealTitle: preset.title,
    mealDescription: preset.description,
    imageWidth: 1200,
    imageHeight: 900,
    items,
    totals,
    overallAssessment,
  };
}

async function analyzeImageWithVision(
  imageBuffer: Buffer,
  mimeType: string,
): Promise<MealAnalysisResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error(
        'Live AI meal vision is not configured on this server. Try one of the Demo Meal plates or add food items manually.',
      ),
      { statusCode: 503 },
    );
  }

  const foods = getAllFoods();
  const catalogNames = foods.map((f) => f.name).join(', ');

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = `Analyze this meal photo. Identify the exact dish(es), preparation style, and visible accompaniments, and detect EVERY separate food item visible on the plate (do not merge separate bowls, breads, rice, curries, or side vegetables).
Reference Catalog: [${catalogNames}]
ACCURACY & DESCRIPTION RULES:
1. mealTitle: Identify the exact dish and type clearly (e.g. "Hyderabadi Chicken Dum Biryani", "Vegetable Biryani", "Masala Dosa with Sambar & Coconut Chutney", or for a multi-item plate give a concise specific meal name like "Steamed Basmati Rice with Chole & Stir-Fried Vegetables").
2. mealDescription: Write 1-2 natural, meaningful sentences specific to this uploaded photo explaining what type of dish/meal it is, its main visible ingredients, preparation style, and visible accompaniments. ONLY mention ingredients and accompaniments that are actually visible or confidently identifiedΓÇönever invent hidden items or use generic boilerplate.
3. Estimate each visible food item's gram weight separately using realistic single-plate serving cues (e.g. steamed rice side 130-175 g, curry/chole serving 140-185 g, cooked/stir-fried vegetables 90-130 g, 1 roti 35-45 g, 1 katori dal/curd 120-150 g, biryani serving 240-320 g). Never inflate portions.
4. Set matchedFoodName to an EXACT name from Reference Catalog ONLY if it is genuinely that dish, otherwise "" (never force a wrong match).
5. When matchedFoodName is "", provide realistic per-100g macros (calories, protein, carbs, fat, fiber) consistent with Atwater energy math (calories ~ 4*protein + 4*carbs + 9*fat). Never invent sodium.
6. Set uncertain=true with a concise uncertaintyNote whenever dish identity, hidden oil/ghee, or portion size is uncertain from the photo.
Return for each item:
- detectedLabel: truthful food name
- matchedFoodName: exact Reference Catalog name or ""
- estimatedCategory: one of [Breakfast, Rice dishes, Breads, Curries, Vegetables, Fruits, Snacks, Dairy, Desserts, Non-vegetarian foods]
- estimatedGrams: realistic gram weight for this visible serving
- portionEstimateNote: short visual clue (e.g. "1 medium rice portion (~155 g)")
- confidence: 0.0-1.0
- uncertain: boolean
- uncertaintyNote: short note if uncertain, else ""
- estimatedCaloriesPer100g, estimatedProteinPer100g, estimatedCarbsPer100g, estimatedFatPer100g, estimatedFiberPer100g
- ymin, xmin, ymax, xmax: 0..1000 normalized bounding box around that item
If no food is visible, set noFoodDetected=true with empty items.`;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      noFoodDetected: { type: Type.BOOLEAN },
      message: { type: Type.STRING },
      mealTitle: { type: Type.STRING },
      mealDescription: { type: Type.STRING },
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            detectedLabel: { type: Type.STRING },
            matchedFoodName: { type: Type.STRING },
            estimatedCategory: { type: Type.STRING },
            estimatedGrams: { type: Type.NUMBER },
            portionEstimateNote: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            uncertain: { type: Type.BOOLEAN },
            uncertaintyNote: { type: Type.STRING },
            estimatedCaloriesPer100g: { type: Type.NUMBER },
            estimatedProteinPer100g: { type: Type.NUMBER },
            estimatedCarbsPer100g: { type: Type.NUMBER },
            estimatedFatPer100g: { type: Type.NUMBER },
            estimatedFiberPer100g: { type: Type.NUMBER },
            ymin: { type: Type.NUMBER },
            xmin: { type: Type.NUMBER },
            ymax: { type: Type.NUMBER },
            xmax: { type: Type.NUMBER },
          },
          required: [
            'detectedLabel',
            'estimatedGrams',
            'portionEstimateNote',
            'confidence',
            'uncertain',
            'ymin',
            'xmin',
            'ymax',
            'xmax',
          ],
        },
      },
    },
    required: ['noFoodDetected', 'mealTitle', 'mealDescription', 'items'],
  };

  const imagePart = {
    inlineData: {
      mimeType,
      data: imageBuffer.toString('base64'),
    },
  };

  const candidates: Array<{ model: string; thinkingLevel: ThinkingLevel; timeoutMs: number }> = [
  { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 30000 },
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 30000 },
];

  let responseText = '';
  let lastError: unknown = null;

  for (const candidate of candidates) {
    try {
      const response = await ai.models.generateContent({
        model: candidate.model,
        contents: {
          parts: [imagePart, { text: prompt }],
        },
        config: {
          abortSignal: AbortSignal.timeout(candidate.timeoutMs),
          thinkingConfig: { thinkingLevel: candidate.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema,
        },
      });
      let extracted = '';
      try {
        extracted = (response.text ?? '').trim();
      } catch {
        const parts = response.candidates?.[0]?.content?.parts;
        if (Array.isArray(parts)) {
          extracted = parts
            .map((p) => (typeof p?.text === 'string' ? p.text : ''))
            .join('')
            .trim();
        }
      }
      responseText = extracted;
      if (responseText) break;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Vision model ${candidate.model} failed:`, msg);
    }
  }

  const rawText = responseText;
  if (!rawText) {
    if (lastError) throw lastError;
    throw new Error('The AI vision service returned an empty response. Please try another photo.');
  }

  let parsed: {
    noFoodDetected?: boolean;
    message?: string;
    mealTitle?: string;
    mealDescription?: string;
    items?: Array<{
      detectedLabel: string;
      matchedFoodName?: string;
      estimatedCategory?: string;
      estimatedGrams: number;
      portionEstimateNote: string;
      confidence: number;
      uncertain: boolean;
      uncertaintyNote?: string;
      estimatedCaloriesPer100g?: number;
      estimatedProteinPer100g?: number;
      estimatedCarbsPer100g?: number;
      estimatedFatPer100g?: number;
      estimatedFiberPer100g?: number;
      ymin: number;
      xmin: number;
      ymax: number;
      xmax: number;
    }>;
  } = {};

  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Could not read the food detection output cleanly. Please try scanning again.');
  }

  const parsedItems = Array.isArray(parsed?.items) ? parsed.items : [];

  if (parsed?.noFoodDetected || parsedItems.length === 0) {
    return {
      analysisId: `vision-${Date.now()}`,
      mode: 'live-vision',
      engineLabel: 'Live AI Vision Pipeline (Connected)',
      imageWidth: 1200,
      imageHeight: 900,
      items: [],
      totals: calculateMealTotals([]),
      overallAssessment: assessCompleteMeal([], calculateMealTotals([])),
      noFoodDetected: true,
      message:
        parsed?.message ||
        'No recognizable food items were found in this image. Please upload a clearer meal photo or add foods manually.',
    };
  }

  const validCategories = new Set<FoodCategory>([
    'Breakfast',
    'Rice dishes',
    'Breads',
    'Curries',
    'Vegetables',
    'Fruits',
    'Snacks',
    'Dairy',
    'Desserts',
    'Non-vegetarian foods',
  ]);

  const normalizeFoodCategory = (cat?: string, label?: string): FoodCategory => {
    const trimmed = (cat || '').trim() as FoodCategory;
    if (validCategories.has(trimmed)) return trimmed;
    const lower = (label || '').toLowerCase();
    if (/(rice|biryani|pulao|khichdi)/.test(lower)) return 'Rice dishes';
    if (/(roti|naan|paratha|chapati|bread|pav|toast)/.test(lower)) return 'Breads';
    if (/(vegetable|veggie|broccoli|salad|sabzi|bhindi|gobi|beans|corn|pepper)/.test(lower))
      return 'Vegetables';
    if (/(curry|dal|chole|rajma|paneer|sambar|korma|gravy)/.test(lower)) return 'Curries';
    if (/(chicken|fish|egg|mutton|prawn|meat)/.test(lower)) return 'Non-vegetarian foods';
    if (/(fruit|apple|banana|mango|papaya|orange|berry)/.test(lower)) return 'Fruits';
    if (/(curd|yogurt|milk|lassi|buttermilk)/.test(lower)) return 'Dairy';
    if (/(sweet|halwa|jamun|kheer|dessert|cake)/.test(lower)) return 'Desserts';
    return 'Curries';
  };

  const detectedItems: DetectedFoodItem[] = parsedItems.map((raw, idx) => {
    const matched =
      (raw.matchedFoodName ? matchFoodByName(raw.matchedFoodName, foods) : null) ||
      matchFoodByName(raw.detectedLabel || '', foods);

    const clamp = (val: number, min: number, max: number) =>
      Math.max(min, Math.min(max, Number.isFinite(val) ? val : min));

    const xmin = clamp(raw.xmin, 0, 950);
    const ymin = clamp(raw.ymin, 0, 950);
    const xmax = clamp(raw.xmax, xmin + 40, 1000);
    const ymax = clamp(raw.ymax, ymin + 40, 1000);

    const bbox = {
      x: Math.round((xmin / 10) * 10) / 10,
      y: Math.round((ymin / 10) * 10) / 10,
      width: Math.round(((xmax - xmin) / 10) * 10) / 10,
      height: Math.round(((ymax - ymin) / 10) * 10) / 10,
    };

    const grams = clamp(Math.round(raw.estimatedGrams || 100), 5, 1500);
    const confidence = clamp(raw.confidence, 0.05, 0.99);
    const isUncertain = Boolean(raw.uncertain) || confidence < 0.75;

    if (matched) {
      return buildDetectedItemFromFood(matched, grams, {
        detectionId: `det-vision-${Date.now()}-${idx}`,
        detectedLabel: raw.detectedLabel,
        confidence,
        uncertain: isUncertain,
        uncertaintyNote:
          raw.uncertaintyNote ||
          (isUncertain
            ? 'Visual recognition or portion size is approximate ΓÇö verify or adjust grams below.'
            : undefined),
        bbox,
        portionEstimateNote:
          raw.portionEstimateNote || `Approximate visual estimate (~${grams} g)`,
      });
    }

    const hasVisionEstimate =
      typeof raw.estimatedCaloriesPer100g === 'number' &&
      Number.isFinite(raw.estimatedCaloriesPer100g) &&
      raw.estimatedCaloriesPer100g > 0;

    if (hasVisionEstimate) {
      let cal100 = clamp(raw.estimatedCaloriesPer100g ?? 0, 0, 900);
      const pro100 = clamp(raw.estimatedProteinPer100g ?? 0, 0, 100);
      const carb100 = clamp(raw.estimatedCarbsPer100g ?? 0, 0, 100);
      const fat100 = clamp(raw.estimatedFatPer100g ?? 0, 0, 100);
      const atwaterCal = Math.round(pro100 * 4 + carb100 * 4 + fat100 * 9);
      if (atwaterCal > 0 && Math.abs(cal100 - atwaterCal) > Math.max(25, atwaterCal * 0.2)) {
        cal100 = atwaterCal;
      }
      const fib100 =
        typeof raw.estimatedFiberPer100g === 'number' && Number.isFinite(raw.estimatedFiberPer100g)
          ? clamp(raw.estimatedFiberPer100g, 0, 60)
          : null;

      const syntheticFood: FoodDatabaseEntry = {
        id: `vision-est-${idx}`,
        name: raw.detectedLabel || 'Detected Dish',
        aliases: [],
        category: normalizeFoodCategory(raw.estimatedCategory, raw.detectedLabel),
        dietaryType: 'veg',
        defaultPortionG: grams,
        portionLabel: `~${grams} g serving`,
        source: 'AI Visual Estimate (Outside Curated IFCT Catalog)',
        measurementType: 'recipe-estimate',
        caloriesPer100g: cal100,
        proteinPer100g: pro100,
        carbsPer100g: carb100,
        fatPer100g: fat100,
        saturatedFatPer100g: null,
        sugarPer100g: null,
        fiberPer100g: fib100,
        sodiumMgPer100g: null,
      };

      const built = buildDetectedItemFromFood(syntheticFood, grams, {
        detectionId: `det-vision-est-${Date.now()}-${idx}`,
        detectedLabel: raw.detectedLabel,
        confidence,
        uncertain: true,
        uncertaintyNote:
          raw.uncertaintyNote ||
          'Outside our curated IFCT/ICMR catalog ΓÇö macros are visual estimates. Match a catalog dish below if desired.',
        bbox,
        portionEstimateNote:
          raw.portionEstimateNote || `Approximate visual estimate (~${grams} g)`,
      });
      return {
        ...built,
        foodId: null,
      };
    }

    // Honest unmatched item: do NOT invent nutrition numbers
    return {
      detectionId: `det-unmatched-${Date.now()}-${idx}`,
      detectedLabel: raw.detectedLabel,
      foodId: null,
      foodName: raw.detectedLabel,
      category: normalizeFoodCategory(raw.estimatedCategory, raw.detectedLabel),
      confidence,
      uncertain: true,
      uncertaintyNote:
        raw.uncertaintyNote ||
        'Not found in our Indian nutrition database ΓÇö choose a close match below to calculate nutrients.',
      portionEstimateNote:
        raw.portionEstimateNote || `Approximate visual estimate (~${grams} g)`,
      estimatedGrams: grams,
      bbox,
      nutrition: {
        weightG: grams,
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        saturatedFatG: null,
        sugarG: null,
        fiberG: null,
        sodiumMg: null,
      },
      per100g: null,
      health: {
        label: 'Balanced choice',
        secondaryFlags: [],
        explanation: 'Nutrition data not available until matched to a database entry.',
      },
    };
  });

  const totals = calculateMealTotals(detectedItems);
  const overallAssessment = assessCompleteMeal(detectedItems, totals);

  const fallbackTitle = detectedItems
    .slice(0, 3)
    .map((item) => item.detectedLabel || item.foodName)
    .join(', ');
  const mealTitle = (parsed?.mealTitle || '').trim() || fallbackTitle;
  const mealDescription =
    (parsed?.mealDescription || '').trim() ||
    `A plated meal consisting of ${detectedItems.map((item) => `${item.detectedLabel || item.foodName} (~${item.estimatedGrams} g)`).join(', ')}.`;

  return {
    analysisId: `vision-${Date.now()}`,
    mode: 'live-vision',
    engineLabel: 'Live AI Vision Pipeline (Connected)',
    mealTitle,
    mealDescription,
    imageWidth: 1200,
    imageHeight: 900,
    items: detectedItems,
    totals,
    overallAssessment,
  };
}

const app = express();
app.use(express.json({ limit: '15mb' }));

// CORS for frontend / external FastAPI parity
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }

  next();
});

type AuthenticatedRequest = Request & {
  userId: string;
};

function getUserId(req: Request): string {
  return (req as AuthenticatedRequest).userId;
}

// Verify the Firebase ID token before accessing personal data.
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization ?? '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : '';

    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const decoded = await verifyFirebaseToken(token);
    (req as AuthenticatedRequest).userId = decoded.uid;

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Invalid or expired login session.' });
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(new Error('Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP image.'));
      return;
    }

    cb(null, true);
  },
});

// Public health endpoint
const healthHandler = (_req: Request, res: Response) => {
  const visionActive = Boolean(process.env.GEMINI_API_KEY);
  const foodsCountRow = db.prepare(
    'SELECT COUNT(*) as count FROM foods',
  ).get() as { count: number };

  const status: BackendHealthStatus = {
    status: 'ok',
    database: 'sqlite',
    mode: visionActive ? 'live-vision-pipeline' : 'demo-mode',
    yoloWeightsLoaded: false,
    mobilenetWeightsLoaded: false,
    visionFallbackActive: visionActive,
    foodsCount: Number(foodsCountRow.count),
    message: visionActive
      ? 'SQLite nutrition store ready. Live AI Vision pipeline active (local YOLO/MobileNetV3 weights are optional).'
      : 'SQLite nutrition store ready. Running in explicit Demo Mode (connect weights or API key for custom photo detection).',
  };

  res.json(status);
};

const predictHandler = async (req: Request, res: Response) => {
  try {
    const presetId = (req.body?.presetId as string | undefined)?.trim();

    if (presetId) {
      const demoResult = analyzeDemoPreset(presetId);

      if (!demoResult) {
        res.status(404).json({ error: 'Selected demo meal preset was not found.' });
        return;
      }

      res.json(demoResult);
      return;
    }

    let imageBuffer: Buffer | null = null;
    let mimeType = 'image/jpeg';

    if (req.file) {
      imageBuffer = req.file.buffer;
      mimeType = req.file.mimetype.toLowerCase();
    } else if (
      typeof req.body?.imageBase64 === 'string' &&
      req.body.imageBase64.length > 0
    ) {
      const raw = req.body.imageBase64 as string;
      const dataUrlMatch = raw.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/,
      );

      if (dataUrlMatch) {
        mimeType = dataUrlMatch[1].toLowerCase();
        imageBuffer = Buffer.from(dataUrlMatch[2], 'base64');
      } else {
        mimeType =
          (req.body.mimeType as string | undefined)?.toLowerCase() ||
          'image/jpeg';

        imageBuffer = Buffer.from(raw, 'base64');
      }
    }

    if (!imageBuffer || imageBuffer.length === 0) {
      res.status(400).json({
        error: 'No image data received. Please select a valid JPG, PNG, or WEBP meal photo.',
      });
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error: 'Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP image.',
      });
      return;
    }

    if (imageBuffer.length > MAX_IMAGE_BYTES) {
      res.status(413).json({
        error: 'Image file is too large (over 10 MB). Please choose a smaller photo.',
      });
      return;
    }

    const startedAt = Date.now();
    let lastErr: unknown = null;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const analysis = await analyzeImageWithVision(imageBuffer, mimeType);
        res.json(analysis);
        return;
      } catch (err: unknown) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);

        if (
          attempt === 0 &&
          Date.now() - startedAt < 12000 &&
          (msg.includes('503') || msg.includes('UNAVAILABLE'))
        ) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }

        break;
      }
    }

    throw lastErr;
  } catch (err: unknown) {
    const error = err as {
      name?: string;
      statusCode?: number;
      status?: number;
      message?: string;
    };

    const rawMsg = error.message || '';
    let statusCode = error.statusCode ?? error.status ?? 500;
    let friendlyMsg = rawMsg;

    if (
      error.name === 'TimeoutError' ||
      error.name === 'AbortError' ||
      rawMsg.includes('timed out') ||
      rawMsg.includes('aborted')
    ) {
      statusCode = 504;
      friendlyMsg =
        'Meal analysis took longer than expected. Please try again with a clearer photo or try a Demo Plate.';
    } else if (
      rawMsg.includes('503') ||
      rawMsg.includes('UNAVAILABLE') ||
      rawMsg.includes('high demand')
    ) {
      statusCode = 503;
      friendlyMsg =
        'The live AI vision service is temporarily busy. Please try again in a moment, try one of the Demo Plates, or add foods manually.';
    } else if (
      rawMsg.includes('API_KEY_INVALID') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('403')
    ) {
      statusCode = 503;
      friendlyMsg =
        'Live AI vision is unavailable with the current server key. You can use the Demo Plates or add Indian foods manually.';
    } else if (
      rawMsg.includes('RESOURCE_EXHAUSTED') ||
      rawMsg.includes('429')
    ) {
      statusCode = 429;
      friendlyMsg =
        'Live AI vision quota is temporarily reached. Please try again shortly or use a Demo Plate.';
    }

    console.error('Prediction error:', error);

    res.status(
      statusCode >= 400 && statusCode < 600 ? statusCode : 500,
    ).json({
      error:
        friendlyMsg ||
        'We could not analyze this photo right now. Please try again or add foods manually.',
    });
  }
};

const foodsHandler = (req: Request, res: Response) => {
  const search = String(req.query.search ?? '').trim().toLowerCase();
  const category = String(req.query.category ?? '').trim();

  let foods = getAllFoods();

  if (category && category !== 'All') {
    foods = foods.filter((f) => f.category === category);
  }

  if (search) {
    foods = foods.filter(
      (f) =>
        f.name.toLowerCase().includes(search) ||
        f.category.toLowerCase().includes(search) ||
        f.aliases.some((a) => a.toLowerCase().includes(search)),
    );
  }

  res.json({ foods, total: foods.length });
};

const nutritionByNameHandler = (req: Request, res: Response) => {
  const foodName = decodeURIComponent(String(req.params.foodName ?? ''));
  const grams = Number(req.query.grams ?? 100);
  const foods = getAllFoods();
  const matched = matchFoodByName(foodName, foods);

  if (!matched) {
    res.status(404).json({
      error: `Nutrition data for "${foodName}" was not found in our Indian food database.`,
    });
    return;
  }

  const item = buildDetectedItemFromFood(
    matched,
    Number.isFinite(grams) && grams > 0
      ? grams
      : matched.defaultPortionG,
  );

  res.json({
    food: matched,
    portion: item.nutrition,
    health: item.health,
  });
};

// Personal meal list: only the current user's meals.
const listMealsHandler = (req: Request, res: Response) => {
  res.json({ meals: getAllMeals(getUserId(req)) });
};

const createMealHandler = (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);

    const { mealName, mealCategory, imageUrl, mode, items } = req.body as {
      mealName?: string;
      mealCategory?: MealSlot;
      imageUrl?: string;
      mode?: SavedMeal['mode'];
      items?: DetectedFoodItem[];
    };

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({
        error: 'Cannot save an empty meal. Please include at least one food item.',
      });
      return;
    }

    const validSlots: MealSlot[] = [
      'Breakfast',
      'Lunch',
      'Evening snacks',
      'Dinner',
    ];

    const slot: MealSlot = validSlots.includes(mealCategory as MealSlot)
      ? (mealCategory as MealSlot)
      : 'Lunch';

    const totals = calculateMealTotals(items);
    const overallAssessment = assessCompleteMeal(items, totals);
    const id = `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const scannedAt = new Date().toISOString();

    const resolvedName =
      (mealName ?? '').trim() ||
      items
        .slice(0, 3)
        .map((i) => i.foodName)
        .join(', ');

    const resolvedImage =
      imageUrl || '/src/assets/images/indian_thali_hero_1796144970681.jpg';

    db.prepare(`
      INSERT INTO meals (
        id, user_id, meal_name, meal_category, image_url, scanned_at,
        mode, items_json, totals_json, assessment_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      resolvedName,
      slot,
      resolvedImage,
      scannedAt,
      mode || 'live-vision',
      JSON.stringify(items),
      JSON.stringify(totals),
      JSON.stringify(overallAssessment),
    );

    const saved: SavedMeal = {
      id,
      mealName: resolvedName,
      mealCategory: slot,
      imageUrl: resolvedImage,
      scannedAt,
      mode: mode || 'live-vision',
      items,
      totals,
      overallAssessment,
    };

    res.status(201).json({ meal: saved });
  } catch (err) {
    console.error('Save meal error:', err);
    res.status(500).json({
      error: 'Could not save this meal to the database.',
    });
  }
};

// A user can delete only their own meal.
const deleteMealHandler = (req: Request, res: Response) => {
  const userId = getUserId(req);
  const mealId = String(req.params.mealId ?? '');

  const result = db.prepare(
    'DELETE FROM meals WHERE id = ? AND user_id = ?',
  ).run(mealId, userId);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Meal entry not found.' });
    return;
  }

  res.json({ deleted: true, id: mealId });
};

const getProfileHandler = (req: Request, res: Response) => {
  res.json({ profile: getProfile(getUserId(req)) });
};

const updateProfileHandler = (req: Request, res: Response) => {
  const userId = getUserId(req);
  const current = getProfile(userId);
  const body = req.body as Partial<UserProfile>;

  const name =
    typeof body.name === 'string'
      ? body.name.trim().slice(0, 60)
      : current.name;

  const age =
    body.age === null
      ? null
      : typeof body.age === 'number' &&
          Number.isFinite(body.age) &&
          body.age >= 1 &&
          body.age <= 120
        ? Math.round(body.age)
        : current.age;

  const dietPreference =
    body.dietPreference === 'veg' ||
    body.dietPreference === 'non-veg' ||
    body.dietPreference === 'both'
      ? body.dietPreference
      : current.dietPreference;

  const dailyCalorieGoal =
    typeof body.dailyCalorieGoal === 'number' &&
    body.dailyCalorieGoal >= 800
      ? Math.round(body.dailyCalorieGoal)
      : current.dailyCalorieGoal;

  const dailyProteinGoal =
    typeof body.dailyProteinGoal === 'number' &&
    body.dailyProteinGoal >= 20
      ? Math.round(body.dailyProteinGoal)
      : current.dailyProteinGoal;

  const dailyCarbsGoal =
    typeof body.dailyCarbsGoal === 'number' &&
    body.dailyCarbsGoal >= 50
      ? Math.round(body.dailyCarbsGoal)
      : current.dailyCarbsGoal;

  const dailyFatGoal =
    typeof body.dailyFatGoal === 'number' &&
    body.dailyFatGoal >= 20
      ? Math.round(body.dailyFatGoal)
      : current.dailyFatGoal;

  const dailyFiberGoal =
    typeof body.dailyFiberGoal === 'number' &&
    body.dailyFiberGoal >= 10
      ? Math.round(body.dailyFiberGoal)
      : current.dailyFiberGoal;

  const skippedProfile =
    typeof body.skippedProfile === 'boolean'
      ? body.skippedProfile
      : current.skippedProfile;

  db.prepare(`
    UPDATE profiles SET
      name = ?,
      age = ?,
      diet_preference = ?,
      daily_calorie_goal = ?,
      daily_protein_goal = ?,
      daily_carbs_goal = ?,
      daily_fat_goal = ?,
      daily_fiber_goal = ?,
      skipped_profile = ?,
      updated_at = ?
    WHERE id = ?
  `).run(
    name,
    age,
    dietPreference,
    dailyCalorieGoal,
    dailyProteinGoal,
    dailyCarbsGoal,
    dailyFatGoal,
    dailyFiberGoal,
    skippedProfile ? 1 : 0,
    new Date().toISOString(),
    userId,
  );

  res.json({ profile: getProfile(userId) });
};
const recommendationsHandler = (req: Request, res: Response) => {
  const prefParam = String(req.query.preference ?? '').toLowerCase();
  const profile = getProfile(getUserId(req));

  const preference: 'veg' | 'non-veg' | 'both' =
    prefParam === 'veg' ||
    prefParam === 'non-veg' ||
    prefParam === 'both'
      ? prefParam
      : profile.dietPreference;

  const foods = getAllFoods();
  const recommendations = generateRecommendations(foods, preference);

  res.json({ preference, recommendations });
};

const analyticsHandler = (req: Request, res: Response) => {
  const userId = getUserId(req);
  const meals = getAllMeals(userId);
  const profile = getProfile(userId);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayMeals = meals.filter(
    (m) => m.scannedAt.slice(0, 10) === todayKey,
  );

  const sumTotals = (list: SavedMeal[]) =>
    list.reduce(
      (acc, m) => ({
        calories: acc.calories + m.totals.calories,
        proteinG: Math.round(
          (acc.proteinG + m.totals.proteinG) * 10,
        ) / 10,
        carbsG: Math.round(
          (acc.carbsG + m.totals.carbsG) * 10,
        ) / 10,
        fatG: Math.round(
          (acc.fatG + m.totals.fatG) * 10,
        ) / 10,
        sugarG: Math.round(
          (acc.sugarG + (m.totals.sugarG ?? 0)) * 10,
        ) / 10,
        fiberG: Math.round(
          (acc.fiberG + (m.totals.fiberG ?? 0)) * 10,
        ) / 10,
      }),
      {
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        sugarG: 0,
        fiberG: 0,
      },
    );

  const todayTotals = sumTotals(todayMeals);

  // Build a 7-day window using only this user's meals.
  const weeklyCalories: Array<{
    date: string;
    label: string;
    calories: number;
    mealCount: number;
  }> = [];

  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);

    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', {
      weekday: 'short',
    });

    const dayMeals = meals.filter(
      (m) => m.scannedAt.slice(0, 10) === key,
    );

    weeklyCalories.push({
      date: key,
      label,
      calories: dayMeals.reduce(
        (sum, m) => sum + m.totals.calories,
        0,
      ),
      mealCount: dayMeals.length,
    });
  }

  res.json({
    profile,
    todayTotals,
    todayMealsCount: todayMeals.length,
    totalSavedMeals: meals.length,
    weeklyCalories,
    presets: DEMO_MEAL_PRESETS.map((p) => ({
      id: p.id,
      title: p.title,
      subtitle: p.subtitle,
      imageUrl: p.imageUrl,
      mealCategory: p.mealCategory,
    })),
  });
};

// Public routes: food scanning and food database.
app.get('/api/health', healthHandler);
app.post('/api/predict', upload.single('image'), predictHandler);
app.get('/api/foods', foodsHandler);
app.get('/api/nutrition/:foodName', nutritionByNameHandler);

// Protected routes: personal meals and profile.
app.get('/api/meals', requireAuth, listMealsHandler);
app.post('/api/meals', requireAuth, createMealHandler);
app.delete('/api/meals/:mealId', requireAuth, deleteMealHandler);

app.get('/api/profile', requireAuth, getProfileHandler);
app.put('/api/profile', requireAuth, updateProfileHandler);

app.get('/api/recommendations', requireAuth, recommendationsHandler);
app.get('/api/analytics', requireAuth, analyticsHandler);

// Root aliases.
app.get('/health', healthHandler);
app.post('/predict', upload.single('image'), predictHandler);
app.get('/foods', foodsHandler);
app.get('/nutrition/:foodName', nutritionByNameHandler);

// Protect root meal routes too.
app.get('/meals', requireAuth, listMealsHandler);
app.post('/meals', requireAuth, createMealHandler);
app.delete('/meals/:mealId', requireAuth, deleteMealHandler);

// Multer & payload error handler.
app.use((
  err: Error,
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: 'Image file is larger than 10 MB. Please choose a smaller photo.',
      });
      return;
    }

    res.status(400).json({ error: err.message });
    return;
  }

  if (err) {
    res.status(400).json({ error: err.message });
    return;
  }

  next();
});

async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');

    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));

    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `DIETAI24 server listening on http://localhost:${PORT}`,
    );
  });
}

startServer();

