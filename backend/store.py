import json
import os
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import create_engine, event, text

BASE_DIR = Path(__file__).resolve().parent
SQLITE_PATH = Path(os.environ.get("RESALEPLOT_DB", BASE_DIR / "enquiries.db"))

DEFAULT_CONTENT = {
    "site.owner_name": "Abdul Rahman",
    "site.whatsapp_number": "919566153531",
    "site.phone_display": "+91 95661 53531",
    "home.hero_image": "/images/hero-bg.jpg",
    "home.eyebrow": "Resale plots · Abdul Rahman",
    "home.title": "Buy a resale plot with clear papers and a straight answer.",
    "home.subtitle": (
        "Browse available plots, check their approval status and locality, "
        "then speak directly to Abdul Rahman before you decide."
    ),
    "home.cta_browse": "Browse plots",
    "home.cta_whatsapp": "WhatsApp Abdul Rahman",
    "home.why_title": "Why buy through Resaleplot",
    "home.why1_title": "Check the papers first",
    "home.why1_text": (
        "Every listing states its approval status. Ask for the sale deed "
        "and encumbrance certificate before you commit."
    ),
    "home.why2_title": "Know the locality",
    "home.why2_text": "Each plot names its locality so you can judge access and growth for yourself.",
    "home.why3_title": "Talk to the owner",
    "home.why3_text": "Call or WhatsApp the owner to get a direct answer on any plot.",
    "home.featured_title": "Featured plots",
    "home.steps_title": "How it works",
    "home.step1_title": "Pick a plot",
    "home.step1_text": "Compare size, price and locality.",
    "home.step2_title": "Send an enquiry",
    "home.step2_text": "Tell us what you need. It goes straight to Abdul Rahman.",
    "home.step3_title": "Visit and verify",
    "home.step3_text": "See the land and check the papers before you pay.",
    "home.cta_title": "Ready to talk about a plot?",
    "home.cta_text": "Send an enquiry or message Abdul Rahman on WhatsApp.",
    "plots.title": "Resale plots",
    "contact.title": "Send an enquiry",
    "footer.tagline": "Resaleplot",
}

PLOT_STATUSES = ("Available", "Reserved")


def _database_url():
    url = os.environ.get("DATABASE_URL", "").strip()
    if not url:
        return f"sqlite:///{SQLITE_PATH}"
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


engine = create_engine(_database_url(), future=True)

if engine.dialect.name == "postgresql":
    # Supabase's transaction pooler does not support server-side prepared statements.
    @event.listens_for(engine, "connect")
    def _disable_prepared_statements(dbapi_connection, _record):
        dbapi_connection.prepare_threshold = None


def init_db():
    pk = "INTEGER PRIMARY KEY AUTOINCREMENT" if engine.dialect.name == "sqlite" else "BIGSERIAL PRIMARY KEY"
    statements = [
        f"""
        CREATE TABLE IF NOT EXISTS plots (
            id {pk},
            title TEXT NOT NULL,
            locality TEXT NOT NULL,
            area_sqft INTEGER NOT NULL,
            price_lakhs DOUBLE PRECISION NOT NULL,
            approval TEXT NOT NULL,
            status TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            images TEXT NOT NULL DEFAULT '[]'
        )
        """,
        f"""
        CREATE TABLE IF NOT EXISTS enquiries (
            id {pk},
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT,
            plot_id INTEGER,
            message TEXT,
            created_at TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS site_content (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
        """,
    ]
    with engine.begin() as conn:
        for statement in statements:
            conn.execute(text(statement))


def _plot_from_row(row):
    plot = dict(row._mapping)
    plot["images"] = json.loads(plot["images"] or "[]")
    plot["price_lakhs"] = float(plot["price_lakhs"])
    return plot


def list_plots(status=None):
    query = "SELECT * FROM plots"
    params = {}
    if status:
        query += " WHERE LOWER(status) = LOWER(:status)"
        params["status"] = status
    query += " ORDER BY id"
    with engine.connect() as conn:
        return [_plot_from_row(row) for row in conn.execute(text(query), params)]


def get_plot(plot_id):
    with engine.connect() as conn:
        row = conn.execute(text("SELECT * FROM plots WHERE id = :id"), {"id": plot_id}).first()
    return _plot_from_row(row) if row else None


def _plot_params(data):
    return {
        "title": data["title"],
        "locality": data["locality"],
        "area_sqft": data["area_sqft"],
        "price_lakhs": data["price_lakhs"],
        "approval": data["approval"],
        "status": data["status"],
        "description": data["description"],
        "images": json.dumps(data["images"]),
    }


def create_plot(data):
    with engine.begin() as conn:
        plot_id = conn.execute(
            text(
                "INSERT INTO plots (title, locality, area_sqft, price_lakhs, approval, status, description, images) "
                "VALUES (:title, :locality, :area_sqft, :price_lakhs, :approval, :status, :description, :images) "
                "RETURNING id"
            ),
            _plot_params(data),
        ).scalar_one()
    return get_plot(plot_id)


def update_plot(plot_id, data):
    params = _plot_params(data)
    params["id"] = plot_id
    with engine.begin() as conn:
        result = conn.execute(
            text(
                "UPDATE plots SET title = :title, locality = :locality, area_sqft = :area_sqft, "
                "price_lakhs = :price_lakhs, approval = :approval, status = :status, "
                "description = :description, images = :images WHERE id = :id"
            ),
            params,
        )
    return get_plot(plot_id) if result.rowcount else None


def delete_plot(plot_id):
    with engine.begin() as conn:
        result = conn.execute(text("DELETE FROM plots WHERE id = :id"), {"id": plot_id})
    return result.rowcount > 0


def get_content():
    content = dict(DEFAULT_CONTENT)
    with engine.connect() as conn:
        for row in conn.execute(text("SELECT key, value FROM site_content")):
            if row.key in content:
                content[row.key] = row.value
    return content


def save_content(updates):
    with engine.begin() as conn:
        for key, value in updates.items():
            conn.execute(
                text(
                    "INSERT INTO site_content (key, value) VALUES (:key, :value) "
                    "ON CONFLICT (key) DO UPDATE SET value = excluded.value"
                ),
                {"key": key, "value": value},
            )
    return get_content()


def create_enquiry(name, phone, email, plot_id, message):
    with engine.begin() as conn:
        conn.execute(
            text(
                "INSERT INTO enquiries (name, phone, email, plot_id, message, created_at) "
                "VALUES (:name, :phone, :email, :plot_id, :message, :created_at)"
            ),
            {
                "name": name,
                "phone": phone,
                "email": email or None,
                "plot_id": plot_id,
                "message": message or None,
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        )


def list_enquiries(limit=200):
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT * FROM enquiries ORDER BY id DESC LIMIT :limit"), {"limit": limit}
        )
        return [dict(row._mapping) for row in rows]
