from typing import List, Optional
from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x: float
    y: float
    width: float
    height: float


class FoodDatabaseEntry(BaseModel):
    id: str
    name: str
    aliases: List[str] = []
    category: str
    dietaryType: str
    defaultPortionG: float
    portionLabel: str
    source: str
    measurementType: str
    caloriesPer100g: float
    proteinPer100g: float
    carbsPer100g: float
    fatPer100g: float
    saturatedFatPer100g: Optional[float] = None
    sugarPer100g: Optional[float] = None
    fiberPer100g: Optional[float] = None
    sodiumMgPer100g: Optional[float] = None


class PortionNutrition(BaseModel):
    weightG: int
    calories: int
    proteinG: float
    carbsG: float
    fatG: float
    saturatedFatG: Optional[float] = None
    sugarG: Optional[float] = None
    fiberG: Optional[float] = None
    sodiumMg: Optional[int] = None


class ItemHealthAssessment(BaseModel):
    label: str
    secondaryFlags: List[str] = []
    explanation: str


class DetectedFoodItem(BaseModel):
    detectionId: str
    detectedLabel: str
    foodId: Optional[str] = None
    foodName: str
    category: str
    confidence: float = Field(ge=0.0, le=1.0)
    uncertain: bool = False
    uncertaintyNote: Optional[str] = None
    portionEstimateNote: str
    estimatedGrams: int
    bbox: BoundingBox
    nutrition: PortionNutrition
    health: ItemHealthAssessment


class MealTotals(BaseModel):
    totalWeightG: int
    calories: int
    proteinG: float
    carbsG: float
    fatG: float
    saturatedFatG: Optional[float] = None
    sugarG: Optional[float] = None
    fiberG: Optional[float] = None
    sodiumMg: Optional[int] = None
    missingNutrients: List[str] = []


class HealthAssessmentResult(BaseModel):
    label: str
    highlights: List[str] = []
    explanation: str
    suggestions: List[str] = []
    guidanceNote: str


class MealAnalysisResponse(BaseModel):
    analysisId: str
    mode: str
    engineLabel: str
    imageWidth: int
    imageHeight: int
    items: List[DetectedFoodItem]
    totals: MealTotals
    overallAssessment: HealthAssessmentResult
    noFoodDetected: bool = False
    message: Optional[str] = None


class MealCreateRequest(BaseModel):
    mealName: Optional[str] = None
    mealCategory: str = "Lunch"
    imageUrl: str = ""
    mode: str = "demo-preset"
    items: List[DetectedFoodItem]


class SavedMealResponse(BaseModel):
    id: str
    mealName: str
    mealCategory: str
    imageUrl: str
    scannedAt: str
    mode: str
    items: List[DetectedFoodItem]
    totals: MealTotals
    overallAssessment: HealthAssessmentResult


class HealthStatusResponse(BaseModel):
    status: str
    database: str
    mode: str
    yoloWeightsLoaded: bool
    mobilenetWeightsLoaded: bool
    foodsCount: int
    message: str
