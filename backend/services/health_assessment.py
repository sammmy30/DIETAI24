from typing import List
from schemas.nutrition import (
    DetectedFoodItem,
    FoodDatabaseEntry,
    HealthAssessmentResult,
    ItemHealthAssessment,
    MealTotals,
    PortionNutrition,
)


class HealthAssessmentService:
    GUIDANCE_NOTE = (
        "General nutritional guidance based on estimated portions and IFCT/ICMR reference values—not medical advice."
    )

    def assess_item(self, food: FoodDatabaseEntry, portion: PortionNutrition) -> ItemHealthAssessment:
        flags: List[str] = []
        if portion.sugarG is not None and portion.sugarG >= 12:
            flags.append("High in added sugar")
        if portion.sodiumMg is not None and portion.sodiumMg >= 450:
            flags.append("High in sodium")
        if portion.saturatedFatG is not None and portion.saturatedFatG >= 5:
            flags.append("High in saturated fat")
        if (
            portion.fiberG is not None
            and portion.fiberG < 1.2
            and portion.calories >= 120
            and food.category not in {"Dairy", "Non-vegetarian foods"}
        ):
            flags.append("Low in fiber")

        if any(f in flags for f in ("High in added sugar", "High in saturated fat", "High in sodium")):
            label = flags[0]
            explanation = f"Higher in {label.replace('High in ', '').lower()} for a {portion.weightG} g serving."
        elif (portion.proteinG >= 6 or (portion.fiberG is not None and portion.fiberG >= 3.2)) and portion.calories <= 280:
            label = "Generally nutrient-rich"
            explanation = f"Provides {portion.proteinG} g protein and steady nutrients relative to calories."
        elif "Low in fiber" in flags and portion.fatG >= 10:
            label = "Enjoy in moderation"
            explanation = "Higher energy density with lower fiber; pairs well with vegetables or lentils."
        elif "Low in fiber" in flags:
            label = "Low in fiber"
            explanation = "Useful energy source; adding vegetables or dal raises meal fiber."
        else:
            label = "Balanced choice"
            explanation = f"Moderate energy ({portion.calories} kcal) for a {portion.weightG} g portion."

        return ItemHealthAssessment(
            label=label,
            secondaryFlags=[f for f in flags if f != label],
            explanation=explanation,
        )

    def assess_meal(self, items: List[DetectedFoodItem], totals: MealTotals) -> HealthAssessmentResult:
        if not items:
            return HealthAssessmentResult(
                label="Balanced choice",
                highlights=[],
                explanation="Add or detect food items to review meal nutritional balance.",
                suggestions=["Upload a meal photo or add items manually."],
                guidanceNote=self.GUIDANCE_NOTE,
            )

        categories = {i.category for i in items}
        highlights: List[str] = []
        suggestions: List[str] = []

        if totals.sugarG is not None and totals.sugarG >= 18:
            highlights.append("High in added sugar")
        if totals.sodiumMg is not None and totals.sodiumMg >= 1100:
            highlights.append("High in sodium")
        if totals.saturatedFatG is not None and totals.saturatedFatG >= 12:
            highlights.append("High in saturated fat")
        if totals.fiberG is not None and totals.fiberG < 4 and totals.calories >= 250:
            highlights.append("Low in fiber")

        has_veg_or_fruit = any(c in {"Vegetables", "Fruits"} for c in categories) or any(
            i.foodId in {"sambar", "vegetable-curry", "bhindi-sabzi", "aloo-gobi"} for i in items
        )
        if not has_veg_or_fruit:
            suggestions.append("Adding a vegetable curry, salad, or fresh fruit could improve fiber and nutrient variety.")
        if totals.proteinG < 14:
            suggestions.append("Including dal, curd, paneer, or lean protein helps improve meal protein balance.")
        if not suggestions:
            suggestions.append("Well-rounded mix of food groups and fiber across your plate.")

        if totals.proteinG >= 14 and (totals.fiberG or 0) >= 6 and not highlights and len(categories) >= 2:
            label = "Generally nutrient-rich"
            explanation = f"Combines {len(categories)} food groups with {totals.proteinG} g protein and {totals.fiberG} g fiber."
        elif any(h.startswith("High in") for h in highlights):
            label = "Enjoy in moderation"
            explanation = f"Provides {totals.calories} kcal with higher {', '.join(h.replace('High in ', '').lower() for h in highlights)}."
        elif "Low in fiber" in highlights:
            label = "Low in fiber"
            explanation = f"Provides {totals.carbsG} g carbohydrates and {totals.proteinG} g protein, with {totals.fiberG or 0} g fiber."
        else:
            label = "Balanced choice"
            explanation = f"Provides {totals.calories} kcal, {totals.proteinG} g protein, and {totals.carbsG} g carbs."

        return HealthAssessmentResult(
            label=label,
            highlights=highlights,
            explanation=explanation,
            suggestions=suggestions,
            guidanceNote=self.GUIDANCE_NOTE,
        )
