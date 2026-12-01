

# DIETAI24 — AI-Powered Indian Food Nutrition Intelligence

**Live Application:** https://dietai24-frontend.onrender.com  
**Application Server:** https://dietai24-backend.onrender.com

## Overview

DIETAI24 is a full-stack, AI-powered Indian food recognition and nutrition analysis application. It combines Google Gemini Vision, multi-food recognition, visual portion estimation, and IFCT 2017 / ICMR-NIN nutritional references to transform meal images into structured nutritional insights.

It identifies individual dishes, estimates serving quantities, and generates nutritional breakdowns through an interactive AI Meal Scanner, Nutrition Dashboard, and Meal Journal.

## Complete Features & Descriptions

### 1. AI-Powered Meal Image Analysis (`POST /api/predict`)

- **Gemini Vision Integration:** Uses Google's Gemini Vision to analyze uploaded meal images and recognize visible food items.
- **Multi-Food Recognition:** Identifies multiple dishes within a single image, including combinations such as rice, dal, chapati, sabzi, and curd.
- **Image Upload:** Supports JPG, JPEG, PNG, and WEBP formats, with an upload limit of 10 MB.
- **Camera Capture:** Allows users to capture meal photographs directly through their device camera.
- **Sample Meal Demonstration:** Includes a Homestyle North Indian Vegetarian Thali with sample nutritional information.
- **Live AI Vision:** Supports AI-powered image analysis alongside sample demonstration plates.

### 2. Intelligent Portion Estimation & Nutrition Analysis

- **Visual Portion Estimation:** Estimates approximate food quantities in grams using 2D visual information from meal images.
- **Quantity-Based Processing:** Uses estimated serving quantities to calculate nutritional contributions for individual food items.
- **Macronutrient Analysis:** Presents estimated calories, protein, carbohydrates, and fats.
- **Additional Nutrients:** Includes fiber and sugar information where available.
- **Indian Food Composition References:** Uses available nutritional information grounded in IFCT 2017 / ICMR-NIN references.
- **Complete Meal Breakdown:** Organizes recognized food items and their estimated nutritional values into a structured meal analysis.

### 3. Food Database & Nutrition Lookup

- `GET /api/foods` — Retrieves available food information.
- `GET /api/nutrition/:foodName` — Retrieves nutritional details for a selected food.
- Provides food-related information to support the application's nutritional analysis.

### 4. Meal Journal & Record Management (`/api/meals`)

- **Meal Saving:** Stores meal records for future reference.
- **Meal History:** Retrieves previously saved meal information.
- **Record Management:** Allows users to manage and delete saved meal entries.
- **Nutrition Tracking:** Connects recorded meals with the application's nutrition dashboard.

### 5. Nutrition Dashboard & Analytics (`/api/analytics`)

- **Daily Nutrition Overview:** Presents nutritional information through the dashboard.
- **Nutrition Visualization:** Uses Recharts to display nutritional data through graphical components.
- **Meal Insights:** Provides an overview of recorded meal information.
- **Profile Management:** Supports retrieving and updating user profile details.

### 6. Responsive User Interface

- Developed using React, TypeScript, Vite, and Tailwind CSS.
- Includes dedicated **Home, Scanner, Journal, and Analytics** sections.
- Provides an intuitive interface for uploading and analyzing meal images.
- Features a responsive layout designed for desktop and mobile devices.

## Technology Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS
- **Backend:** Node.js, Express.js, TypeScript
- **AI & Vision:** Google Gemini Vision, Google GenAI SDK
- **Database:** SQLite
- **Image Processing:** Multer
- **Data Visualization:** Recharts
- **Additional Service:** Python, FastAPI
- **Development Tools:** npm, Git, GitHub
- **Cloud Deployment:** Render

## AI Processing Workflow

The application follows an image-to-nutrition processing pipeline:

1. **Image Acquisition** — User uploads a meal photograph or captures one using the camera.
2. **Image Analysis** — Gemini Vision processes the image to identify visible food items.
3. **Food Recognition** — Individual dishes are identified and organized.
4. **Portion Estimation** — Approximate serving quantities are estimated using visual cues.
5. **Nutrition Processing** — Nutritional information is generated using identified food items and estimated portions.
6. **Results Presentation** — The application displays a structured nutritional breakdown.
7. **Meal Management** — Meal information can be saved and accessed through the meal journal.

## API Endpoints

The application uses REST APIs for communication between the frontend and application server.

**System**
- `GET /api/health` — Checks application server status.

**Food Recognition & Nutrition**
- `POST /api/predict` — Processes uploaded meal images.
- `GET /api/foods` — Retrieves food information.
- `GET /api/nutrition/:foodName` — Retrieves nutritional details.

**Meal Management**
- `GET /api/meals` — Retrieves saved meal records.
- `POST /api/meals` — Saves meal information.
- `DELETE /api/meals/:mealId` — Deletes a meal record.

**User Profile & Analytics**
- `GET /api/profile` — Retrieves profile information.
- `PUT /api/profile` — Updates profile information.
- `GET /api/analytics` — Retrieves nutrition analytics.

## Local Setup & Installation

### Prerequisites

- Node.js and npm
- Google Gemini API key
- Python 3.10+ (for the additional FastAPI service, if required)

### 1. Clone the Repository

```bash
git clone https://github.com/sammmy30/DIETAI24.git
cd DIETAI24
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```env
APP_URL=http://localhost:3000
GEMINI_API_KEY=your_gemini_api_key
SQLITE_DB_PATH=dietai24.db
VITE_API_BASE_URL=
```

Replace the placeholder with your Gemini API key. Keep your `.env` file private and never commit it to GitHub.

### 4. Run the Application

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 5. Production Build

```bash
npm run build
npm run start
```

## Deployment

- **Frontend:** Deployed on Render using the Vite production build – [DIETAI24 Frontend](https://dietai24-frontend.onrender.com).
- **Backend:** Deployed on Render via `render.yaml` using the Node.js and Express application server – [DIETAI24 Backend](https://dietai24-backend.onrender.com).

## License & Disclaimer

**License:** Refer to the repository's LICENSE file for permissions regarding usage, modification, and distribution. If no license is included, the project remains under its default copyright protection.

**Nutrition Disclaimer:** Food recognition, portion weights, and nutritional values are estimates based on image analysis and available nutritional references. Portion estimation uses 2D visual cues and does not represent exact scale measurements. Results may vary depending on image quality, ingredients, preparation methods, and serving sizes. DIETAI24 is intended for general nutritional awareness and does not replace professional dietary or medical advice.

---

<p align="center">

**DIETAI24**

*From Food Image to Complete Nutritional Analysis.*

</p>

