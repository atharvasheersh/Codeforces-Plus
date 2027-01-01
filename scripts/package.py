"""Build a deterministic ZIP from the explicit runtime file list."""
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
ext = root / "extension"
manifest = json.loads((ext / "manifest.json").read_text(encoding="utf-8"))
files = ["manifest.json", manifest["background"]["service_worker"], "worker.js",
         "api.js", "core.js", "prediction.js",
         "content.js", "site.js", "quick-submit.js", "site-style.js", "ui.js",
         "popup.html", "popup.js", "popup.css",
         "notification.html", "notification.js",
         "data/problems.json", *manifest["icons"].values()]
dest = root / "dist" / ("codeforces-plus-" + manifest["version"] + ".zip")
dest.parent.mkdir(exist_ok=True)
with ZipFile(dest, "w") as archive:
    for name in sorted(set(files)):
        entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        entry.compress_type = ZIP_DEFLATED
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, (ext / name).read_bytes())
with ZipFile(dest) as archive:
    assert archive.testzip() is None and set(archive.namelist()) == set(files)
print(dest)
