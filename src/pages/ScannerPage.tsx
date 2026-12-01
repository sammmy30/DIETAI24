import {
  AlertCircle,
  BookmarkCheck,
  Camera,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { MealReport } from '../components/MealReport';
import { DEMO_MEAL_PRESETS } from '../data/demoPresets';
import {
  assessCompleteMeal,
  calculateMealTotals,
} from '../lib/nutritionEngine';
import {
  predictMealFromFile,
  predictMealFromPreset,
  saveMeal,
} from '../services/api';
import type {
  BackendHealthStatus,
  DetectedFoodItem,
  FoodDatabaseEntry,
  MealSlot,
  SavedMeal,
} from '../types/nutrition';

interface ScannerPageProps {
  allFoods: FoodDatabaseEntry[];
  healthStatus: BackendHealthStatus | null;
  initialFile?: File | null;
  initialPresetId?: string | null;
  startWithCamera?: boolean;
  onClearInitialIntent: () => void;
  onMealSaved: (meal: SavedMeal) => void;
}

const BOX_COLORS = ['#1B4332', '#2D6A4F', '#8C5E22', '#26547C', '#7A3A14', '#4A5D4E'];

const SCAN_STEPS = [
  'Validating and preparing meal photo',
  'Detecting individual foods on the plate',
  'Matching dishes to Indian nutrition catalog',
  'Estimating approximate gram portions',
  'Calculating nutrients and meal balance',
];

async function compressImageForUpload(file: File): Promise<File> {
  if (file.size <= 160 * 1024 && file.type === 'image/jpeg') {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 768;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(
            new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), {
              type: 'image/jpeg',
            }),
          );
        },
        'image/jpeg',
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function ScannerPage({
  allFoods,
  healthStatus,
  initialFile,
  initialPresetId,
  startWithCamera,
  onClearInitialIntent,
  onMealSaved,
}: ScannerPageProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noFoodMsg, setNoFoodMsg] = useState<string | null>(null);

  const [engineLabel, setEngineLabel] = useState<string>('');
  const [analysisMode, setAnalysisMode] = useState<'live-vision' | 'demo-preset' | 'manual'>('demo-preset');
  const [items, setItems] = useState<DetectedFoodItem[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [mealName, setMealName] = useState('');
  const [mealDescription, setMealDescription] = useState('');
  const [savingMeal, setSavingMeal] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const analysisSeqRef = useRef(0);
  const mealNameEditedRef = useRef(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleSelectFile = (file: File) => {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const lowerName = (file.name || '').toLowerCase();
    const hasValidExt = /\.(jpe?g|png|webp)$/.test(lowerName);
    const mime = (file.type || '').toLowerCase();

    if (!validTypes.includes(mime) && !hasValidExt) {
      setErrorMsg('Unsupported image format. Please choose a JPG, JPEG, PNG, or WEBP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('This image is larger than 10 MB. Please choose a smaller photo.');
      return;
    }

    stopCamera();
    analysisSeqRef.current += 1;
    mealNameEditedRef.current = false;
    setErrorMsg(null);
    setNoFoodMsg(null);
    setSaveSuccessMsg(null);
    setSelectedPresetId(null);
    setSelectedFile(file);
    setMealName('');
    setMealDescription('');
    setItems([]);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectPreset = async (presetId: string, autoAnalyze = false) => {
    const preset = DEMO_MEAL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    stopCamera();
    analysisSeqRef.current += 1;
    mealNameEditedRef.current = false;
    setErrorMsg(null);
    setNoFoodMsg(null);
    setSaveSuccessMsg(null);
    setSelectedFile(null);
    setSelectedPresetId(preset.id);
    setPreviewUrl(preset.imageUrl);
    setMealName(preset.title);
    setMealDescription(preset.description);
    setItems([]);

    if (autoAnalyze) {
      await runAnalysis(null, preset.id);
    }
  };

  const openCamera = async () => {
    setCameraError(null);
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError(
        'Camera access is unavailable or was declined. You can upload a photo from your device instead.',
      );
    }
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const captured = new File([blob], `meal-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        handleSelectFile(captured);
      },
      'image/jpeg',
      0.9,
    );
  };

  useEffect(() => {
    if (initialFile) {
      handleSelectFile(initialFile);
      onClearInitialIntent();
    } else if (initialPresetId) {
      handleSelectPreset(initialPresetId, true);
      onClearInitialIntent();
    } else if (startWithCamera) {
      openCamera();
      onClearInitialIntent();
    }
  }, [initialFile, initialPresetId, startWithCamera]);

  const runAnalysis = async (fileToAnalyze: File | null, presetToAnalyze: string | null) => {
    if (!fileToAnalyze && !presetToAnalyze) {
      setErrorMsg('Please upload a meal photo or pick one of the Demo Plates first.');
      return;
    }

    const requestSeq = ++analysisSeqRef.current;
    setAnalyzing(true);
    setActiveStep(0);
    setErrorMsg(null);
    setNoFoodMsg(null);
    setSaveSuccessMsg(null);

    const stepInterval = window.setInterval(() => {
      setActiveStep((prev) => (prev < SCAN_STEPS.length - 1 ? prev + 1 : prev));
    }, 320);

    try {
      let result;
      if (presetToAnalyze) {
        result = await predictMealFromPreset(presetToAnalyze);
      } else {
        const fastFile = await compressImageForUpload(fileToAnalyze!);
        result = await predictMealFromFile(fastFile);
      }

      if (requestSeq !== analysisSeqRef.current) return;

      const safeItems = Array.isArray(result?.items) ? result.items : [];
      setActiveStep(SCAN_STEPS.length - 1);
      setEngineLabel(result?.engineLabel || 'Live AI Vision Pipeline');
      setAnalysisMode(result?.mode || 'live-vision');

      if (result?.noFoodDetected || safeItems.length === 0) {
        setItems([]);
        setMealDescription('');
        setNoFoodMsg(
          result?.message ||
            'No recognizable food items were found in this photo. Please try a clearer image.',
        );
      } else {
        setItems(safeItems);
        const preset = presetToAnalyze
          ? DEMO_MEAL_PRESETS.find((p) => p.id === presetToAnalyze)
          : undefined;
        setMealDescription(result?.mealDescription || preset?.description || '');
        if (preset) {
          setMealName(result?.mealTitle || preset.title);
        } else if (!mealNameEditedRef.current) {
          setMealName(
            result?.mealTitle ||
              safeItems
                .slice(0, 3)
                .map((i) => i.foodName)
                .join(', '),
          );
        }
      }
    } catch (err: unknown) {
      if (requestSeq !== analysisSeqRef.current) return;
      const message =
        err instanceof Error
          ? err.message
          : 'Could not analyze the meal right now. Please try again.';
      setErrorMsg(message);
    } finally {
      window.clearInterval(stepInterval);
      if (requestSeq === analysisSeqRef.current) {
        setAnalyzing(false);
      }
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleSelectFile(file);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleSelectFile(file);
  };

  const handleSaveMeal = async () => {
    if (items.length === 0) return;
    setSavingMeal(true);
    setErrorMsg(null);
    setSaveSuccessMsg(null);
    try {
      const hour = new Date().getHours();
      const defaultSlot: MealSlot =
        hour < 11 ? 'Breakfast' : hour < 16 ? 'Lunch' : hour < 19 ? 'Evening snacks' : 'Dinner';
      const saved = await saveMeal({
        mealName: mealName.trim() || items.slice(0, 3).map((i) => i.foodName).join(', '),
        mealCategory: defaultSlot,
        imageUrl: previewUrl || '/src/assets/images/indian_thali_hero_1796144970681.jpg',
        mode: analysisMode,
        items,
      });
      onMealSaved(saved);
      setSaveSuccessMsg(`Saved "${saved.mealName}" to your meal journal.`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save meal.');
    } finally {
      setSavingMeal(false);
    }
  };

  const totals = calculateMealTotals(items);
  const overallAssessment = assessCompleteMeal(items, totals);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#52796F]">AI Meal Scanner</p>
          <h1 className="font-display text-3xl font-extrabold text-[#18241E] mt-1">
            Scan &amp; Understand Your Plate
          </h1>
          <p className="text-sm text-[#52635A] mt-1">
            Upload a meal photo or capture one with your camera. We detect every dish separately.
          </p>
        </div>

        {healthStatus && (
          <div className="text-xs text-[#52635A] bg-white border border-[#D9E6DC] rounded-xl px-3.5 py-2">
            Engine:{' '}
            <strong className="text-[#1B4332]">
              {healthStatus.mode === 'live-vision-pipeline'
                ? 'Live AI Vision + Demo Plates'
                : 'Explicit Demo Mode'}
            </strong>
          </div>
        )}
      </div>

      {/* Input & Preview Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#D9E6DC] p-5 sm:p-6 space-y-4">
          {cameraOpen ? (
            <div className="space-y-4">
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2.5 rounded-xl border border-[#D9E6DC] text-sm font-medium text-[#18241E] hover:bg-[#FAF8F3] cursor-pointer"
                >
                  Cancel Camera
                </button>
                <button
                  type="button"
                  onClick={captureFromCamera}
                  className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>Capture Photo</span>
                </button>
              </div>
            </div>
          ) : !previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-colors ${
                isDragging
                  ? 'border-[#1B4332] bg-[#E7F1EA]/70'
                  : 'border-[#B7D6C2] bg-[#F1F7F2]/60'
              }`}
            >
              <Upload className="w-10 h-10 text-[#1B4332] mx-auto mb-3" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#18241E]">Drop your meal photo here</h2>
              <p className="text-sm text-[#52635A] mt-1">
                Supports JPG, JPEG, PNG, and WEBP up to 10 MB
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <label className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#143326] transition-colors flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Choose Photo</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onClick={(e) => {
                      e.currentTarget.value = '';
                    }}
                    onChange={handleFileInput}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={openCamera}
                  className="px-5 py-2.5 min-h-[44px] rounded-xl bg-white border border-[#D9E6DC] text-[#18241E] text-sm font-semibold hover:bg-[#FAF8F3] transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#52796F]" aria-hidden="true" />
                  <span>Use Camera</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Image + Multi-Food Bounding Box Overlay */}
              <div className="rounded-2xl overflow-hidden bg-[#E7F1EA] border border-[#D9E6DC] flex justify-center">
                <div className="relative inline-block max-w-full">
                  <img
                    src={previewUrl}
                    alt="Selected meal for nutritional analysis"
                    referrerPolicy="no-referrer"
                    className="block max-h-[460px] w-auto max-w-full"
                  />

                  {items.map((item, idx) => {
                    const color = BOX_COLORS[idx % BOX_COLORS.length];
                    const isHighlighted = highlightedId === item.detectionId;
                    return (
                      <button
                        key={item.detectionId}
                        type="button"
                        onClick={() =>
                          setHighlightedId(isHighlighted ? null : item.detectionId)
                        }
                        aria-label={`${item.foodName}, ${Math.round(item.confidence * 100)}% confidence`}
                        style={{
                          left: `${item.bbox.x}%`,
                          top: `${item.bbox.y}%`,
                          width: `${item.bbox.width}%`,
                          height: `${item.bbox.height}%`,
                          borderColor: color,
                        }}
                        className={`absolute rounded-lg border-2 transition-transform cursor-pointer ${
                          isHighlighted ? 'ring-4 ring-white/80 z-20 scale-[1.01]' : 'z-10'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: color }}
                          className="absolute -top-6 left-0 px-2 py-0.5 rounded text-[11px] font-semibold text-white whitespace-nowrap shadow-sm"
                        >
                          {idx + 1}. {item.foodName} ({Math.round(item.confidence * 100)}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Bar below Preview */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-4 py-2.5 rounded-xl border border-[#D9E6DC] bg-[#FAF8F3] text-sm font-medium text-[#18241E] hover:bg-[#E7F1EA] transition-colors flex items-center gap-2 cursor-pointer">
                    <RefreshCw className="w-4 h-4 text-[#52796F]" aria-hidden="true" />
                    <span>Replace Image</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onClick={(e) => {
                        e.currentTarget.value = '';
                      }}
                      onChange={handleFileInput}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setSelectedPresetId(null);
                      setPreviewUrl('');
                      setMealName('');
                      setMealDescription('');
                      setItems([]);
                      setErrorMsg(null);
                      setNoFoodMsg(null);
                    }}
                    aria-label="Clear selected photo"
                    className="px-3 py-2.5 rounded-xl border border-[#D9E6DC] text-sm text-[#52635A] hover:text-[#18241E] cursor-pointer flex items-center gap-1"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => runAnalysis(selectedFile, selectedPresetId)}
                  className="px-6 py-3 min-h-[44px] rounded-xl bg-[#1B4332] text-white text-sm font-bold hover:bg-[#143326] disabled:opacity-60 transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Analyzing Meal...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Analyze My Meal</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {cameraError && (
            <div className="p-3.5 rounded-xl bg-[#FDF4ED] border border-[#ECCBB3] text-sm text-[#7A3A14]">
              {cameraError}
            </div>
          )}

          {analyzing && (
            <div className="p-4 rounded-xl bg-[#F1F7F2] border border-[#D9E6DC] space-y-2">
              <div className="text-sm font-semibold text-[#1B4332]">
                Step {activeStep + 1} of {SCAN_STEPS.length}: {SCAN_STEPS[activeStep]}
              </div>
              <div className="h-1.5 w-full bg-[#D9E6DC] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1B4332] transition-all duration-300"
                  style={{ width: `${((activeStep + 1) / SCAN_STEPS.length) * 100}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-[#FDF4ED] border border-[#ECCBB3] text-sm text-[#7A3A14] flex items-start gap-2.5"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">Could not complete image scan</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {noFoodMsg && (
            <div className="p-4 rounded-xl bg-[#FEF7EC] border border-[#F0D9B5] text-sm text-[#6E450A] flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">No food items recognized</p>
                <p className="mt-0.5">{noFoodMsg}</p>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Single Sample Plate Demo */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-[#D9E6DC] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#18241E]">Try a Sample Indian Plate</h2>
            <p className="text-sm text-[#52635A] mt-0.5">
              See an instant nutritional breakdown with a calibrated sample plate.
            </p>
          </div>

          <div className="space-y-3">
            {DEMO_MEAL_PRESETS.slice(0, 1).map((preset) => {
              const active = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id, true)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-colors flex items-center gap-3.5 cursor-pointer ${
                    active
                      ? 'bg-[#E7F1EA] border-[#1B4332]'
                      : 'bg-[#FAF8F3] border-[#D9E6DC] hover:bg-[#F1F7F2]'
                  }`}
                >
                  <img
                    src={preset.imageUrl}
                    alt={preset.title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-16 rounded-xl object-cover shrink-0 bg-[#E7F1EA]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[#52796F]">Sample Plate</div>
                    <div className="font-semibold text-sm text-[#18241E] truncate">
                      {preset.title}
                    </div>
                    <div className="text-xs text-[#52635A] line-clamp-2 mt-0.5">
                      {preset.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E6EFE8]">
            <p className="text-xs text-[#52635A] leading-relaxed">
              Portion weights are estimates from 2D visual cues rather than exact scale measurements.
            </p>
          </div>
        </aside>
      </div>

      {/* Results & Save Meal Section */}
      {items.length > 0 && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-[#D9E6DC] p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label htmlFor="save-meal-name" className="block text-xs font-medium text-[#52635A] mb-1">
                Food / Meal Name
              </label>
              <input
                id="save-meal-name"
                type="text"
                value={mealName}
                onChange={(e) => {
                  mealNameEditedRef.current = true;
                  setMealName(e.target.value);
                }}
                placeholder="e.g. Chicken Biryani"
                className="w-full h-11 px-3.5 rounded-xl border border-[#D9E6DC] bg-[#FAF8F3] text-sm text-[#18241E]"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveMeal}
                disabled={savingMeal}
                className="h-11 px-6 rounded-xl bg-[#1B4332] text-white text-sm font-bold hover:bg-[#143326] disabled:opacity-60 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                <span>{savingMeal ? 'Saving...' : 'Save Meal'}</span>
              </button>
            </div>
          </div>

          {saveSuccessMsg && (
            <div className="p-4 rounded-2xl bg-[#E7F1EA] border border-[#B7D6C2] text-sm text-[#143326] font-medium flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}

          {engineLabel && (
            <div className="text-xs text-[#52635A]">
              Analysis Source: <strong className="text-[#18241E]">{engineLabel}</strong>
            </div>
          )}

          <MealReport
            mealTitle={mealName}
            mealDescription={mealDescription}
            totals={totals}
            overallAssessment={overallAssessment}
          />
        </div>
      )}
    </div>
  );
}
