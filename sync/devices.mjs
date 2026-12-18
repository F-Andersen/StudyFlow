import { isDeepStrictEqual as same } from "node:util";
import { exchange, newKey, syncError } from "./transport.mjs";
import { mergeProgress } from "./merge.mjs";

const empty = { calendar: {}, english: {} };
const requireSync = (ok, reason = "syncInvalid") => {
  if (!ok) throw syncError(reason);
};
const shorten = (value) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 320 ? text.slice(0, 320) + "…" : text;
};

export function devices(db, send, now) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sync_devices(
      owner INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL, version INTEGER NOT NULL, base TEXT NOT NULL, updated INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_backups(
      id INTEGER PRIMARY KEY, owner INTEGER REFERENCES users(id) ON DELETE CASCADE,
      created INTEGER NOT NULL, progress TEXT NOT NULL
    );
  `);
  const busy = new Set();
  const read = db.prepare("SELECT * FROM sync_devices WHERE owner=?");
  const save = db.prepare(
    "INSERT OR REPLACE INTO sync_devices(owner,key,version,base,updated) VALUES(?,?,?,?,?)",
  );
  const list = db.prepare(
    "SELECT id,created FROM sync_backups WHERE owner=? ORDER BY id DESC",
  );
  const backup = db.prepare(
    "INSERT INTO sync_backups(owner,created,progress) VALUES(?,?,?)",
  );
  const trim = db.prepare(
    "DELETE FROM sync_backups WHERE owner=? AND id NOT IN (SELECT id FROM sync_backups WHERE owner=? ORDER BY id DESC LIMIT 5)",
  );
  const update = db.prepare(
    "UPDATE users SET revision=revision+1, progress=? WHERE id=? AND revision=?",
  );
  function commit(account, merged, key, version, base) {
    const changed = !same(merged, JSON.parse(account.progress));
    db.exec("BEGIN IMMEDIATE");
    try {
      if (changed) {
        const text = JSON.stringify(merged);
        requireSync(Buffer.byteLength(text) < 2 * 1024 * 1024 - 1024, "large");
        requireSync(
          update.run(text, account.id, account.revision).changes,
          "conflict",
        );
        backup.run(account.id, now(), account.progress);
        trim.run(account.id, account.id);
      }
      if (key) save.run(account.id, key, version, JSON.stringify(base), now());
      db.exec("COMMIT");
      return changed;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }

  async function handle({ account, data, session }) {
    const owner = account.id;
    const peer = read.get(owner);
    const { action, revision } = data;
    const current = JSON.parse(account.progress);
    const status = () => ({
      linked: !!peer,
      updated: peer?.updated,
      backups: list.all(owner),
      pending: !!peer && !same(current, JSON.parse(peer.base)),
    });
    if (action === "status") return status();
    if (action === "code") {
      requireSync(peer);
      return { code: peer.key };
    }
    requireSync(revision === account.revision, "conflict");
    requireSync(!busy.has(owner), "syncBusy");
    if (action === "disconnect") {
      db.prepare("DELETE FROM sync_devices WHERE owner=?").run(owner);
      return { linked: false };
    }
    if (action === "restore") {
      requireSync(!peer && Number.isSafeInteger(data.id));
      const snapshot = db
        .prepare("SELECT progress FROM sync_backups WHERE owner=? AND id=?")
        .get(owner, data.id);
      requireSync(snapshot);
      return { changed: commit(account, JSON.parse(snapshot.progress)) };
    }
    requireSync(
      peer
        ? ["run", "auto", "resolve"].includes(action)
        : ["create", "pair"].includes(action),
    );
    const check = () => {
      const fresh = session();
      requireSync(fresh?.id === owner, "expired");
      requireSync(fresh.revision === revision, "conflict");
    };
    busy.add(owner);
    try {
      if (action === "create") {
        const key = newKey();
        const first = await exchange(send, key, 0, current);
        requireSync(first.stored, "syncBusy");
        check();
        commit(account, current, key, first.version, current);
        return { linked: true, code: key };
      }
      const key = peer?.key ?? data.code;
      const prior = peer ? JSON.parse(peer.base) : empty;
      const version = peer?.version ?? 0;
      const push = peer && !same(current, prior) && action !== "resolve";
      const remote = await exchange(send, key, version, push ? current : null);
      check();
      if (!remote.progress) {
        commit(account, current, key, remote.version, current);
        return { linked: true };
      }
      // Background jobs never replace the open page or change the local document.
      if (action === "auto") return { incoming: true };
      const choose = action === "resolve";
      if (choose)
        requireSync(
          remote.version === data.version &&
            ["local", "remote"].includes(data.prefer),
          "reviewAgain",
        );
      const { progress, conflicts } = mergeProgress(
        prior,
        current,
        remote.progress,
        choose ? data.prefer : null,
      );
      if (conflicts.length && !choose) {
        // A verified code links devices, but neither snapshot is overwritten until review.
        if (!peer) save.run(owner, key, 0, JSON.stringify(empty), 0);
        return {
          linked: true,
          version: remote.version,
          count: conflicts.length,
          conflicts: conflicts
            .slice(0, 20)
            .map((c) => ({
              path: c.path.join(" / "),
              local: shorten(c.local),
              remote: shorten(c.remote),
            })),
        };
      }
      requireSync(
        Buffer.byteLength(JSON.stringify(progress)) < 2 * 1024 * 1024 - 1024,
        "large",
      );
      let accepted = remote.version;
      if (!same(progress, remote.progress)) {
        const sent = await exchange(send, key, remote.version, progress);
        requireSync(sent.stored, "reviewAgain");
        accepted = sent.version;
        check();
      }
      return {
        linked: true,
        changed: commit(account, progress, key, accepted, progress),
      };
    } finally {
      busy.delete(owner);
    }
  }
  return { handle, linked: (owner) => !!read.get(owner) };
}
