import io
import os
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


_test_database = tempfile.TemporaryDirectory(prefix="portfolio-tests-")
_previous_database = os.environ.get("PORTFOLIO_DATABASE")
os.environ["PORTFOLIO_DATABASE"] = str(Path(_test_database.name) / "initial.sqlite3")

import app as portfolio_app
from werkzeug.security import generate_password_hash

if _previous_database is None:
    os.environ.pop("PORTFOLIO_DATABASE", None)
else:
    os.environ["PORTFOLIO_DATABASE"] = _previous_database


def tearDownModule():
    _test_database.cleanup()


class AdminUploadTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory(prefix="portfolio-admin-test-")
        self.addCleanup(self.temp_dir.cleanup)
        self.old_database = os.environ.get("PORTFOLIO_DATABASE")
        os.environ["PORTFOLIO_DATABASE"] = str(Path(self.temp_dir.name) / "portfolio.sqlite3")
        self.addCleanup(self.restore_database)
        self.old_token = os.environ.pop("GITHUB_TOKEN", None)
        self.addCleanup(self.restore_token)
        self.old_upload_folder = portfolio_app.UPLOAD_FOLDER
        portfolio_app.UPLOAD_FOLDER = Path(self.temp_dir.name) / "uploads"
        self.addCleanup(self.restore_upload_folder)
        portfolio_app.app.config.update(TESTING=True, SECRET_KEY="test-secret")
        portfolio_app.initialize_database()
        with portfolio_app.connect_db() as connection:
            connection.execute(
                "INSERT INTO admins (email, password_hash) VALUES (?, ?)",
                ("admin@example.com", generate_password_hash("test-password")),
            )
        self.client = portfolio_app.app.test_client()
        login_page = self.client.get("/admin/login")
        token = re.search(rb'name="csrf_token" value="([^"]+)"', login_page.data).group(1).decode()
        self.assertEqual(
            self.client.post(
                "/admin/login",
                data={"csrf_token": token, "email": "admin@example.com", "password": "test-password"},
            ).status_code,
            302,
        )
        self.csrf_token = self.client.get("/api/admin/content").get_json()["csrfToken"]

    def restore_database(self):
        if self.old_database is None:
            os.environ.pop("PORTFOLIO_DATABASE", None)
        else:
            os.environ["PORTFOLIO_DATABASE"] = self.old_database

    def restore_token(self):
        if self.old_token is None:
            os.environ.pop("GITHUB_TOKEN", None)
        else:
            os.environ["GITHUB_TOKEN"] = self.old_token

    def restore_upload_folder(self):
        portfolio_app.UPLOAD_FOLDER = self.old_upload_folder

    def upload(self, slot, content):
        return self.client.post(
            "/api/admin/images",
            data={"slot": slot, "image": (io.BytesIO(content), "project.png")},
            headers={"X-CSRF-Token": self.csrf_token},
            content_type="multipart/form-data",
        )

    def test_gallery_photo_upload_and_save_work_without_github_token(self):
        png = b"\x89PNG\r\n\x1a\nlocal-gallery-image"
        response = self.upload("gallery", png)
        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertFalse(result["published"])
        self.assertTrue((portfolio_app.UPLOAD_FOLDER / Path(result["path"]).name).is_file())

        content = portfolio_app.current_content()
        content["photos"]["items"].append(
            {"image": result["path"], "alt": "Test photo", "caption": "Local photo"}
        )
        saved = self.client.put(
            "/api/admin/content",
            json={"content": content},
            headers={"X-CSRF-Token": self.csrf_token},
        )
        self.assertEqual(saved.status_code, 200)
        self.assertFalse(saved.get_json()["published"])
        self.assertEqual(portfolio_app.current_content()["photos"]["items"][-1]["caption"], "Local photo")

    def test_project_image_replacement_takes_effect_after_save(self):
        png = b"\x89PNG\r\n\x1a\nproject-image"
        response = self.upload("asteroid", png)
        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertFalse(result["published"])
        content = portfolio_app.current_content()
        self.assertNotEqual(content["images"]["asteroid"], result["path"])
        self.assertTrue((portfolio_app.UPLOAD_FOLDER / Path(result["path"]).name).is_file())
        content["images"]["asteroid"] = result["path"]
        saved = self.client.put(
            "/api/admin/content",
            json={"content": content},
            headers={"X-CSRF-Token": self.csrf_token},
        )
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(portfolio_app.current_content()["images"]["asteroid"], result["path"])

    def test_upload_stays_a_draft_until_save_with_token(self):
        os.environ["GITHUB_TOKEN"] = "test-token"
        with patch.object(portfolio_app, "publish_github_file") as publish:
            response = self.upload("rocket", b"\x89PNG\r\n\x1a\nproject-image")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.get_json()["published"])
        publish.assert_not_called()

    def test_publish_request_requires_github_token(self):
        content = portfolio_app.current_content()
        content["siteTitle"] = "Unpublished change"
        response = self.client.put(
            "/api/admin/content",
            json={"content": content, "publish": True},
            headers={"X-CSRF-Token": self.csrf_token},
        )
        self.assertEqual(response.status_code, 503)
        self.assertNotEqual(portfolio_app.current_content()["siteTitle"], "Unpublished change")

    def test_local_uploads_are_published_before_content_when_token_is_added(self):
        local_upload = self.upload("project", b"\x89PNG\r\n\x1a\nproject-image")
        image_path = local_upload.get_json()["path"]
        content = portfolio_app.current_content()
        content["projects"]["custom"].append({
            **portfolio_app.PROJECT_FIELDS,
            "title": "New portfolio project",
            "image": image_path,
        })
        content["skills"]["technical"].append({"name": "Python", "detail": "Flask"})
        content["about"]["paragraphs"] = []
        os.environ["GITHUB_TOKEN"] = "test-token"
        published_paths = []
        with patch.object(portfolio_app, "github_api_request", return_value=None):
            with patch.object(
                portfolio_app,
                "publish_github_file",
                side_effect=lambda path, *_: published_paths.append(path),
            ):
                response = self.client.put(
                    "/api/admin/content",
                    json={"content": content, "publish": True},
                    headers={"X-CSRF-Token": self.csrf_token},
                )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.get_json()["published"])
        self.assertEqual(published_paths, [image_path, "static/site-content.json"])
        public = self.client.get("/api/content").get_json()
        self.assertEqual(public["projects"]["custom"][0]["title"], "New portfolio project")
        self.assertEqual(public["skills"]["technical"][-1]["name"], "Python")
        self.assertEqual(public["about"]["paragraphs"], [])

        content["projects"]["custom"].clear()
        os.environ.pop("GITHUB_TOKEN")
        removed = self.client.put(
            "/api/admin/content",
            json={"content": content},
            headers={"X-CSRF-Token": self.csrf_token},
        )
        self.assertEqual(removed.status_code, 200)
        self.assertEqual(self.client.get("/api/content").get_json()["projects"]["custom"], [])


if __name__ == "__main__":
    unittest.main()
