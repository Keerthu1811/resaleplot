import os
import re
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

from flask import Flask, abort, jsonify, request, send_from_directory

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("RESALEPLOT_DB", BASE_DIR / "enquiries.db"))
ALLOWED_ORIGIN = os.environ.get("RESALEPLOT_CORS_ORIGIN", "http://localhost:4200")
FRONTEND_DIST = Path(
    os.environ.get(
        "RESALEPLOT_FRONTEND_DIST",
        BASE_DIR.parent / "frontend" / "dist" / "resaleplot-frontend" / "browser",
    )
)

SITE_INFO = {
    "name": "Resaleplot",
    "owner": "Abdul Rahman",
    "phone": "9566153531",
    "domain": "resaleplot.com",
}

OWNER_WHATSAPP = "919566153531"

# Sample listings. Replace with real inventory before going live.
PLOTS = [
    {
        "id": 1,
        "title": "Corner plot near main road",
        "locality": "Sample Locality A",
        "area_sqft": 1200,
        "price_lakhs": 45.0,
        "approval": "DTCP Approved",
        "status": "Available",
        "description": "Corner site with road access on two sides. Clear title documents available on request.",
    },
    {
        "id": 2,
        "title": "East-facing residential plot",
        "locality": "Sample Locality B",
        "area_sqft": 1800,
        "price_lakhs": 62.5,
        "approval": "DTCP Approved",
        "status": "Available",
        "description": "East-facing plot in a developed layout with water and power connections nearby.",
    },
    {
        "id": 3,
        "title": "Plot with registered sale deed",
        "locality": "Sample Locality C",
        "area_sqft": 2400,
        "price_lakhs": 88.0,
        "approval": "Panchayat Approved",
        "status": "Reserved",
        "description": "Resale plot with the original sale deed and encumbrance certificate.",
    },
]

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^\+?\d{10,13}$")

app = Flask(__name__)


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    with conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS enquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                email TEXT,
                plot_id INTEGER,
                message TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
    conn.close()


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


@app.route("/api/<path:_path>", methods=["OPTIONS"])
def preflight(_path):
    return ("", 204)


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/api/site")
def site_info():
    return jsonify(SITE_INFO)


@app.get("/api/plots")
def list_plots():
    status = request.args.get("status")
    items = [p for p in PLOTS if not status or p["status"].lower() == status.lower()]
    return jsonify(items)


@app.get("/api/plots/<int:plot_id>")
def get_plot(plot_id):
    plot = next((p for p in PLOTS if p["id"] == plot_id), None)
    if plot is None:
        return jsonify({"error": "Plot not found"}), 404
    return jsonify(plot)


def build_whatsapp_url(name, phone, email, plot, message):
    lines = ["New enquiry from Resaleplot website", f"Name: {name}", f"Phone: {phone}"]
    if email:
        lines.append(f"Email: {email}")
    if plot:
        lines.append(f"Plot: #{plot['id']} {plot['title']}")
    if message:
        lines.append(f"Message: {message}")
    return f"https://wa.me/{OWNER_WHATSAPP}?text={quote(chr(10).join(lines))}"


@app.post("/api/enquiries")
def create_enquiry():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    phone = str(data.get("phone", "")).replace(" ", "").strip()
    email = str(data.get("email", "")).strip()
    message = str(data.get("message", "")).strip()
    plot_id = data.get("plot_id")

    errors = {}
    if not name or len(name) > 100:
        errors["name"] = "Name is required (max 100 characters)."
    if not PHONE_RE.match(phone):
        errors["phone"] = "Enter a valid phone number."
    if email and not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid email address."
    if len(message) > 1000:
        errors["message"] = "Message must be 1000 characters or fewer."
    if plot_id is not None and not any(p["id"] == plot_id for p in PLOTS):
        errors["plot_id"] = "Unknown plot."
    if errors:
        return jsonify({"errors": errors}), 400

    conn = get_db()
    with conn:
        conn.execute(
            "INSERT INTO enquiries (name, phone, email, plot_id, message, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (name, phone, email or None, plot_id, message or None,
             datetime.now(timezone.utc).isoformat()),
        )
    conn.close()

    plot = next((p for p in PLOTS if p["id"] == plot_id), None) if plot_id is not None else None
    whatsapp_url = build_whatsapp_url(name, phone, email, plot, message)
    return jsonify({
        "message": "Thank you. We will contact you shortly.",
        "whatsapp_url": whatsapp_url,
    }), 201


init_db()


@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def serve_frontend(path):
    if path.startswith("api/"):
        abort(404)
    if path and (FRONTEND_DIST / path).is_file():
        return send_from_directory(FRONTEND_DIST, path)
    return send_from_directory(FRONTEND_DIST, "index.html")


@app.errorhandler(404)
def not_found(_err):
    if request.path.startswith("/api/"):
        return jsonify({"error": "Not found"}), 404
    return _err


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
