import hmac
import os
import threading
import time
from collections import defaultdict, deque
from functools import wraps

from flask import Blueprint, jsonify, request, session
from werkzeug.security import check_password_hash

import media
import store

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

LOGIN_WINDOW_SECONDS = 15 * 60
LOGIN_MAX_FAILURES = 5
MAX_CONTENT_VALUE = 2000
MAX_IMAGES_PER_PLOT = 20

_failed_logins = defaultdict(deque)
_failed_logins_lock = threading.Lock()


def _login_blocked(ip):
    now = time.monotonic()
    with _failed_logins_lock:
        attempts = _failed_logins[ip]
        while attempts and now - attempts[0] > LOGIN_WINDOW_SECONDS:
            attempts.popleft()
        return len(attempts) >= LOGIN_MAX_FAILURES


def _record_failed_login(ip):
    with _failed_logins_lock:
        _failed_logins[ip].append(time.monotonic())


def _clear_failed_logins(ip):
    with _failed_logins_lock:
        _failed_logins.pop(ip, None)


def admin_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if not session.get("admin"):
            return jsonify({"error": "Login required"}), 401
        return view(*args, **kwargs)

    return wrapper


@admin_bp.post("/login")
def login():
    expected_user = os.environ.get("ADMIN_USERNAME", "").strip()
    expected_hash = os.environ.get("ADMIN_PASSWORD_HASH", "").strip()
    if not expected_user or not expected_hash:
        return jsonify({"error": "Admin login is not configured on the server."}), 503

    ip = request.remote_addr or "unknown"
    if _login_blocked(ip):
        return jsonify({"error": "Too many failed attempts. Try again in 15 minutes."}), 429

    data = request.get_json(silent=True) or {}
    username = str(data.get("username", ""))
    password = str(data.get("password", ""))

    user_ok = hmac.compare_digest(username.encode(), expected_user.encode())
    pass_ok = check_password_hash(expected_hash, password)
    if not (user_ok and pass_ok):
        _record_failed_login(ip)
        return jsonify({"error": "Invalid username or password."}), 401

    _clear_failed_logins(ip)
    session.clear()
    session["admin"] = True
    session.permanent = True
    return jsonify({"admin": True})


@admin_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"admin": False})


@admin_bp.get("/me")
def me():
    return jsonify({"admin": bool(session.get("admin"))})


def _validate_plot(data):
    errors = {}

    def text_field(key, max_len, required=True):
        value = str(data.get(key, "")).strip()
        if required and not value:
            errors[key] = "Required."
        elif len(value) > max_len:
            errors[key] = f"Must be {max_len} characters or fewer."
        return value

    title = text_field("title", 150)
    locality = text_field("locality", 150)
    approval = text_field("approval", 100)
    description = text_field("description", 3000, required=False)

    try:
        area = int(data.get("area_sqft"))
        if area <= 0:
            raise ValueError
    except (TypeError, ValueError):
        errors["area_sqft"] = "Enter a positive whole number."
        area = None

    try:
        price = float(data.get("price_lakhs"))
        if price < 0:
            raise ValueError
    except (TypeError, ValueError):
        errors["price_lakhs"] = "Enter a price of zero or more."
        price = None

    status = str(data.get("status", "")).strip()
    if status not in store.PLOT_STATUSES:
        errors["status"] = "Status must be Available or Reserved."

    images = data.get("images", [])
    if not isinstance(images, list) or len(images) > MAX_IMAGES_PER_PLOT or not all(
        isinstance(u, str) and u.startswith(("/uploads/", "https://")) for u in images
    ):
        errors["images"] = "Invalid image list."
        images = []

    if errors:
        return None, errors
    return {
        "title": title,
        "locality": locality,
        "area_sqft": area,
        "price_lakhs": price,
        "approval": approval,
        "status": status,
        "description": description,
        "images": images,
    }, None


@admin_bp.post("/plots")
@admin_required
def create_plot():
    clean, errors = _validate_plot(request.get_json(silent=True) or {})
    if errors:
        return jsonify({"errors": errors}), 400
    return jsonify(store.create_plot(clean)), 201


@admin_bp.put("/plots/<int:plot_id>")
@admin_required
def update_plot(plot_id):
    clean, errors = _validate_plot(request.get_json(silent=True) or {})
    if errors:
        return jsonify({"errors": errors}), 400
    plot = store.update_plot(plot_id, clean)
    if plot is None:
        return jsonify({"error": "Plot not found"}), 404
    return jsonify(plot)


@admin_bp.delete("/plots/<int:plot_id>")
@admin_required
def delete_plot(plot_id):
    if not store.delete_plot(plot_id):
        return jsonify({"error": "Plot not found"}), 404
    return ("", 204)


@admin_bp.put("/content")
@admin_required
def update_content():
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify({"error": "Expected an object of key/value pairs."}), 400

    unknown = [k for k in data if k not in store.DEFAULT_CONTENT]
    if unknown:
        return jsonify({"error": f"Unknown content keys: {', '.join(unknown)}"}), 400

    errors = {}
    updates = {}
    for key, value in data.items():
        value = str(value).strip()
        if len(value) > MAX_CONTENT_VALUE:
            errors[key] = f"Must be {MAX_CONTENT_VALUE} characters or fewer."
        updates[key] = value
    if errors:
        return jsonify({"errors": errors}), 400

    return jsonify(store.save_content(updates))


@admin_bp.post("/upload")
@admin_required
def upload_image():
    file = request.files.get("file")
    if file is None:
        return jsonify({"error": "No file was sent."}), 400
    try:
        return jsonify({"url": media.save_image(file)}), 201
    except media.UploadError as exc:
        return jsonify({"error": str(exc)}), 400


@admin_bp.get("/enquiries")
@admin_required
def list_enquiries():
    return jsonify(store.list_enquiries())
