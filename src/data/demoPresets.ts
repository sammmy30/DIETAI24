import type { BoundingBox } from '../types/nutrition';

export interface DemoPresetItemSeed {
  foodId: string;
  detectedLabel: string;
  estimatedGrams: number;
  confidence: number;
  uncertain?: boolean;
  uncertaintyNote?: string;
  bbox: BoundingBox;
  portionEstimateNote: string;
}

export interface DemoMealPreset {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  mealCategory: 'Breakfast' | 'Lunch' | 'Evening snacks' | 'Dinner';
  items: DemoPresetItemSeed[];
}

export const DEMO_MEAL_PRESETS: DemoMealPreset[] = [
  {
    id: 'demo-thali',
    title: 'Homestyle North Indian Vegetarian Thali',
    subtitle: 'Dal Tadka, Mixed Veg Sabzi, 2 Chapatis, Rice, Curd & Salad',
    description:
      'A balanced homestyle North Indian vegetarian thali featuring yellow lentil dal tempered with spices, mixed vegetable curry, two folded whole-wheat chapatis, steamed white rice, fresh curd, and crisp cucumber-onion salad.',
    imageUrl: '/src/assets/images/indian_thali_hero_1796144970681.jpg',
    mealCategory: 'Lunch',
    items: [
      {
        foodId: 'dal-tadka',
        detectedLabel: 'Yellow Dal Tadka',
        estimatedGrams: 130,
        confidence: 0.94,
        bbox: { x: 38, y: 10, width: 22, height: 30 },
        portionEstimateNote: '1 medium katori bowl (~130 g estimate)',
      },
      {
        foodId: 'vegetable-curry',
        detectedLabel: 'Mixed Vegetable Curry',
        estimatedGrams: 110,
        confidence: 0.89,
        bbox: { x: 59, y: 21, width: 22, height: 27 },
        portionEstimateNote: '1 medium katori bowl (~110 g estimate)',
      },
      {
        foodId: 'chapati',
        detectedLabel: 'Chapati (2 pcs)',
        estimatedGrams: 70,
        confidence: 0.96,
        bbox: { x: 23, y: 27, width: 20, height: 41 },
        portionEstimateNote: '2 folded whole-wheat chapatis (~70 g estimate)',
      },
      {
        foodId: 'steamed-rice',
        detectedLabel: 'Steamed White Rice',
        estimatedGrams: 140,
        confidence: 0.97,
        bbox: { x: 41, y: 41, width: 21, height: 28 },
        portionEstimateNote: '1 medium central katori (~140 g estimate)',
      },
      {
        foodId: 'curd',
        detectedLabel: 'Fresh Curd (Dahi)',
        estimatedGrams: 60,
        confidence: 0.91,
        bbox: { x: 28, y: 65, width: 18, height: 21 },
        portionEstimateNote: '1 small katori (~60 g estimate)',
      },
      {
        foodId: 'cucumber-salad',
        detectedLabel: 'Cucumber & Onion Salad',
        estimatedGrams: 80,
        confidence: 0.88,
        bbox: { x: 61, y: 52, width: 20, height: 25 },
        portionEstimateNote: '1 small salad bowl (~80 g estimate)',
      },
    ],
  },
  {
    id: 'demo-south-indian',
    title: 'South Indian Breakfast Plate',
    subtitle: '2 Steamed Idlis, Masala Dosa, Sambar & Coconut Chutney',
    description:
      'A classic South Indian breakfast platter with two steamed fermented rice-lentil idlis, a crisp folded masala dosa with spiced potato filling, vegetable lentil sambar, and fresh coconut chutney.',
    imageUrl: '/src/assets/images/south_indian_breakfast_1796144970621.jpg',
    mealCategory: 'Breakfast',
    items: [
      {
        foodId: 'idli',
        detectedLabel: 'Idli (2 pcs)',
        estimatedGrams: 120,
        confidence: 0.96,
        bbox: { x: 15, y: 35, width: 31, height: 37 },
        portionEstimateNote: '2 medium steamed idlis (~120 g estimate)',
      },
      {
        foodId: 'masala-dosa',
        detectedLabel: 'Masala Dosa',
        estimatedGrams: 180,
        confidence: 0.92,
        bbox: { x: 44, y: 41, width: 32, height: 36 },
        portionEstimateNote: '1 folded dosa with potato filling (~180 g estimate)',
      },
      {
        foodId: 'sambar',
        detectedLabel: 'Vegetable Sambar',
        estimatedGrams: 120,
        confidence: 0.90,
        bbox: { x: 32, y: 12, width: 22, height: 28 },
        portionEstimateNote: '1 medium steel bowl (~120 g estimate)',
      },
      {
        foodId: 'coconut-chutney',
        detectedLabel: 'Coconut Chutney',
        estimatedGrams: 45,
        confidence: 0.86,
        bbox: { x: 58, y: 21, width: 19, height: 25 },
        portionEstimateNote: '1 small chutney katori (~45 g estimate)',
      },
    ],
  },
  {
    id: 'demo-paneer-roti',
    title: 'Paneer Curry, Roti & Jeera Rice',
    subtitle: 'Homestyle Paneer Gravy, 2 Whole Wheat Rotis & Cumin Rice',
    description:
      'A North Indian meal featuring spiced cottage cheese cubes simmered in a rich tomato-onion gravy, paired with two whole-wheat rotis and cumin-tempered basmati rice.',
    imageUrl: '/src/assets/images/paneer_roti_bowl_1796144971347.jpg',
    mealCategory: 'Dinner',
    items: [
      {
        foodId: 'paneer-curry',
        detectedLabel: 'Paneer Curry',
        estimatedGrams: 160,
        confidence: 0.93,
        bbox: { x: 18, y: 21, width: 39, height: 53 },
        portionEstimateNote: '1 full ceramic curry bowl (~160 g estimate)',
      },
      {
        foodId: 'roti',
        detectedLabel: 'Whole Wheat Roti (2 pcs)',
        estimatedGrams: 80,
        confidence: 0.95,
        bbox: { x: 60, y: 9, width: 33, height: 42 },
        portionEstimateNote: '2 whole-wheat rotis (~80 g estimate)',
      },
      {
        foodId: 'jeera-rice',
        detectedLabel: 'Jeera Rice',
        estimatedGrams: 130,
        confidence: 0.88,
        bbox: { x: 49, y: 65, width: 27, height: 32 },
        portionEstimateNote: '1 medium rice bowl (~130 g estimate)',
      },
    ],
  },
  {
    id: 'demo-biryani',
    title: 'Biryani & Cucumber Raita',
    subtitle: 'Spiced Aromatic Biryani Bowl with Cooling Raita',
    description:
      'An aromatic spiced basmati rice biryani layered with vegetables, herbs, and whole spices, served alongside a small bowl of cooling cucumber raita.',
    imageUrl: '/src/assets/images/hyderabadi_biryani_meal_1796144971249.jpg',
    mealCategory: 'Lunch',
    items: [
      {
        foodId: 'veg-biryani',
        detectedLabel: 'Spiced Biryani Rice',
        estimatedGrams: 250,
        confidence: 0.78,
        uncertain: true,
        uncertaintyNote: 'Visual similarity between Vegetable and Chicken Biryani — verify protein choice.',
        bbox: { x: 20, y: 24, width: 47, height: 55 },
        portionEstimateNote: '1 deep serving bowl (~250 g estimate)',
      },
      {
        foodId: 'cucumber-raita',
        detectedLabel: 'Cucumber Raita',
        estimatedGrams: 85,
        confidence: 0.92,
        bbox: { x: 78, y: 32, width: 21, height: 30 },
        portionEstimateNote: '1 small side bowl (~85 g estimate)',
      },
    ],
  },
];
