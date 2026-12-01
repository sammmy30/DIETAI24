import csv
from pathlib import Path
from typing import List, Optional
from schemas.nutrition import DetectedFoodItem, FoodDatabaseEntry, MealTotals, PortionNutrition


def _to_float_or_none(value: str) -> Optional[float]:
    val = (value or "").strip()
    if val == "":
        return None
    return float(val)


class NutritionCalculator:
    def __init__(self, csv_path: Optional[Path] = None):
        default_path = Path(__file__).resolve().parent.parent / "data" / "indian_food_nutrition.csv"
        self.csv_path = csv_path or default_path
        self.foods: List[FoodDatabaseEntry] = self._load_csv()

    def _load_csv(self) -> List[FoodDatabaseEntry]:
        entries: List[FoodDatabaseEntry] = []
        with open(self.csv_path, mode="r", encoding="utf-8") as fh:
            reader = csv.DictReader(fh)
            for row in reader:
                aliases = [a.strip() for a in (row.get("aliases") or "").split("|") if a.strip()]
                entries.append(
                    FoodDatabaseEntry(
                        id=row["id"],
                        name=row["name"],
                        aliases=aliases,
                        category=row["category"],
                        dietaryType=row["dietary_type"],
                        defaultPortionG=float(row["default_portion_g"]),
                        portionLabel=row["portion_label"],
                        source=row["source"],
                        measurementType=row["measurement_type"],
                        caloriesPer100g=float(row["calories_per_100g"]),
                        proteinPer100g=float(row["protein_per_100g"]),
                        carbsPer100g=float(row["carbs_per_100g"]),
                        fatPer100g=float(row["fat_per_100g"]),
                        saturatedFatPer100g=_to_float_or_none(row.get("saturated_fat_per_100g", "")),
                        sugarPer100g=_to_float_or_none(row.get("sugar_per_100g", "")),
                        fiberPer100g=_to_float_or_none(row.get("fiber_per_100g", "")),
                        sodiumMgPer100g=_to_float_or_none(row.get("sodium_mg_per_100g", "")),
                    )
                )
        return entries

    def search_foods(self, search: str = "", category: str = "") -> List[FoodDatabaseEntry]:
        q = search.strip().lower()
        cat = category.strip()
        results = self.foods
        if cat and cat != "All":
            results = [f for f in results if f.category == cat]
        if q:
            results = [
                f
                for f in results
                if q in f.name.lower()
                or q in f.category.lower()
                or any(q in alias.lower() for alias in f.aliases)
            ]
        return results

    def match_food(self, query: str) -> Optional[FoodDatabaseEntry]:
        q = query.strip().lower()
        if not q:
            return None
        for food in self.foods:
            if food.name.lower() == q or food.id.lower() == q or any(a.lower() == q for a in food.aliases):
                return food
        for food in self.foods:
            if q in food.name.lower() or food.name.lower() in q:
                return food
        return None

    def calculate_portion(self, food: FoodDatabaseEntry, grams: float) -> PortionNutrition:
        safe_grams = max(0.0, grams)
        scale = lambda per100: (per100 * safe_grams) / 100.0
        return PortionNutrition(
            weightG=round(safe_grams),
            calories=round(scale(food.caloriesPer100g)),
            proteinG=round(scale(food.proteinPer100g), 1),
            carbsG=round(scale(food.carbsPer100g), 1),
            fatG=round(scale(food.fatPer100g), 1),
            saturatedFatG=round(scale(food.saturatedFatPer100g), 1) if food.saturatedFatPer100g is not None else None,
            sugarG=round(scale(food.sugarPer100g), 1) if food.sugarPer100g is not None else None,
            fiberG=round(scale(food.fiberPer100g), 1) if food.fiberPer100g is not None else None,
            sodiumMg=round(scale(food.sodiumMgPer100g)) if food.sodiumMgPer100g is not None else None,
        )

    def calculate_totals(self, items: List[DetectedFoodItem]) -> MealTotals:
        total_weight = sum(i.nutrition.weightG for i in items)
        calories = sum(i.nutrition.calories for i in items)
        protein = round(sum(i.nutrition.proteinG for i in items), 1)
        carbs = round(sum(i.nutrition.carbsG for i in items), 1)
        fat = round(sum(i.nutrition.fatG for i in items), 1)

        missing = set()
        sat_vals = [i.nutrition.saturatedFatG for i in items if i.nutrition.saturatedFatG is not None]
        if len(sat_vals) < len(items):
            missing.add("Saturated fat")
        sugar_vals = [i.nutrition.sugarG for i in items if i.nutrition.sugarG is not None]
        if len(sugar_vals) < len(items):
            missing.add("Sugar")
        fiber_vals = [i.nutrition.fiberG for i in items if i.nutrition.fiberG is not None]
        if len(fiber_vals) < len(items):
            missing.add("Dietary fiber")
        sodium_vals = [i.nutrition.sodiumMg for i in items if i.nutrition.sodiumMg is not None]
        if len(sodium_vals) < len(items):
            missing.add("Sodium")

        return MealTotals(
            totalWeightG=total_weight,
            calories=calories,
            proteinG=protein,
            carbsG=carbs,
            fatG=fat,
            saturatedFatG=round(sum(sat_vals), 1) if sat_vals else None,
            sugarG=round(sum(sugar_vals), 1) if sugar_vals else None,
            fiberG=round(sum(fiber_vals), 1) if fiber_vals else None,
            sodiumMg=sum(sodium_vals) if sodium_vals else None,
            missingNutrients=sorted(missing),
        )
