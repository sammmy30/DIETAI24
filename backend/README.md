# DIETAI24 Python FastAPI Backend

Modular FastAPI + SQLAlchemy backend for Indian food multi-object detection, classification, portion weight estimation, and IFCT/ICMR-grounded nutrition calculation.

## Architecture

- `main.py` — FastAPI application and endpoints (`/health`, `/predict`, `/foods`, `/nutrition/{food_name}`, `/meals`, `/meals/{meal_id}`)
- `database.py` — SQLAlchemy session/engine setup (defaults to SQLite, upgradeable to PostgreSQL via `DATABASE_URL`)
- `services/image_processor.py` — Format, size, EXIF, and resolution validation
- `services/food_detector.py` — YOLO multi-food bounding-box detection interface (`YOLO_WEIGHTS_PATH`)
- `services/food_classifier.py` — MobileNetV3 crop classifier interface (`MOBILENET_WEIGHTS_PATH`)
- `services/portion_estimator.py` — Portion gram estimation module (ready for RGB-D / reference-object calibration)
- `services/nutrition_calculator.py` — Portion nutrient scaling from `data/indian_food_nutrition.csv`
- `services/health_assessment.py` — Balanced, non-judgmental nutritional assessment

## Running Locally

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Connecting Trained Model Weights

1. Place your trained YOLO `.pt` weights at `backend/models/yolo_indian_food.pt` (or set `YOLO_WEIGHTS_PATH`).
2. Place your TorchScript MobileNetV3 `.pth` model at `backend/models/mobilenetv3_indian_food.pth` (or set `MOBILENET_WEIGHTS_PATH`).
3. Restart `uvicorn`; `/health` will automatically switch `mode` from `demo-mode` to `real-ai`.
