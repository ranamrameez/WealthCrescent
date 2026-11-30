"""Check that public app links in the entry guides match the publishing paths."""

import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
REFERENCE = ROOT / "docs/APP_LINKS.md"
GUIDES = (
    "README.md",
    "android/README.md",
    "android/native-app/README.md",
    "android/RELEASE_SAFETY_BASELINE.md",
    "webapp/README.md",
    "webapp/USER_MANUAL.md",
    "webapp/docs/CURRENT_DELIVERY_STATUS.md",
)
repository = "ranamrameez/WealthCrescent"
reference = REFERENCE.read_text(encoding="utf-8")


def documented_url(label):
    matches = re.findall(rf"\[{re.escape(label)}\]\((https://[^)]+)\)", reference)
    if len(matches) != 1:
        raise SystemExit(f"docs/APP_LINKS.md must contain exactly one link labeled {label!r}.")
    return matches[0]


web = documented_url("Open the live web app")
android = documented_url("Download the latest Android preview APK")
errors = []
for guide in GUIDES:
    text = (ROOT / guide).read_text(encoding="utf-8")
    for label, url in (("Open the live web app", web), ("Download the latest Android preview APK", android)):
        if f"[{label}]({url})" not in text:
            errors.append(f"{guide}: link {label!r} must match docs/APP_LINKS.md.")

publish = (ROOT / ".github/workflows/android-build.yml").read_text(encoding="utf-8")
tag = re.search(r"^\s+tag=([\w.-]+)$", publish, re.MULTILINE)
asset = re.search(r"^\s+apk=([\w.-]+\.apk)$", publish, re.MULTILINE)
if not tag or not asset or android != f"https://github.com/{repository}/releases/download/{tag[1]}/{asset[1]}":
    errors.append("The Android URL must match the APK publisher's release tag and asset name.")

owner, project = repository.split("/")
vite = (ROOT / "webapp/vite.config.ts").read_text(encoding="utf-8")
base = re.search(r"^\s*base:\s*['\"]([^'\"]+)['\"]", vite, re.MULTILINE)
if not base or web != f"https://{owner}.github.io/{base[1].lstrip('/')}" or urlsplit(web).path != f"/{project}/":
    errors.append("The web URL must match the project's GitHub Pages host and Vite base path.")

if errors:
    raise SystemExit("\n".join(errors))
print("Published app links match the documentation and publishing paths.")
