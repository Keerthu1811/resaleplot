import os
import uuid
from pathlib import Path

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = Path(os.environ.get("RESALEPLOT_UPLOAD_DIR", BASE_DIR / "uploads"))


class UploadError(Exception):
    """Raised when an upload is rejected or cannot be stored."""


def _cloudinary_enabled():
    return bool(os.environ.get("CLOUDINARY_URL", "").strip())


def is_allowed(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def save_image(file_storage):
    """Store an uploaded image and return its public URL.

    Uses Cloudinary when CLOUDINARY_URL is set. Otherwise writes to the local
    uploads folder, which is lost on hosts with ephemeral disks (such as Render's
    free plan), so that case is refused on Render.
    """
    filename = file_storage.filename or ""
    if not is_allowed(filename):
        raise UploadError("Only JPG, PNG or WebP images are allowed.")

    data = file_storage.read(MAX_UPLOAD_BYTES + 1)
    if not data:
        raise UploadError("The uploaded file is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise UploadError("Images must be 5 MB or smaller.")

    if _cloudinary_enabled():
        import cloudinary.uploader

        result = cloudinary.uploader.upload(data, folder="resaleplot", resource_type="image")
        return result["secure_url"]

    if os.environ.get("RENDER"):
        raise UploadError("Image storage is not configured. Set CLOUDINARY_URL on the server.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    ext = filename.rsplit(".", 1)[1].lower()
    name = f"{uuid.uuid4().hex}.{ext}"
    (UPLOAD_DIR / name).write_bytes(data)
    return f"/uploads/{name}"
