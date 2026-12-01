import json
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from models.db_models import MealRecord
from schemas.nutrition import (
    BoundingBox,
    DetectedFoodItem,
    HealthStatusResponse,
    MealAnalysisResponse,
    MealCreateRequest,
    SavedMealResponse,
)
from services.food_classifier import FoodClassifier
from services.food_detector import FoodDetector
from services.health_assessment import HealthAssessmentService
from services.image_processor import ImageProcessor, ImageValidationError
from services.nutrition_calculator import NutritionCalculator
from services.portion_estimator import PortionEstimator

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="DIETAI24 Nutrition Intelligence API",
    description="Indian Food Multi-Item Detection, Portion Estimation & IFCT/ICMR Nutrition Engine",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

image_processor = ImageProcessor()
food_detector = FoodDetector()
food_classifier = FoodClassifier()
portion_estimator = PortionEstimator()
nutrition_calculator = NutritionCalculator()
health_service = HealthAssessmentService()

DEMO_PLATES = {
    "demo-thali": [
        ("dal-tadka", "Yellow Dal Tadka", 130, 0.94, BoundingBox(x=38, y=10, width=22, height=30)),
        ("vegetable-curry", "Mixed Vegetable Curry", 110, 0.89, BoundingBox(x=59, y=21, width=22, height=27)),
        ("chapati", "Chapati (2 pcs)", 70, 0.96, BoundingBox(x=23, y=27, width=20, height=41)),
        ("steamed-rice", "Steamed White Rice", 140, 0.97, BoundingBox(x=41, y=41, width=21, height=28)),
        ("curd", "Fresh Curd (Dahi)", 60, 0.91, BoundingBox(x=28, y=65, width=18, height=21)),
        ("cucumber-salad", "Cucumber & Onion Salad", 80, 0.88, BoundingBox(x=61, y=52, width=20, height=25)),
    ],
    "demo-south-indian": [
        ("idli", "Idli (2 pcs)", 120, 0.96, BoundingBox(x=15, y=35, width=31, height=37)),
        ("masala-dosa", "Masala Dosa", 180, 0.92, BoundingBox(x=44, y=41, width=32, height=36)),
        ("sambar", "Vegetable Sambar", 120, 0.90, BoundingBox(x=32, y=12, width=22, height=28)),
        ("coconut-chutney", "Coconut Chutney", 45, 0.86, BoundingBox(x=58, y=21, width=19, height=25)),
    ],
}


@app.get("/health", response_model=HealthStatusResponse)
def health_check():
    live_mode = food_detector.weights_loaded and food_classifier.weights_loaded
    return HealthStatusResponse(
        status="ok",
        database="sqlite" if engine.url.drivername.startswith("sqlite") else engine.url.drivername,
        mode="real-ai" if live_mode else "demo-mode",
        yoloWeightsLoaded=food_detector.weights_loaded,
        mobilenetWeightsLoaded=food_classifier.weights_loaded,
        foodsCount=len(nutrition_calculator.foods),
        message=(
            "YOLO and MobileNetV3 weights loaded."
            if live_mode
            else "Running in explicit demo mode until trained YOLO and MobileNetV3 weights are mounted."
        ),
    )


@app.post("/predict", response_model=MealAnalysisResponse)
async def predict_meal(
    image: Optional[UploadFile] = File(default=None),
    presetId: Optional[str] = Form(default=None),
):
    if presetId:
        seeds = DEMO_PLATES.get(presetId)
        if not seeds:
            raise HTTPException(status_code=404, detail="Demo meal preset not found.")

        items = []
        for idx, (food_id, label, grams, conf, bbox) in enumerate(seeds, start=1):
            food = nutrition_calculator.match_food(food_id)
            if not food:
                continue
            portion = nutrition_calculator.calculate_portion(food, grams)
            item_health = health_service.assess_item(food, portion)
            items.append(
                DetectedFoodItem(
                    detectionId=f"det-{presetId}-{idx}",
                    detectedLabel=label,
                    foodId=food.id,
                    foodName=food.name,
                    category=food.category,
                    confidence=conf,
                    uncertain=conf < 0.75,
                    portionEstimateNote=f"Approximate visual estimate (~{grams} g; {food.portionLabel})",
                    estimatedGrams=grams,
                    bbox=bbox,
                    nutrition=portion,
                    health=item_health,
                )
            )
        totals = nutrition_calculator.calculate_totals(items)
        overall = health_service.assess_meal(items, totals)
        return MealAnalysisResponse(
            analysisId=f"demo-{uuid.uuid4().hex[:8]}",
            mode="demo-preset",
            engineLabel="Explicit Demo Mode (Calibrated Sample Meal)",
            imageWidth=1200,
            imageHeight=900,
            items=items,
            totals=totals,
            overallAssessment=overall,
        )

    if image is None:
        raise HTTPException(status_code=400, detail="Please upload a JPG, PNG, or WEBP meal image.")

    raw_bytes = await image.read()
    try:
        processed_img, orig_size = image_processor.validate_and_preprocess(raw_bytes)
    except ImageValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not food_detector.weights_loaded:
        raise HTTPException(
            status_code=503,
            detail="Trained YOLO/MobileNetV3 weights are not mounted yet. Use Demo Meal mode or connect trained weights.",
        )

    raw_boxes = food_detector.detect(processed_img)
    if not raw_boxes:
        empty_totals = nutrition_calculator.calculate_totals([])
        return MealAnalysisResponse(
            analysisId=f"ai-{uuid.uuid4().hex[:8]}",
            mode="real-ai",
            engineLabel="YOLO + MobileNetV3 Pipeline",
            imageWidth=orig_size[0],
            imageHeight=orig_size[1],
            items=[],
            totals=empty_totals,
            overallAssessment=health_service.assess_meal([], empty_totals),
            noFoodDetected=True,
            message="No recognizable food items were detected in this photo.",
        )

    items = []
    for idx, box in enumerate(raw_boxes, start=1):
        cls_res = food_classifier.classify_crop(
            box.crop or processed_img, box.detector_label, box.confidence
        )
        matched = nutrition_calculator.match_food(cls_res.predicted_label)
        bbox = BoundingBox(x=box.x, y=box.y, width=box.width, height=box.height)
        est = portion_estimator.estimate_grams(bbox, matched)
        if matched:
            portion = nutrition_calculator.calculate_portion(matched, est.estimated_grams)
            item_health = health_service.assess_item(matched, portion)
            items.append(
                DetectedFoodItem(
                    detectionId=f"det-{idx}",
                    detectedLabel=cls_res.predicted_label,
                    foodId=matched.id,
                    foodName=matched.name,
                    category=matched.category,
                    confidence=cls_res.confidence,
                    uncertain=cls_res.uncertain,
                    uncertaintyNote=cls_res.uncertainty_note,
                    portionEstimateNote=est.portion_note,
                    estimatedGrams=est.estimated_grams,
                    bbox=bbox,
                    nutrition=portion,
                    health=item_health,
                )
            )

    totals = nutrition_calculator.calculate_totals(items)
    overall = health_service.assess_meal(items, totals)
    return MealAnalysisResponse(
        analysisId=f"ai-{uuid.uuid4().hex[:8]}",
        mode="real-ai",
        engineLabel="YOLO + MobileNetV3 Pipeline",
        imageWidth=orig_size[0],
        imageHeight=orig_size[1],
        items=items,
        totals=totals,
        overallAssessment=overall,
    )


@app.get("/foods")
def list_foods(search: str = "", category: str = ""):
    foods = nutrition_calculator.search_foods(search=search, category=category)
    return {"foods": foods, "total": len(foods)}


@app.get("/nutrition/{food_name}")
def get_nutrition(food_name: str, grams: float = 100.0):
    food = nutrition_calculator.match_food(food_name)
    if not food:
        raise HTTPException(status_code=404, detail=f"Food '{food_name}' not found in nutrition database.")
    portion = nutrition_calculator.calculate_portion(food, grams)
    item_health = health_service.assess_item(food, portion)
    return {"food": food, "portion": portion, "health": item_health}


@app.post("/meals", response_model=dict)
def save_meal(payload: MealCreateRequest, db: Session = Depends(get_db)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="Meal must contain at least one food item.")

    totals = nutrition_calculator.calculate_totals(payload.items)
    assessment = health_service.assess_meal(payload.items, totals)
    meal_id = f"meal-{uuid.uuid4().hex[:10]}"
    now = datetime.now(timezone.utc)
    meal_name = (payload.mealName or "").strip() or ", ".join(i.foodName for i in payload.items[:3])

    record = MealRecord(
        id=meal_id,
        meal_name=meal_name,
        meal_category=payload.mealCategory,
        image_url=payload.imageUrl,
        scanned_at=now,
        mode=payload.mode,
        items_json=json.dumps([i.model_dump() for i in payload.items]),
        totals_json=json.dumps(totals.model_dump()),
        assessment_json=json.dumps(assessment.model_dump()),
    )
    db.add(record)
    db.commit()

    return {
        "meal": SavedMealResponse(
            id=meal_id,
            mealName=meal_name,
            mealCategory=payload.mealCategory,
            imageUrl=payload.imageUrl,
            scannedAt=now.isoformat(),
            mode=payload.mode,
            items=payload.items,
            totals=totals,
            overallAssessment=assessment,
        )
    }


@app.get("/meals")
def list_meals(db: Session = Depends(get_db)):
    rows = db.query(MealRecord).order_by(MealRecord.scanned_at.desc()).all()
    meals = [
        SavedMealResponse(
            id=row.id,
            mealName=row.meal_name,
            mealCategory=row.meal_category,
            imageUrl=row.image_url,
            scannedAt=row.scanned_at.isoformat(),
            mode=row.mode,
            items=json.loads(row.items_json),
            totals=json.loads(row.totals_json),
            overallAssessment=json.loads(row.assessment_json),
        )
        for row in rows
    ]
    return {"meals": meals}


@app.delete("/meals/{meal_id}")
def delete_meal(meal_id: str, db: Session = Depends(get_db)):
    row = db.query(MealRecord).filter(MealRecord.id == meal_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Meal not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": meal_id}
