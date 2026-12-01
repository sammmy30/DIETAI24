import os
from dataclasses import dataclass
from typing import Optional
from PIL import Image


@dataclass
class ClassificationResult:
    predicted_label: str
    confidence: float
    uncertain: bool
    uncertainty_note: Optional[str] = None


class FoodClassifier:
    """
    MobileNetV3 food classifier interface for cropped multi-food regions.
    """

    CONFIDENCE_THRESHOLD = 0.72

    def __init__(self, weights_path: Optional[str] = None):
        self.weights_path = weights_path or os.getenv("MOBILENET_WEIGHTS_PATH", "models/mobilenetv3_indian_food.pth")
        self.model = None
        self.weights_loaded = False
        self._try_load()

    def _try_load(self) -> None:
        if not os.path.exists(self.weights_path):
            self.weights_loaded = False
            return
        try:
            import torch  # type: ignore

            self.model = torch.jit.load(self.weights_path, map_location="cpu")
            self.model.eval()
            self.weights_loaded = True
        except Exception:
            self.model = None
            self.weights_loaded = False

    def classify_crop(self, _crop: Image.Image, fallback_label: str, detector_conf: float) -> ClassificationResult:
        if not self.weights_loaded or self.model is None:
            uncertain = detector_conf < self.CONFIDENCE_THRESHOLD
            return ClassificationResult(
                predicted_label=fallback_label,
                confidence=detector_conf,
                uncertain=uncertain,
                uncertainty_note=(
                    "Lower confidence prediction — please verify or adjust."
                    if uncertain
                    else None
                ),
            )

        # Placeholder hook when TorchScript MobileNetV3 weights are mounted
        uncertain = detector_conf < self.CONFIDENCE_THRESHOLD
        return ClassificationResult(
            predicted_label=fallback_label,
            confidence=detector_conf,
            uncertain=uncertain,
            uncertainty_note="Please confirm dish match." if uncertain else None,
        )
