import os
import re
import secrets
from pathlib import Path
from urllib.parse import quote

from flask import Flask, abort, jsonify, request, send_from_directory

import media
import store
from admin import admin_bp

BASE_DIR = Path(__file__).resolve().parent
ALLOWED_ORIGIN = os.environ.get("RESALEPLOT_CORS_ORIGIN", "http://localhost:4200")
FRONTEND_DIST = Path(
    os.environ.get(
        "RESALEPLOT_FRONTEND_DIST",
        BASE_DIR.parent / "frontend" / "dist" / "resaleplot-frontend" / "browser",
    )
)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^\+?\d{10,13}$")

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ.get("SECRET_KEY") or secrets.token_hex(32),
    PERMANENT_SESSION_LIFETIME=8 * 60 * 60,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    # Secure cookies need HTTPS, which Render provides. Local runs use plain HTTP.
    SESSION_COOKIE_SECURE=bool(os.environ.get("RENDER")),
    MAX_CONTENT_LENGTH=media.MAX_UPLOAD_BYTES + 64 * 1024,
)
app.register_blueprint(admin_bp)


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = ALLOWED_ORIGIN
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


@app.route("/api/<path:_path>", methods=["OPTIONS"])
def preflight(_path):
    return ("", 204)


@app.get("/api/health")
def health():
    return jsonify({"status": "ok"})


@app.get("/api/content")
def site_content():
    return jsonify(store.get_content())


@app.get("/api/site")
def site_info():
    content = store.get_content()
    return jsonify({
        "name": "Resaleplot",
        "owner": content["site.owner_name"],
        "phone": content["site.whatsapp_number"],
        "domain": "resaleplot.com",
    })


@app.get("/api/plots")
def list_plots():
    return jsonify(store.list_plots(request.args.get("status")))


@app.get("/api/plots/<int:plot_id>")
def get_plot(plot_id):
    plot = store.get_plot(plot_id)
    if plot is None:
        return jsonify({"error": "Plot not found"}), 404
    return jsonify(plot)


@app.get("/uploads/<path:name>")
def serve_upload(name):
    return send_from_directory(media.UPLOAD_DIR, name)


def build_whatsapp_url(owner_number, name, phone, email, plot, message):
    lines = ["New enquiry from Resaleplot website", f"Name: {name}", f"Phone: {phone}"]
    if email:
        lines.append(f"Email: {email}")
    if plot:
        lines.append(f"Plot: #{plot['id']} {plot['title']}")
    if message:
        lines.append(f"Message: {message}")
    return f"https://wa.me/{owner_number}?text={quote(chr(10).join(lines))}"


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

    plot = None
    if plot_id is not None:
        plot = store.get_plot(plot_id) if isinstance(plot_id, int) else None
        if plot is None:
            errors["plot_id"] = "Unknown plot."
    if errors:
        return jsonify({"errors": errors}), 400

    store.create_enquiry(name, phone, email, plot_id, message)

    owner_number = store.get_content()["site.whatsapp_number"]
    whatsapp_url = build_whatsapp_url(owner_number, name, phone, email, plot, message)
    return jsonify({
        "message": "Thank you. We will contact you shortly.",
        "whatsapp_url": whatsapp_url,
    }), 201


store.init_db()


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
