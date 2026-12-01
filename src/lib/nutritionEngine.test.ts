import test from 'node:test';
import assert from 'node:assert/strict';
import { INDIAN_FOODS } from '../data/indianFoods';
import {
  assessCompleteMeal,
  assessFoodItem,
  buildDetectedItemFromFood,
  calculateMacroPercentages,
  calculateMealTotals,
  calculatePortionNutrition,
  generateRecommendations,
  matchFoodByName,
} from './nutritionEngine';

test('calculatePortionNutrition applies (per100g * grams) / 100 formula accurately', () => {
  const rice = INDIAN_FOODS.find((f) => f.id === 'steamed-rice')!;
  const portion = calculatePortionNutrition(rice, 150);

  assert.equal(portion.weightG, 150);
  assert.equal(portion.calories, 195); // 130 * 1.5
  assert.equal(portion.proteinG, 4.1); // 2.7 * 1.5 = 4.05 -> 4.1
  assert.equal(portion.carbsG, 42.3); // 28.2 * 1.5
  assert.equal(portion.fiberG, 0.6); // 0.4 * 1.5
});

test('calculatePortionNutrition preserves null nutrients instead of inventing values', () => {
  const kheer = INDIAN_FOODS.find((f) => f.id === 'kheer')!;
  const portion = calculatePortionNutrition(kheer, 120);

  assert.equal(portion.sodiumMg, null);
  assert.equal(portion.calories, 178);
});

test('calculateMealTotals aggregates multiple items and tracks missing nutrients', () => {
  const rice = INDIAN_FOODS.find((f) => f.id === 'steamed-rice')!;
  const dal = INDIAN_FOODS.find((f) => f.id === 'dal-tadka')!;
  const kheer = INDIAN_FOODS.find((f) => f.id === 'kheer')!;

  const items = [
    buildDetectedItemFromFood(rice, 150),
    buildDetectedItemFromFood(dal, 100),
    buildDetectedItemFromFood(kheer, 100),
  ];

  const totals = calculateMealTotals(items);
  assert.equal(totals.totalWeightG, 350);
  assert.equal(totals.calories, 195 + 112 + 148);
  assert.ok(totals.missingNutrients.includes('Sodium'));
});

test('assessCompleteMeal rewards balanced multi-group Indian thali without shaming', () => {
  const rice = INDIAN_FOODS.find((f) => f.id === 'steamed-rice')!;
  const dal = INDIAN_FOODS.find((f) => f.id === 'dal-tadka')!;
  const chapati = INDIAN_FOODS.find((f) => f.id === 'chapati')!;
  const veg = INDIAN_FOODS.find((f) => f.id === 'vegetable-curry')!;
  const curd = INDIAN_FOODS.find((f) => f.id === 'curd')!;

  const items = [
    buildDetectedItemFromFood(rice, 130),
    buildDetectedItemFromFood(dal, 150),
    buildDetectedItemFromFood(chapati, 70),
    buildDetectedItemFromFood(veg, 100),
    buildDetectedItemFromFood(curd, 60),
  ];
  const totals = calculateMealTotals(items);
  const assessment = assessCompleteMeal(items, totals);

  assert.equal(assessment.label, 'Generally nutrient-rich');
  assert.ok(assessment.guidanceNote.includes('not medical advice'));
});

test('assessFoodItem flags high added sugar and high sodium appropriately', () => {
  const jamun = INDIAN_FOODS.find((f) => f.id === 'gulab-jamun')!;
  const jamunAssessment = assessFoodItem(jamun, calculatePortionNutrition(jamun, 50));
  assert.equal(jamunAssessment.label, 'High in added sugar');

  const pickle = INDIAN_FOODS.find((f) => f.id === 'mango-pickle')!;
  const pickleAssessment = assessFoodItem(pickle, calculatePortionNutrition(pickle, 30));
  assert.equal(pickleAssessment.label, 'High in sodium');
});

test('matchFoodByName matches aliases and exact names', () => {
  assert.equal(matchFoodByName('dahi')?.id, 'curd');
  assert.equal(matchFoodByName('Masala Dosa')?.id, 'masala-dosa');
  assert.equal(matchFoodByName('Aloo Paratha')?.id, 'aloo-paratha');
  assert.equal(matchFoodByName('Dal Makhani')?.id, 'dal-makhani');
  assert.equal(matchFoodByName('Chicken Tikka')?.id, 'tandoori-chicken');
  assert.equal(matchFoodByName('Butter Chicken')?.id, 'butter-chicken');
  assert.equal(matchFoodByName('nonexistent-alien-dish'), null);
});

test('generateRecommendations filters strictly by dietary preference', () => {
  const vegOnly = generateRecommendations(INDIAN_FOODS, 'veg');
  assert.ok(vegOnly.length > 0);
  assert.ok(vegOnly.every((r) => r.food.dietaryType === 'veg'));

  const nonVegOnly = generateRecommendations(INDIAN_FOODS, 'non-veg');
  assert.ok(nonVegOnly.length > 0);
  assert.ok(nonVegOnly.every((r) => r.food.dietaryType === 'non-veg'));
});

test('cooked recipe dishes do not invent sodium or trigger false high-sodium labels', () => {
  const rice = INDIAN_FOODS.find((f) => f.id === 'steamed-rice')!;
  const chole = INDIAN_FOODS.find((f) => f.id === 'chole')!;
  const veg = INDIAN_FOODS.find((f) => f.id === 'stir-fried-vegetables')!;

  const items = [
    buildDetectedItemFromFood(rice, 160),
    buildDetectedItemFromFood(chole, 170),
    buildDetectedItemFromFood(veg, 110),
  ];
  const totals = calculateMealTotals(items);
  const assessment = assessCompleteMeal(items, totals);

  assert.equal(totals.sodiumMg, null);
  assert.ok(totals.missingNutrients.includes('Sodium'));
  assert.ok(!assessment.highlights.includes('High in sodium'));
  assert.ok(Math.abs(totals.calories - (totals.proteinG * 4 + totals.carbsG * 4 + totals.fatG * 9)) < 35);
});

test('calculateMacroPercentages returns exact 100% split and handles zero totals', () => {
  const split = calculateMacroPercentages({ proteinG: 19.2, carbsG: 84.1, fatG: 10.2 });
  assert.equal(split.proteinPct + split.carbsPct + split.fatPct, 100);
  assert.ok(split.carbsPct > split.fatPct && split.fatPct >= split.proteinPct);

  const empty = calculateMacroPercentages({ proteinG: 0, carbsG: 0, fatG: 0 });
  assert.deepEqual(empty, { proteinPct: 0, carbsPct: 0, fatPct: 0 });
});
