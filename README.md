# DIETAI24 — AI-Powered Indian Food Nutrition Intelligence

**From Food Image to Complete Nutritional Analysis.**

DIETAI24 helps users photograph or upload any Indian meal, identify multiple food items on the plate, estimate approximate portion weights in grams, calculate database-grounded calories and nutrients (IFCT 2017 / ICMR-NIN), and understand meal balance without clutter or judgment.

## Project Structure

```
DIETAI24/
  src/                  # React + Vite + TypeScript + Tailwind CSS frontend
    components/         # Modular UI components (TopBar, MealReport, HealthAssessment, etc.)
    pages/              # Home, Scanner, FoodExplorer, MealJournal, Analytics
    services/           # Typed API client (/api/*)
    lib/                # Pure nutrition math, health assessment, and unit tests
    data/               # IFCT/ICMR-grounded Indian food nutrition catalog & demo presets
    types/              # Shared TypeScript interfaces
  server.ts             # Express + Node SQLite + Server-Side Vision API + Vite dev server (port 3000)
  backend/              # Standalone modular Python FastAPI backend
    main.py             # FastAPI endpoints (/health, /predict, /foods, /nutrition/{food_name}, /meals)
    database.py         # SQLAlchemy configuration (SQLite default, PostgreSQL ready)
    models/             # ORM models
    schemas/            # Pydantic validation schemas
    services/           # ImageProcessor, FoodDetector (YOLO), FoodClassifier (MobileNetV3), PortionEstimator, NutritionCalculator, HealthAssessment
    data/               # indian_food_nutrition.csv
```

## Running the Full-Stack App (Port 3000)

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

### Running Unit Tests

```bash
npx --yes tsx --test src/lib/nutritionEngine.test.ts
```

## Running the Standalone Python FastAPI Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## API Endpoints

- `GET /api/health` (and `/health`) — Service & AI engine mode status (`live-vision-pipeline` vs `demo-mode`, YOLO/MobileNetV3 weight status)
- `POST /api/predict` (and `/predict`) — Multi-food detection, classification, bounding boxes, gram estimates & nutrition calculation
- `GET /api/foods` (and `/foods`) — Searchable & category-filterable Indian food database
- `GET /api/nutrition/{foodName}` (and `/nutrition/{foodName}`) — Per-portion nutrition calculation
- `GET /api/meals`, `POST /api/meals`, `DELETE /api/meals/{mealId}` — SQLite meal journal persistence
- `GET /api/profile`, `PUT /api/profile` — Lightweight Name + Age + Goal settings
- `GET /api/analytics`, `GET /api/recommendations` — Daily/weekly summaries & DB-backed suggestions

## Deployment

- **Frontend (Vercel)**: `vercel.json` is preconfigured (`npm run build` -> `dist/`). Set `VITE_API_BASE_URL` if pointing to a separate backend URL.
- **Backend (Render)**: `render.yaml` is preconfigured for `backend/` (`uvicorn main:app --host 0.0.0.0 --port $PORT`). Upgrade SQLite to PostgreSQL by setting `DATABASE_URL=postgresql+psycopg2://...`.
