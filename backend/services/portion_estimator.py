from dataclasses import dataclass
from typing import Optional
from schemas.nutrition import BoundingBox, FoodDatabaseEntry


@dataclass
class PortionEstimate:
    estimated_grams: int
    portion_note: str
    is_approximate: bool = True


class PortionEstimator:
    """
    Independent portion weight estimator in grams.
    Uses bounding-box area ratios relative to standard plate coverage and is
    structured for future RGB-D depth maps or coin/card reference calibration.
    """

    def estimate_grams(
        self,
        bbox: BoundingBox,
        food: Optional[FoodDatabaseEntry],
        depth_scale_factor: Optional[float] = None,
    ) -> PortionEstimate:
        base_grams = food.defaultPortionG if food else 120.0
        area_pct = max(4.0, min(60.0, bbox.width * bbox.height / 100.0))
        # Relative visual scaling around typical 12% plate region coverage
        visual_multiplier = max(0.6, min(1.7, (area_pct / 12.0) ** 0.45))
        if depth_scale_factor is not None and depth_scale_factor > 0:
            visual_multiplier *= depth_scale_factor

        grams = max(10, int(round(base_grams * visual_multiplier / 5.0) * 5))
        label = food.portionLabel if food else "visual portion"
        return PortionEstimate(
            estimated_grams=grams,
            portion_note=f"Approximate visual estimate (~{grams} g; {label}) — RGB image estimate, not exact scale weight.",
            is_approximate=True,
        )
