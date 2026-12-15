import io
import os
import sys
import tempfile
import unittest
from pathlib import Path

_TMP = Path(tempfile.mkdtemp(prefix="resaleplot-test-"))
os.environ["RESALEPLOT_DB"] = str(_TMP / "test.db")
os.environ["RESALEPLOT_UPLOAD_DIR"] = str(_TMP / "uploads")
os.environ["ADMIN_USERNAME"] = "Abdul Rahman"
os.environ.pop("CLOUDINARY_URL", None)
os.environ.pop("RENDER", None)

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import app as app_module  # noqa: E402
import admin  # noqa: E402
import store  # noqa: E402
from werkzeug.security import generate_password_hash  # noqa: E402

PASSWORD = "correct-horse"


class AdminTestCase(unittest.TestCase):
    def setUp(self):
        os.environ["ADMIN_PASSWORD_HASH"] = generate_password_hash(PASSWORD)
        with store.engine.begin() as conn:
            for table in ("plots", "enquiries", "site_content"):
                conn.exec_driver_sql(f"DELETE FROM {table}")
        app_module.app.config["TESTING"] = True
        self.client = app_module.app.test_client()
        admin._failed_logins.clear()

    def login(self, password=PASSWORD):
        return self.client.post(
            "/api/admin/login",
            json={"username": "Abdul Rahman", "password": password},
        )

    def plot_payload(self, **overrides):
        payload = {
            "title": "Corner plot",
            "locality": "Sample Nagar",
            "area_sqft": 1200,
            "price_lakhs": 45,
            "approval": "DTCP Approved",
            "status": "Available",
            "description": "Near main road",
            "images": [],
        }
        payload.update(overrides)
        return payload


class AuthTests(AdminTestCase):
    def test_admin_routes_require_login(self):
        response = self.client.post("/api/admin/plots", json=self.plot_payload())
        self.assertEqual(response.status_code, 401)

    def test_wrong_password_is_rejected_and_correct_one_opens_session(self):
        self.assertEqual(self.login("wrong").status_code, 401)
        self.assertEqual(self.login().status_code, 200)
        self.assertTrue(self.client.get("/api/admin/me").get_json()["admin"])

    def test_repeated_failures_are_rate_limited(self):
        for _ in range(admin.LOGIN_MAX_FAILURES):
            self.assertEqual(self.login("wrong").status_code, 401)
        self.assertEqual(self.login().status_code, 429)


class PlotTests(AdminTestCase):
    def test_create_update_delete_plot(self):
        self.login()
        created = self.client.post("/api/admin/plots", json=self.plot_payload()).get_json()
        self.assertEqual(created["title"], "Corner plot")

        updated = self.client.put(
            f"/api/admin/plots/{created['id']}", json=self.plot_payload(status="Reserved")
        ).get_json()
        self.assertEqual(updated["status"], "Reserved")
        listed = self.client.get("/api/plots?status=reserved").get_json()
        self.assertEqual(listed[0]["id"], created["id"])

        self.assertEqual(self.client.delete(f"/api/admin/plots/{created['id']}").status_code, 204)
        self.assertEqual(self.client.get("/api/plots").get_json(), [])

    def test_invalid_plot_is_rejected_with_field_errors(self):
        self.login()
        response = self.client.post(
            "/api/admin/plots", json=self.plot_payload(status="Sold", area_sqft=0)
        )
        self.assertEqual(response.status_code, 400)
        errors = response.get_json()["errors"]
        self.assertIn("status", errors)
        self.assertIn("area_sqft", errors)


class ContentAndUploadTests(AdminTestCase):
    def test_content_update_is_served_publicly(self):
        self.login()
        response = self.client.put("/api/admin/content", json={"home.title": "New headline"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get("/api/content").get_json()["home.title"], "New headline")

    def test_unknown_content_key_is_rejected(self):
        self.login()
        response = self.client.put("/api/admin/content", json={"not.a.key": "x"})
        self.assertEqual(response.status_code, 400)

    def test_image_upload_is_stored_and_served_and_bad_types_are_refused(self):
        self.login()
        bad = self.client.post(
            "/api/admin/upload",
            data={"file": (io.BytesIO(b"MZ"), "virus.exe")},
            content_type="multipart/form-data",
        )
        self.assertEqual(bad.status_code, 400)

        good = self.client.post(
            "/api/admin/upload",
            data={"file": (io.BytesIO(b"\x89PNGdata"), "plot.png")},
            content_type="multipart/form-data",
        )
        self.assertEqual(good.status_code, 201)
        url = good.get_json()["url"]
        self.assertTrue(url.startswith("/uploads/"))
        self.assertEqual(self.client.get(url).status_code, 200)


class EnquiryTests(AdminTestCase):
    def test_enquiry_is_saved_and_whatsapp_link_uses_owner_number(self):
        self.login()
        self.client.put("/api/admin/content", json={"site.whatsapp_number": "919999999999"})
        self.client.post("/api/admin/logout")

        response = self.client.post(
            "/api/enquiries", json={"name": "Ravi", "phone": "9876543210", "message": "Hi"}
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.get_json()["whatsapp_url"].startswith("https://wa.me/919999999999?"))
        self.assertEqual(len(store.list_enquiries()), 1)


if __name__ == "__main__":
    unittest.main()
