import io
from typing import Tuple
from PIL import Image, ImageOps


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails format, size, or integrity checks."""


class ImageProcessor:
    ALLOWED_FORMATS = {"JPEG", "JPG", "PNG", "WEBP"}
    MAX_BYTES = 10 * 1024 * 1024
    TARGET_SIZE = (640, 640)

    def validate_and_preprocess(self, raw_bytes: bytes) -> Tuple[Image.Image, Tuple[int, int]]:
        if not raw_bytes:
            raise ImageValidationError("Uploaded image is empty.")
        if len(raw_bytes) > self.MAX_BYTES:
            raise ImageValidationError("Image exceeds the 10 MB upload limit.")

        try:
            image = Image.open(io.BytesIO(raw_bytes))
            image.verify()
            image = Image.open(io.BytesIO(raw_bytes))
        except Exception as exc:
            raise ImageValidationError("Invalid or corrupted image file.") from exc

        fmt = (image.format or "").upper()
        if fmt not in self.ALLOWED_FORMATS:
            raise ImageValidationError("Unsupported image format. Please use JPG, PNG, or WEBP.")

        image = ImageOps.exif_transpose(image).convert("RGB")
        orig_size = image.size
        resized = image.resize(self.TARGET_SIZE, Image.Resampling.BILINEAR)
        return resized, orig_size
