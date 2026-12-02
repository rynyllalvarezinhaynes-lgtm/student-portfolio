import base64
import click
import copy
import getpass
import json
import os
import secrets
import sqlite3
import uuid
from contextlib import closing, contextmanager
from functools import wraps
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen
from flask import Flask, abort, jsonify, redirect, render_template, request, send_from_directory, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename


ROOT = Path(__file__).resolve().parent
INSTANCE = ROOT / "instance"
UPLOAD_FOLDER = ROOT / "static" / "uploads"
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_CONTENT_LENGTH = 5 * 1024 * 1024
MAX_GALLERY_PHOTOS = 24
MAX_LIST_ITEMS = 30
PROJECT_FIELDS = {
    "title": "", "description": "", "contribution": "", "tools": "",
    "link": "", "image": "", "alt": "",
}
EDITABLE_LISTS = {
    "about.paragraphs": "",
    "about.facts": {"label": "", "value": ""},
    "skills.technical": {"name": "", "detail": ""},
    "skills.soft": {"name": "", "detail": ""},
    "projects.custom": PROJECT_FIELDS,
    "photos.items": {"image": "", "alt": "", "caption": ""},
}
DEFAULT_GITHUB_REPOSITORY = "rynyllalvarezinhaynes-lgtm/student-portfolio"

DEFAULT_CONTENT = {
    "siteTitle": "Rynyll A. Inhaynes - Creative Portfolio",
    "hero": {
        "eyebrow": "GAMES · PIXEL ART · MODDING",
        "kanji": "創作の記録",
        "titleLine1": "A little art.",
        "titlePrefix": "A little ",
        "titleAccent": "otherworld.",
        "intro": "Hi, I’m Rynyll A. Inhaynes, a third-year BSIT student who enjoys making fun things with code, including games, mods, and pixel art. I hope to keep learning and build even better things in the future.",
        "study": "BSIT · 3RD YEAR · GAMES & MODDING",
        "primaryLink": "Explore the archive",
        "secondaryLink": "A little about me",
        "coordinate": "PORTFOLIO IN PROGRESS · 001",
    },
    "about": {
        "kicker": "/ THE PERSON BEHIND THE PIXELS",
        "titleAccent": "me.",
        "paragraphs": [
            "Hi, I’m Rynyll A. Inhaynes, a third-year Bachelor of Science in Information Technology student. I’m curious about how digital things work and enjoy turning ideas into small, playful projects.",
            "Outside of class, I make games, create pixel-art sprites, and build mods for my own playthroughs. I’m also learning through JavaScript and animation experiments. I hope to keep improving, try new ideas, and make more things people can enjoy.",
        ],
        "facts": [
            {"label": "STUDYING", "value": "BSIT · 3RD YEAR"},
            {"label": "INTERESTS", "value": "GAMES · MODDING · PIXEL ART"},
            {"label": "GOAL", "value": "BUILD BETTER THINGS"},
        ],
    },
    "work": {
        "kicker": "/ A FEW THINGS I'VE MADE",
        "titleLead": "Selected ",
        "titleAccent": "work.",
        "subtitle": "Game making, modding, pixel art, and interactive animation.",
        "sliderKicker": "NEWEST TRANSMISSIONS · 01-03",
        "sliderLead": "Fresh ",
        "sliderAccent": "transmissions.",
    },
    "projects": {
        "contributionLabel": "My contribution",
        "custom": [],
        "games": {
            "meta": ["01 / GAME CREATION", "FOR FUN"],
            "title": "Games for fun",
            "description": "I make games for fun with RPG Maker XP and Pokémon Essentials, building map layouts and exploring new ideas.",
            "contribution": "I create and edit maps for my game ideas with RPG Maker XP and Pokémon Essentials.",
            "tools": ["RPG Maker XP", "Pokémon Essentials"],
        },
        "rocket": {
            "meta": ["02 / JAVASCRIPT ART", "INTERACTIVE"],
            "title": "Rocket launch animation",
            "description": "A JavaScript animation experiment. Press the rocket to send it straight up through a custom space scene, leaving a trail of smoke.",
            "contribution": "I came up with the rocket concept and interaction, then brought it to life with JavaScript and CSS animation.",
            "tools": ["JavaScript", "CSS animation"],
        },
        "asteroid": {
            "meta": ["03 / MINI GAME", "CLICK TO SHOOT"],
            "title": "Asteroid Defense",
            "description": "A 30-second browser mini game where asteroids must be clicked before they leave the play area.",
            "contribution": "I designed the game concept and built its scoring, accuracy tracking, and asteroid-shooting interaction with JavaScript and Canvas.",
            "tools": ["JavaScript", "Canvas API", "CSS"],
        },
        "galaxy": {
            "meta": ["03 / INTERACTIVE ART", "3D EXPLORER"],
            "titleLead": "Milky Way ",
            "titleAccent": "Explorer.",
            "description": "A stylized, interactive 3D view of a spiral galaxy. Rotate the star field and zoom in or out to explore its glowing arms from different angles.",
            "contribution": "I came up with the interactive galaxy concept and controls, then built a browser demo with JavaScript and Canvas.",
            "tools": ["JavaScript", "Canvas API", "CSS"],
            "note": "A creative visualization, not a map of astronomical measurements.",
        },
        "lethalMod": {
            "meta": ["05 / GAME MOD", "THE BINDING OF ISAAC"],
            "title": "Lethal Mod",
            "description": "A fun mod I made for my own playthrough of The Binding of Isaac. This project showcases the sprites I made for it.",
            "contribution": "I made Lethal Mod for my own playthrough and created the sprites shown here.",
            "tools": ["The Binding of Isaac", "Custom sprites"],
        },
        "pixelArt": {
            "meta": ["06 / PIXEL ART", "ASEPRITE"],
            "title": "Aseprite sprite study",
            "description": "I use Aseprite to work on pixel art. This screenshot shows a sprite project open in my workspace.",
            "contribution": "I use Aseprite for pixel-art work and sprite editing.",
            "tools": ["Aseprite", "Pixel art"],
        },
    },
    "skills": {
        "kicker": "/ THINGS I WORK WITH",
        "titleLead": "Skills for ",
        "titleAccent": "making things.",
        "description": "A growing mix of technical skills and personal strengths I bring to creative projects.",
        "technicalLabel": "01 / TECHNICAL SKILLS",
        "technicalHeading": "Things I can make with",
        "technical": [
            {"name": "Web basics", "detail": "HTML · CSS · JavaScript"},
            {"name": "Interactive visuals", "detail": "Canvas API · CSS animation"},
            {"name": "Game making", "detail": "RPG Maker XP · Pokémon Essentials"},
            {"name": "Pixel art", "detail": "Aseprite · sprite editing"},
            {"name": "Modding", "detail": "Lua mod files · Notepad++"},
        ],
        "softLabel": "02 / SOFT SKILLS",
        "softHeading": "How I like to work",
        "soft": [
            {"name": "Curiosity", "detail": "I enjoy exploring how things work and learning new tools."},
            {"name": "Creativity", "detail": "I like finding playful ways to bring ideas to life."},
            {"name": "Problem-solving", "detail": "I experiment, adjust, and keep working toward a solution."},
            {"name": "Patience", "detail": "I’m willing to practice and refine a project as I learn."},
        ],
    },
    "contact": {
        "kicker": "/ THE NEXT TRANSMISSION",
        "kanji": "またね",
        "titleLine1": "Let's make",
        "titleLine2": "something ",
        "titleAccent": "strange.",
        "message": "Want to talk about games, art, or a project? Reach me here.",
        "emailLabel": "Email me",
        "facebookLabel": "Facebook",
        "githubLabel": "GitHub",
        "email": "rynyllclashroyale@gmail.com",
        "facebook": "https://www.facebook.com/rynyll.alvarez.inhaynes",
        "github": "https://github.com/rynyllalvarezinhaynes-lgtm",
    },
    "footer": {
        "tagline": "Made with curiosity, under the same sky.",
        "backToTop": "BACK TO TOP ↑",
    },
    "imageAlts": {
        "profilePortrait": "Portrait of Rynyll A. Inhaynes",
        "profileOutdoors": "Rynyll standing outdoors on a sunny day",
        "games": "RPG Maker XP with Pokémon Essentials, showing a town map being edited.",
        "rocket": "Screenshot of the rocket launch animation project.",
        "asteroid": "Screenshot of the Asteroid Defense mini game.",
        "galaxy": "Screenshot of the Milky Way Explorer project.",
        "lethalMod": "Sprite sheet made for Lethal Mod, a personal Binding of Isaac mod.",
        "pixelArt": "Aseprite open with a pixel-art Squirtle sprite project.",
    },
    "photos": {
        "kicker": "/ MOMENTS ALONG THE WAY",
        "titleLead": "Photo ",
        "titleAccent": "gallery.",
        "description": "A few snapshots from my creative journey.",
        "items": [
            {
                "image": "static/images/rynyll-profile.jpg",
                "alt": "Portrait of Rynyll A. Inhaynes.",
                "caption": "A little introduction",
            },
            {
                "image": "static/images/rynyll-outdoors.jpg",
                "alt": "Rynyll standing outdoors on a sunny day.",
                "caption": "Out and about",
            },
        ],
    },
    "images": {
        "profilePortrait": "static/images/rynyll-profile.jpg",
        "profileOutdoors": "static/images/rynyll-outdoors.jpg",
        "games": "static/images/pokemon-essentials-rpg-maker-xp.png",
        "rocket": "",
        "asteroid": "",
        "galaxy": "",
        "lethalMod": "static/images/lethal-mod-sprites.png",
        "pixelArt": "static/images/aseprite-pixel-art.png",
    },
}

app = Flask(__name__, static_folder="static", static_url_path="/static")
app.config.update(
    SECRET_KEY=os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32),
    MAX_CONTENT_LENGTH=MAX_CONTENT_LENGTH + 64 * 1024,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true",
)


class GitHubPublishError(Exception):
    def __init__(self, message, status_code=502):
        super().__init__(message)
        self.status_code = status_code


def github_publishing_configured():
    return bool(os.environ.get("GITHUB_TOKEN", "").strip())


def github_repository():
    repository = os.environ.get("GITHUB_REPOSITORY", DEFAULT_GITHUB_REPOSITORY).strip()
    parts = repository.split("/")
    if len(parts) != 2 or not all(parts):
        raise GitHubPublishError("GITHUB_REPOSITORY must use the owner/repository format.", 503)
    return repository


def github_api_request(method, path, payload=None, allow_not_found=False):
    token = os.environ.get("GITHUB_TOKEN", "").strip()
    if not token:
        raise GitHubPublishError(
            "GitHub publishing is not configured. Set GITHUB_TOKEN on the Flask server.",
            503,
        )

    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    api_request = Request(
        f"https://api.github.com/repos/{github_repository()}/{path}",
        data=data,
        method=method,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "student-portfolio-admin",
            "Content-Type": "application/json",
        },
    )
    try:
        with urlopen(api_request, timeout=20) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        if error.code == 404 and allow_not_found:
            return None
        try:
            detail = json.loads(error.read().decode("utf-8")).get("message", "")
        except (UnicodeDecodeError, json.JSONDecodeError):
            detail = ""
        message = f"GitHub returned HTTP {error.code}"
        if detail:
            message += f": {detail}"
        raise GitHubPublishError(message) from error
    except (URLError, TimeoutError) as error:
        raise GitHubPublishError(f"Could not reach GitHub: {error}") from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise GitHubPublishError("GitHub returned an unreadable API response.") from error


def publish_github_file(path, content, message):
    branch = os.environ.get("GITHUB_BRANCH", "main").strip()
    encoded_path = quote(path, safe="/")
    branch_query = quote(branch, safe="")
    existing = github_api_request(
        "GET",
        f"contents/{encoded_path}?ref={branch_query}",
        allow_not_found=True,
    )
    payload = {
        "message": message,
        "content": base64.b64encode(content).decode("ascii"),
        "branch": branch,
    }
    if existing:
        payload["sha"] = existing["sha"]
    return github_api_request("PUT", f"contents/{encoded_path}", payload)


def valid_image_signature(extension, content):
    signatures = {
        ".jpg": lambda data: data.startswith(b"\xff\xd8\xff"),
        ".jpeg": lambda data: data.startswith(b"\xff\xd8\xff"),
        ".png": lambda data: data.startswith(b"\x89PNG\r\n\x1a\n"),
        ".gif": lambda data: data.startswith((b"GIF87a", b"GIF89a")),
        ".webp": lambda data: len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP",
    }
    return signatures[extension](content)


def database_path():
    configured = os.environ.get("PORTFOLIO_DATABASE")
    if configured:
        return Path(configured)
    return INSTANCE / "portfolio.sqlite3"


@contextmanager
def connect_db():
    path = database_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as connection, connection:
        connection.row_factory = sqlite3.Row
        yield connection


def initialize_database():
    try:
        published = json.loads((ROOT / "static/site-content.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        published = DEFAULT_CONTENT
    with connect_db() as connection:
        connection.execute(
            "CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL)"
        )
        connection.execute(
            "CREATE TABLE IF NOT EXISTS site_content (id INTEGER PRIMARY KEY CHECK (id = 1), content_json TEXT NOT NULL)"
        )
        connection.execute(
            "INSERT OR IGNORE INTO site_content (id, content_json) VALUES (1, ?)",
            (json.dumps(published, ensure_ascii=False),),
        )


initialize_database()


def current_content():
    with connect_db() as connection:
        row = connection.execute("SELECT content_json FROM site_content WHERE id = 1").fetchone()
    if not row:
        return copy.deepcopy(DEFAULT_CONTENT)
    return merge_content_defaults(DEFAULT_CONTENT, json.loads(row["content_json"]))


def merge_content_defaults(default, stored, path=""):
    if isinstance(default, dict):
        if not isinstance(stored, dict):
            return copy.deepcopy(default)
        return {
            key: merge_content_defaults(value, stored.get(key), f"{path}.{key}".strip("."))
            for key, value in default.items()
        }
    if isinstance(default, list):
        if path in EDITABLE_LISTS and isinstance(stored, list):
            return [merge_content_defaults(EDITABLE_LISTS[path], item) for item in stored]
        if not isinstance(stored, list) or len(stored) != len(default):
            return copy.deepcopy(default)
        return [
            merge_content_defaults(default[index], value, f"{path}.{index}")
            for index, value in enumerate(stored)
        ]
    if isinstance(default, str) and isinstance(stored, str):
        if path.startswith("images.") and stored.startswith("/static/uploads/"):
            return stored.lstrip("/")
        return stored
    return copy.deepcopy(default)


def csrf_token():
    token = session.get("csrf_token")
    if not token:
        token = secrets.token_urlsafe(32)
        session["csrf_token"] = token
    return token


def require_csrf():
    supplied = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token", "")
    expected = session.get("csrf_token", "")
    if not expected or not secrets.compare_digest(supplied, expected):
        if request.path.startswith("/api/"):
            response = jsonify({"error": "The form expired. Reload the page and try again."})
            response.status_code = 400
            abort(response)
        abort(400, description="The form expired. Reload the page and try again.")


def admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("admin_id"):
            if request.path.startswith("/api/"):
                return jsonify({"error": "Your session expired. Sign in again to continue."}), 401
            return redirect(url_for("admin_login", next=request.path))
        return view(*args, **kwargs)
    return wrapped


def validate_content_shape(template, value, path="content"):
    if isinstance(template, dict):
        if not isinstance(value, dict) or set(value) != set(template):
            raise ValueError(f"{path} has an unexpected structure.")
        return {key: validate_content_shape(template[key], value[key], f"{path}.{key}") for key in template}
    if isinstance(template, list):
        list_path = path.removeprefix("content.")
        if list_path in EDITABLE_LISTS:
            limit = MAX_GALLERY_PHOTOS if list_path == "photos.items" else MAX_LIST_ITEMS
            if not isinstance(value, list) or len(value) > limit:
                raise ValueError(f"{path} must contain no more than {limit} items.")
            return [
                validate_content_shape(EDITABLE_LISTS[list_path], item, f"{path}[{index}]")
                for index, item in enumerate(value)
            ]
        if not isinstance(value, list) or len(value) != len(template):
            raise ValueError(f"{path} must keep the existing number of items.")
        if template:
            return [validate_content_shape(template[0], item, f"{path}[{index}]") for index, item in enumerate(value)]
        if any(not isinstance(item, str) or len(item) > 5000 for item in value):
            raise ValueError(f"{path} contains invalid text.")
        return value
    if not isinstance(value, str) or len(value) > 5000:
        raise ValueError(f"{path} must be text of at most 5,000 characters.")
    if path.startswith("content.projects.custom["):
        if path.endswith(".title") and not value.strip():
            raise ValueError("Enter a title for every new project.")
        if path.endswith(".link") and value and (
            not value.startswith("https://") or len(value) <= 8 or any(char.isspace() for char in value)
        ):
            raise ValueError("Project links must start with https:// and contain no spaces.")
    if (path.startswith("content.images.") or path.endswith(".image")) and value:
        normalized = value.replace("\\", "/").lstrip("/")
        if ".." in normalized.split("/") or not (
            normalized.startswith("static/images/") or normalized.startswith("static/uploads/")
        ):
            raise ValueError(f"{path} must refer to a portfolio image or uploaded image.")
        return normalized
    return value


def publish_content(content):
    publish_uploaded_images(content)
    encoded = (json.dumps(content, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    return publish_github_file(
        "static/site-content.json",
        encoded,
        "Update portfolio content from admin",
    )


def publish_uploaded_images(content):
    branch = os.environ.get("GITHUB_BRANCH", "main").strip()
    branch_query = quote(branch, safe="")
    image_paths = set(content["images"].values())
    image_paths.update(photo["image"] for photo in content["photos"]["items"])
    image_paths.update(project["image"] for project in content["projects"]["custom"])
    for image_path in image_paths:
        if not image_path.startswith("static/uploads/"):
            continue
        encoded_path = quote(image_path, safe="/")
        existing = github_api_request(
            "GET",
            f"contents/{encoded_path}?ref={branch_query}",
            allow_not_found=True,
        )
        if existing:
            continue
        local_path = UPLOAD_FOLDER / Path(image_path).name
        if not local_path.is_file():
            raise GitHubPublishError(
                f"Uploaded image {image_path} is missing from this server.",
                409,
            )
        publish_github_file(
            image_path,
            local_path.read_bytes(),
            "Publish portfolio image from admin",
        )


@app.get("/")
def home():
    return send_from_directory(ROOT, "index.html")


@app.get("/asteroid-game.html")
def asteroid_game():
    return send_from_directory(ROOT, "asteroid-game.html")


@app.get("/api/content")
def public_content():
    return jsonify(current_content())


@app.get("/admin/login")
def admin_login():
    if session.get("admin_id"):
        return redirect(url_for("admin_dashboard"))
    return render_template("admin_login.html", csrf_token=csrf_token())


@app.post("/admin/login")
def admin_login_submit():
    require_csrf()
    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")
    with connect_db() as connection:
        admin = connection.execute("SELECT id, password_hash FROM admins WHERE email = ?", (email,)).fetchone()
    if not admin or not check_password_hash(admin["password_hash"], password):
        return render_template("admin_login.html", csrf_token=csrf_token(), error="Email or password is incorrect."), 401
    session.clear()
    session["admin_id"] = admin["id"]
    session["csrf_token"] = secrets.token_urlsafe(32)
    next_page = request.args.get("next", "")
    if not next_page.startswith("/admin"):
        next_page = url_for("admin_dashboard")
    return redirect(next_page)


@app.get("/admin")
@admin_required
def admin_dashboard():
    return render_template("admin.html", csrf_token=csrf_token())


@app.post("/admin/logout")
@admin_required
def admin_logout():
    require_csrf()
    session.clear()
    return redirect(url_for("admin_login"))


@app.get("/api/admin/content")
@admin_required
def admin_content():
    return jsonify({
        "content": current_content(),
        "csrfToken": csrf_token(),
        "githubPublishingConfigured": github_publishing_configured(),
        "githubRepository": os.environ.get("GITHUB_REPOSITORY", DEFAULT_GITHUB_REPOSITORY),
        "githubBranch": os.environ.get("GITHUB_BRANCH", "main"),
    })


@app.put("/api/admin/content")
@admin_required
def save_content():
    require_csrf()
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict) or "content" not in payload:
        return jsonify({"error": "A content object is required."}), 400
    publishing = github_publishing_configured()
    if payload.get("publish") is True and not publishing:
        return jsonify({"error": "Publishing requires GITHUB_TOKEN. Set it and restart the admin."}), 503
    try:
        validated = validate_content_shape(DEFAULT_CONTENT, payload["content"])
    except ValueError as error:
        return jsonify({"error": str(error)}), 400
    encoded = json.dumps(validated, ensure_ascii=False)
    if len(encoded.encode("utf-8")) > 256 * 1024:
        return jsonify({"error": "The content is too large to save."}), 413
    if publishing:
        try:
            publish_content(validated)
        except GitHubPublishError as error:
            return jsonify({"error": str(error)}), error.status_code
    with connect_db() as connection:
        connection.execute("UPDATE site_content SET content_json = ? WHERE id = 1", (encoded,))
    message = (
        "Content saved and pushed to GitHub. The live site updates after GitHub Pages deploys."
        if publishing
        else "Content saved on this server only. Configure GITHUB_TOKEN to publish it to GitHub Pages."
    )
    return jsonify({"ok": True, "published": publishing, "message": message})


@app.post("/api/admin/images")
@admin_required
def upload_image():
    require_csrf()
    slot = request.form.get("slot", "")
    file = request.files.get("image")
    if slot not in DEFAULT_CONTENT["images"] and slot not in {"gallery", "project"}:
        return jsonify({"error": "Unknown image slot."}), 400
    if not file or not file.filename:
        return jsonify({"error": "Choose an image file first."}), 400
    extension = Path(secure_filename(file.filename)).suffix.lower()
    if extension not in ALLOWED_IMAGE_EXTENSIONS:
        return jsonify({"error": "Use a JPG, PNG, WEBP, or GIF image."}), 400
    image_data = file.read(MAX_CONTENT_LENGTH + 1)
    if not image_data or len(image_data) > MAX_CONTENT_LENGTH:
        return jsonify({"error": "The image must be between 1 byte and 5 MB."}), 400
    if not valid_image_signature(extension, image_data):
        return jsonify({"error": "The image contents do not match its file type."}), 400

    UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{extension}"
    image_path = f"static/uploads/{filename}"
    (UPLOAD_FOLDER / filename).write_bytes(image_data)
    return jsonify({
        "ok": True,
        "path": image_path,
        "published": False,
        "message": "Image added to the draft. Save all content to apply the change.",
    })


@app.cli.command("create-admin")
@click.option("--email", prompt=True, help="Email for the first admin account.")
def create_admin(email):
    normalized_email = email.strip().lower()
    if "@" not in normalized_email:
        raise click.ClickException("Enter a valid email address.")
    with connect_db() as connection:
        existing = connection.execute("SELECT id FROM admins WHERE email = ?", (normalized_email,)).fetchone()
        if existing:
            raise click.ClickException("An admin account with that email already exists.")
        any_admin = connection.execute("SELECT id FROM admins LIMIT 1").fetchone()
        if any_admin:
            raise click.ClickException("An admin account already exists; account creation is disabled.")

        password = getpass.getpass("Admin password (at least 12 characters): ")
        confirmation = getpass.getpass("Confirm password: ")
        if len(password) < 12:
            raise click.ClickException("Use a password with at least 12 characters.")
        if password != confirmation:
            raise click.ClickException("Passwords did not match.")
        connection.execute(
            "INSERT INTO admins (email, password_hash) VALUES (?, ?)",
            (normalized_email, generate_password_hash(password)),
        )
    click.echo("Admin account created. Keep your password private.")


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
