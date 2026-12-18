"""Private, one-request SSH worker for sealed StudyFlow snapshots (Python 3)."""
import json
import os
from pathlib import Path
import re
import sqlite3
import sys


def exchange(request):
    if request == {"op": "probe"}:
        return {"version": 1}
    box, version = request.get("box"), request.get("version")
    if not isinstance(box, str) or not re.fullmatch(r"[0-9a-f]{64}", box):
        raise ValueError()
    if type(version) is not int or not 0 <= version < 2**53 - 1:
        raise ValueError()
    data = request.get("data")
    if "data" in request and (not isinstance(data, str) or
                              not re.fullmatch(r"[a-zA-Z0-9_-]{40,3000000}", data)):
        raise ValueError()
    os.umask(0o077)
    folder = Path.home() / ".studyflow-sync"
    folder.mkdir(mode=0o700, exist_ok=True)
    if folder.is_symlink() or (folder.stat().st_mode & 0o077):
        raise PermissionError()
    db = sqlite3.connect(str(folder / "vault.sqlite"), timeout=5)
    try:
        with db:
            db.execute("CREATE TABLE IF NOT EXISTS copies (box TEXT, version INTEGER, "
                       "data TEXT NOT NULL, PRIMARY KEY(box,version))")
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT version,data FROM copies WHERE box=? "
                             "ORDER BY version DESC LIMIT 1", (box,)).fetchone()
            current = row[0] if row else 0
            if data and current == version:
                db.execute("INSERT INTO copies VALUES(?,?,?)", (box, current + 1, data))
                db.execute("DELETE FROM copies WHERE box=? AND version<=?", (box, current - 9))
                return {"version": current + 1, "stored": True}
            if row and current != version:
                return {"version": current, "data": row[1]}
            return {"version": current}
    finally:
        db.close()


if __name__ == "__main__":
    print(json.dumps(exchange(json.loads(sys.stdin.buffer.read(3100000)))))
