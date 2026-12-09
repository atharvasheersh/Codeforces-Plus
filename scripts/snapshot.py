"""Refresh the public offline catalog. Requires Python 3."""
import json
import re
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

root = Path(__file__).resolve().parents[1]
with urlopen("https://codeforces.com/api/problemset.problems", timeout=60) as response:
    payload = json.load(response)
assert payload["status"] == "OK"
problems = [{key: p.get(key) for key in ("contestId", "index", "name", "rating", "tags")}
            for p in payload["result"]["problems"]
            if p.get("contestId") and re.fullmatch(r"[A-Za-z0-9]{1,12}", p["index"])]
assert all(any(p["rating"] == rating for p in problems) for rating in range(800, 2201, 100))
(root / "extension/data/problems.json").write_text(json.dumps(
    {"asOf": datetime.now(timezone.utc).isoformat(), "problems": problems},
    ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Bundled metadata for {len(problems)} problems.")
