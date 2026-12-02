# Rynyll A. Inhaynes - Creative Portfolio

**GitHub repository:** [student-portfolio](https://github.com/rynyllalvarezinhaynes-lgtm/student-portfolio)

**Live site:** [Open the portfolio](https://rynyllalvarezinhaynes-lgtm.github.io/student-portfolio/)

A Flask-backed, space-inspired portfolio with Japanese design accents, an
animated starfield with a passing space station and satellite, and a scrollable
project slider. Its private admin editor lets the sole administrator update
portfolio text, project details, and images. It introduces Rynyll A. Inhaynes,
a third-year BSIT student interested in game making, modding, pixel art, and
JavaScript animation. The public site also has an admin-managed photo gallery.

## About

I’m Rynyll A. Inhaynes, a third-year Bachelor of Science in Information
Technology student. I’m curious about how digital things work and enjoy
turning ideas into small, playful projects. Outside class, I make games,
create pixel-art sprites, and build mods for my own playthroughs. I’m learning
through JavaScript and animation experiments, and hope to keep improving and
making things people can enjoy.

## Skills

**Technical skills:** HTML, CSS, JavaScript, Canvas API, CSS animation, RPG
Maker XP, Pokémon Essentials, Aseprite, sprite editing, and Lua mod-file
editing with Notepad++.

**Soft skills:** Curiosity, creativity, problem-solving, and patience while
learning and refining projects.

## Technologies Used

- HTML - semantic page structure and portfolio content.
- CSS - responsive layout, cosmic/Japanese-inspired visual style, and animations.
- JavaScript and Canvas API - scroll reveals, ambient space effects, the
  interactive 3D-style Milky Way visualization, project slider, and rocket launch.
- Python and Flask - public content delivery, private admin login, and image uploads.
- SQLite - persisted portfolio content and the hashed single-admin account.
- RPG Maker XP and Pokémon Essentials - game-making tools shown in the portfolio.
- Aseprite - pixel-art and sprite work.
- LuaDocs and Notepad++ - Lua references and mod-file editing.
- Google Fonts - DM Sans and Noto Serif JP typography.
- PythonAnywhere (or another Python host) - runs the Flask app and admin features.

## Featured Projects

The portfolio features game making, the Lethal Mod sprites, an interactive
JavaScript rocket animation, the Milky Way Explorer, and Aseprite sprite work.

| Project | Purpose | Tools | My contribution | Evidence |
|---|---|---|---|---|
| Games for fun | Game-making with RPG Maker XP and Pokémon Essentials. | RPG Maker XP, Pokémon Essentials | I create and edit maps for my game ideas. | `static/images/pokemon-essentials-rpg-maker-xp.png` |
| Rocket launch animation | An interactive rocket that launches upward and leaves smoke. | JavaScript, CSS animation | I came up with the rocket concept and interaction, then brought it to life with JavaScript and CSS animation. | `index.html#project-rocket` |
| Milky Way Explorer | An interactive galaxy visualization that can be rotated and zoomed. | JavaScript, Canvas API, CSS | I came up with the interactive galaxy concept and controls, then built a browser demo with JavaScript and Canvas. | `index.html#project-milky-way` |
| Lethal Mod | A fun mod for my own playthrough of The Binding of Isaac. | The Binding of Isaac, custom sprites | I made the mod and created the sprites shown here. | `static/images/lethal-mod-sprites.png` |
| Aseprite sprite study | Pixel-art work and sprite editing. | Aseprite | I use Aseprite for pixel-art work and sprite editing. | `static/images/aseprite-pixel-art.png` |

Before publishing, confirm you have permission to share any third-party game
assets shown in your screenshots.

## Run Locally

The portfolio and private admin editor use Flask and SQLite. From the repository
root in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:FLASK_SECRET_KEY = (python -c "import secrets; print(secrets.token_hex(32))")
python -m flask --app app create-admin
.\run-admin.ps1
```

The admin command prompts for the administrator email and a password of at
least 12 characters. Keep those credentials private; they are not stored in
this repository. Open `http://127.0.0.1:8000` for the portfolio and
`http://127.0.0.1:8000/admin` to sign in. Port 8000 is used because some Windows
setups block Flask's default port 5000. There is no public registration, and
the app permits only one admin account. The local database is ignored by Git.

To let the admin publish to GitHub Pages, create a **fine-grained personal
access token** for only `rynyllalvarezinhaynes-lgtm/student-portfolio`, with
**Contents: Read and write** permission. Enter it at the hidden PowerShell
prompt in `run-admin.ps1`. This keeps it out of command history; it remains
available only in that terminal session. Never commit the token or paste it
into chat. The app commits content to `static/site-content.json` and uploaded images
to `static/uploads/` on `main`; GitHub Pages then rebuilds the public site.
Without `GITHUB_TOKEN`, the admin reports that GitHub publishing is unavailable
but still saves edits and uploads to the local Flask app. Add the token to
publish those changes to GitHub Pages.

After creating the admin account once, start the app with `.\run-admin.ps1`.
If a token is already configured, the launcher uses it. Otherwise, enter it at
the hidden prompt or press Enter to run in local-only mode. Select
**Save and publish** to push edits to GitHub. The public portfolio shows the
changes after GitHub Pages deploys. **Save locally** updates the Flask site.

## Admin and Hosting

Use **Projects ? Additional projects** to add or remove cards with a title,
description, contribution, tools, optional link, and optional image. You can
also add or remove technical skills, soft skills, About paragraphs, About
facts, and gallery photos. Existing featured projects have their own text and
image fields. Uploaded images and other edits take effect when you select
**Save all content**.

GitHub Pages serves the public portfolio and its JSON content, but cannot run
the Flask login/editor itself. Run the Flask admin locally or deploy it to
PythonAnywhere or another Python-capable host. If hosted, configure
`FLASK_SECRET_KEY`, `GITHUB_TOKEN`, and `SESSION_COOKIE_SECURE=true` in the
hosting environment; keep the SQLite database and uploads on persistent,
writable storage.

For PythonAnywhere, create a web app using Flask and the Python version selected
for the project, then:

1. Upload/clone this repository and install dependencies with
   `pip install -r requirements.txt` in the web app's virtual environment.
2. Set `FLASK_SECRET_KEY` to a long, random value and `GITHUB_TOKEN` to the
   fine-grained repository token in the web app environment. Also set
   `SESSION_COOKIE_SECURE=true` when the site is served over HTTPS.
3. Configure `PORTFOLIO_DATABASE` to a persistent writable path, for example
   `/home/<username>/portfolio-data/portfolio.sqlite3`, and create its parent
   folder. The `static/uploads/` folder must also be writable by the web app.
4. From a PythonAnywhere Bash console, activate that same virtual environment,
   set the same `PORTFOLIO_DATABASE` and secret-key variables, then run
   `flask --app app create-admin`. Use the prompt to create the private admin
   account.
5. Configure the web app's WSGI file to import `app` from this project, reload
   the web app, then visit `/admin`.

Do not use Flask's development server in production. Keep the database,
GitHub token, and secret key out of Git backups that are publicly accessible.
The GitHub token must have access only to this repository and only the
permissions needed to read and write its contents.

## Folder Structure

```text
index.html                 Main portfolio page
app.py                     Flask app, private admin login, content and upload APIs
requirements.txt           Flask dependency
README.md                  Project and deployment documentation
templates/                 Admin login and editor pages
static/
  admin.css                Admin dashboard styles
  admin.js                 Admin editor and image upload behavior
  site-content.js          Loads saved content and photo gallery
  site-content.json        Created by first admin save; published page content
  portfolio.css            Responsive theme and animations
  portfolio.js             Scroll-reveal behavior
  galaxy.js                Interactive Milky Way visualization
  images/                  Profile photos and project screenshots
  uploads/                 Admin image uploads (ignored by Git)
  space-effects.js         Animated space background and project interactions
```

## Credits

- Design inspiration: [Awwwards Portfolio collection](https://www.awwwards.com/websites/portfolio/), for its focus on clear, work-first portfolio presentation.
- Fonts: [DM Sans](https://fonts.google.com/specimen/DM+Sans) and [Noto Serif JP](https://fonts.google.com/noto/specimen/Noto+Serif+JP) via Google Fonts.

## Contact

- Email: [rynyllclashroyale@gmail.com](mailto:rynyllclashroyale@gmail.com)
- Facebook: [rynyll.alvarez.inhaynes](https://www.facebook.com/rynyll.alvarez.inhaynes)
- GitHub: [rynyllalvarezinhaynes-lgtm](https://github.com/rynyllalvarezinhaynes-lgtm)
