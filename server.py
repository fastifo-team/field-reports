"""The office side: gives the phones their visits and receives each report once, even when it is sent ten times.

    python3 server.py        then open http://127.0.0.1:8000/demo.html: the phone and the office side by side
"""
from __future__ import annotations

import argparse
import json
import re
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Iterator

import web

HERE = Path(__file__).resolve().parent
APP = HERE / "app"
FILES = {
    "index.html": "text/html; charset=utf-8",
    "office.html": "text/html; charset=utf-8",
    "demo.html": "text/html; charset=utf-8",
    "demo.json": "application/json; charset=utf-8",
    "manifest.webmanifest": "application/manifest+json; charset=utf-8",
    "sw.js": "text/javascript; charset=utf-8",
}
UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
JPEG = b"\xff\xd8\xff"
SCHEMA = """
CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, day TEXT NOT NULL, content TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, received TEXT NOT NULL, content BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY, visit TEXT NOT NULL REFERENCES visits, received TEXT NOT NULL, content TEXT NOT NULL
);
"""


@contextmanager
def opened(path: Path) -> Iterator[sqlite3.Connection]:
    """One connection per request, saved at the end or not at all."""
    conn = sqlite3.connect(path, timeout=10)
    try:
        with conn:
            yield conn
    finally:
        conn.close()


# ---------------------------------------------------------------- the visits


def plan(conn: sqlite3.Connection, day: str) -> list[dict]:
    """The visits of a day. A real company reads them in its planning; this one has the same four every day."""
    rows = conn.execute("SELECT content FROM visits WHERE day = ?", (day,)).fetchall()
    if rows:
        return in_order(json.loads(content) for (content,) in rows)
    visits = json.loads((APP / "demo.json").read_text("utf-8"))["visits"]
    for visit in visits:
        visit.update(day=day, id=f"{day}-{visit['id']}")
        # Two phones may ask at the same time: the visits are the same, the first ones stay.
        conn.execute("INSERT OR IGNORE INTO visits VALUES (?, ?, ?)", (visit["id"], day, json.dumps(visit)))
    return in_order(visits)


def in_order(visits) -> list[dict]:
    return sorted(visits, key=lambda visit: (visit["day"], visit["time"]))


# ---------------------------------------------------------------- the reports


def read_report(given: Any, visit: dict) -> dict:
    """Keep what a report must contain and refuse the rest: what comes from a phone is checked like any form."""

    def need(right: bool, message: str) -> None:
        if not right:
            raise web.HTTPError(422, message)

    def text(name: str, longest: int) -> str:
        value = given.get(name)
        need(isinstance(value, str) and len(value) <= longest, f"{name}: a text of {longest} characters at most.")
        return value.strip()

    def moment(name: str) -> str:
        # Checked for its form only: the clock of a phone can be wrong, and that is no reason to lose the work.
        try:
            need(datetime.fromisoformat(text(name, 40).replace("Z", "+00:00")).tzinfo is not None, f"{name}: no time zone.")
        except ValueError:
            need(False, f"{name}: not a date.")
        return given[name]

    def names(name: str, allowed: Callable[[str], Any], most: int) -> list[str]:
        values = given.get(name)
        need(isinstance(values, list) and len(values) <= most, f"{name}: a list of {most} at most.")
        need(all(isinstance(value, str) and allowed(value) for value in values), f"{name}: unknown value.")
        return list(dict.fromkeys(values))

    need(isinstance(given, dict), "A report is an object.")
    planned, parts, strokes = {step["id"] for step in visit["steps"]}, given.get("parts"), given.get("strokes")
    need(isinstance(parts, dict) and set(parts) == {part["id"] for part in visit["parts"]}, "parts: not those of the visit.")
    need(all(type(number) is int and 0 <= number <= 999 for number in parts.values()), "parts: a quantity is wrong.")
    need(isinstance(strokes, list) and all(isinstance(s, list) and s and len(s) % 2 == 0 for s in strokes), "strokes: a list of paths.")
    points = [value for stroke in strokes for value in stroke]
    need(len(points) <= 40_000 and all(type(v) is int and abs(v) < 5000 for v in points), "strokes: a point is wrong.")
    need(isinstance(given.get("absent"), bool), "absent: true or false.")
    report = {
        "visit": visit["id"], "startedAt": moment("startedAt"), "endedAt": moment("endedAt"),
        "steps": names("steps", planned.__contains__, 100), "parts": parts, "photos": names("photos", UUID.fullmatch, 40),
        "note": text("note", 4000), "signer": text("signer", 120), "absent": given["absent"], "strokes": strokes,
    }
    need(len(report["steps"]) == len(planned) or report["note"], "Something was not done and nothing says why.")
    need(report["absent"] or (report["signer"] and strokes), "The signature or the name is missing.")
    return report


# ---------------------------------------------------------------- the application


def make_app(database: Path, clock: Callable[[], datetime] = lambda: datetime.now().astimezone()) -> web.App:
    """`clock` gives the local time, with its zone."""
    app = web.App(secrets.token_bytes(32), APP / "static")
    technician = json.loads((APP / "demo.json").read_text("utf-8"))["technician"]
    with opened(database) as conn:
        conn.executescript(SCHEMA)

    def now() -> str:
        return utc(clock())

    @app.get("/api/day")
    def day(req):
        """What a phone needs to work all day without us."""
        today = f"{clock():%Y-%m-%d}"
        with opened(database) as conn:
            return web.as_json({"day": today, "technician": technician, "visits": plan(conn, today)})

    # The phone chooses the identifiers. If our answer gets lost on the way, it sends the same thing again
    # and finds it already here: nothing arrives twice, nothing is lost.

    @app.route("PUT", "/api/photos/{id}")
    def receive_photo(req, id):
        if not UUID.fullmatch(id):
            raise web.HTTPError(400, "This is not an identifier.")
        if not req.body.startswith(JPEG):
            raise web.HTTPError(415, "Only JPEG photos are accepted.")
        with opened(database) as conn:
            conn.execute("INSERT OR IGNORE INTO photos VALUES (?, ?, ?)", (id, now(), req.body))
        return web.as_json({"id": id})

    @app.route("PUT", "/api/reports/{id}")
    def receive_report(req, id):
        if not UUID.fullmatch(id):
            raise web.HTTPError(400, "This is not an identifier.")
        given = req.json()
        with opened(database) as conn:
            visit_id = given.get("visit") if isinstance(given, dict) else None
            row = conn.execute("SELECT content FROM visits WHERE id = ?", (str(visit_id),)).fetchone()
            if not row:
                raise web.HTTPError(404, "This visit is not known.")
            report = read_report(given, json.loads(row[0]))
            missing = [p for p in report["photos"] if not conn.execute("SELECT 1 FROM photos WHERE id = ?", (p,)).fetchone()]
            if missing:
                raise web.HTTPError(409, "Photos are missing: " + ", ".join(missing))
            conn.execute("INSERT OR IGNORE INTO reports VALUES (?, ?, ?, ?)", (id, visit_id, now(), json.dumps(report)))
        return web.as_json({"id": id})

    @app.get("/api/office")
    def office(req):
        """The visits of the day, and those of other days whose report has arrived today."""
        today = clock()
        since, day = utc(today.replace(hour=0, minute=0, second=0, microsecond=0)), f"{today:%Y-%m-%d}"
        with opened(database) as conn:
            plan(conn, day)
            visits = conn.execute(
                "SELECT content FROM visits WHERE day = ? OR id IN (SELECT visit FROM reports WHERE received >= ?)", (day, since)
            ).fetchall()
            reports = conn.execute(
                "SELECT id, received, content FROM reports WHERE received >= ? OR visit IN (SELECT id FROM visits WHERE day = ?)"
                " ORDER BY received DESC", (since, day)
            ).fetchall()
        return web.as_json({
            "day": day, "technician": technician, "visits": in_order(json.loads(content) for (content,) in visits),
            "reports": [{"id": id, "receivedAt": received, **json.loads(content)} for id, received, content in reports],
        })

    @app.get("/api/photos/{id}")
    def photo(req, id):
        with opened(database) as conn:
            row = conn.execute("SELECT content FROM photos WHERE id = ?", (id,)).fetchone()
        if not row:
            raise web.HTTPError(404)
        return web.Response(row[0], 200, "image/jpeg", [("Cache-Control", "private, max-age=31536000, immutable")])

    @app.get("/")
    def home(req):
        return page(req, "index.html")

    @app.get("/{name}")
    def page(req, name):
        if name not in FILES:
            raise web.HTTPError(404)
        # Always asked again: this is how the phones learn that a new version exists.
        return web.Response((APP / name).read_bytes(), 200, FILES[name], [("Cache-Control", "no-cache")])

    return app


def utc(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).isoformat(timespec="milliseconds")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--data", type=Path, default=HERE / "data", help="where the reports are kept")
    options = parser.parse_args()
    options.data.mkdir(parents=True, exist_ok=True)
    print(f"The phone and the office side by side: http://127.0.0.1:{options.port}/demo.html")
    web.serve(make_app(options.data / "reports.db"), options.port)
