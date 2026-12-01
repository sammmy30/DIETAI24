import os
from dataclasses import dataclass
from typing import List, Optional
from PIL import Image


@dataclass
class RawDetectionBox:
    x: float
    y: float
    width: float
    height: float
    detector_label: str
    confidence: float
    crop: Optional[Image.Image] = None


class FoodDetector:
    """
    YOLO multi-food object detector interface.
    Loads trained YOLO weights if present at YOLO_WEIGHTS_PATH; otherwise reports
    weights_loaded=False so callers operate strictly in explicit demo mode rather
    than fabricating fake AI predictions.
    """

    def __init__(self, weights_path: Optional[str] = None):
        self.weights_path = weights_path or os.getenv("YOLO_WEIGHTS_PATH", "models/yolo_indian_food.pt")
        self.model = None
        self.weights_loaded = False
        self._try_load()

    def _try_load(self) -> None:
        if not os.path.exists(self.weights_path):
            self.weights_loaded = False
            return
        try:
            from ultralytics import YOLO  # type: ignore

            self.model = YOLO(self.weights_path)
            self.weights_loaded = True
        except Exception:
            self.model = None
            self.weights_loaded = False

    def detect(self, image: Image.Image) -> List[RawDetectionBox]:
        if not self.weights_loaded or self.model is None:
            raise RuntimeError(
                "YOLO model weights are not installed. Configure YOLO_WEIGHTS_PATH or use explicit demo mode."
            )

        results = self.model.predict(image, conf=0.25, verbose=False)
        boxes: List[RawDetectionBox] = []
        width, height = image.size

        for result in results:
            for box in result.boxes:
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                cls_idx = int(box.cls[0].item())
                conf = float(box.conf[0].item())
                label = str(result.names.get(cls_idx, "food"))
                crop = image.crop((x1, y1, x2, y2))
                boxes.append(
                    RawDetectionBox(
                        x=round((x1 / width) * 100, 1),
                        y=round((y1 / height) * 100, 1),
                        width=round(((x2 - x1) / width) * 100, 1),
                        height=round(((y2 - y1) / height) * 100, 1),
                        detector_label=label,
                        confidence=round(conf, 3),
                        crop=crop,
                    )
                )
        return boxes
