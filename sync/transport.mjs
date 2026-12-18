import {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { execFile } from "node:child_process";

const worker = readFileSync(new URL("store.py", import.meta.url), "utf8");
// Only this fixed program is in the remote command. The request goes via stdin.
const command = "python3 -I -c '" + worker.replaceAll("'", "'\\''") + "'";
export function syncError(code) {
  return Object.assign(new Error(code), { sync: true });
}
export function sshTransport({ target, port = 22, identity }, run = execFile) {
  if (
    typeof target !== "string" ||
    !/^(?:[A-Za-z0-9_][A-Za-z0-9_.-]*@)?[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(
      target,
    ) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    (identity !== undefined &&
      (typeof identity !== "string" || !identity || /[\r\n\0]/.test(identity)))
  )
    throw syncError("config");
  const args = [
    "-T",
    "-o",
    "BatchMode=yes",
    "-o",
    "StrictHostKeyChecking=yes",
    "-o",
    "ClearAllForwardings=yes",
    "-o",
    "ForwardAgent=no",
    "-o",
    "ConnectTimeout=8",
    "-p",
    String(port),
  ];
  if (identity) args.push("-o", "IdentitiesOnly=yes", "-i", identity);
  args.push("--", target, command);
  return (request) =>
    new Promise((resolve, reject) => {
      const child = run(
        "ssh",
        args,
        { timeout: 25000, maxBuffer: 4 * 1024 * 1024, windowsHide: true },
        (err, stdout) => {
          if (!err)
            try {
              return resolve(JSON.parse(stdout));
            } catch {}
          reject(syncError("offline"));
        },
      );
      child.stdin.on("error", () => {});
      child.stdin.end(JSON.stringify(request));
    });
}

export const newKey = () => randomBytes(32).toString("base64url");
function boxId(key) {
  if (
    typeof key !== "string" ||
    !/^[\w-]{43}$/.test(key) ||
    Buffer.from(key, "base64url").toString("base64url") !== key
  )
    throw syncError("badCode");
  return createHash("sha256")
    .update("StudyFlow/channel/1:" + key)
    .digest("hex");
}
function seal(key, version, snapshot) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    Buffer.from(key, "base64url"),
    iv,
  );
  cipher.setAAD(Buffer.from("StudyFlow/v1/" + version));
  const bytes = Buffer.concat([
    iv,
    cipher.update(JSON.stringify(snapshot)),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return bytes.toString("base64url");
}
function unseal(key, version, wire) {
  try {
    const bytes = Buffer.from(wire, "base64url");
    if (bytes.toString("base64url") !== wire || bytes.length < 29)
      throw Error();
    const dec = createDecipheriv(
      "aes-256-gcm",
      Buffer.from(key, "base64url"),
      bytes.subarray(0, 12),
      { authTagLength: 16 },
    );
    dec.setAAD(Buffer.from("StudyFlow/v1/" + version));
    dec.setAuthTag(bytes.subarray(-16));
    const snapshot = JSON.parse(
      Buffer.concat([
        dec.update(bytes.subarray(12, -16)),
        dec.final(),
      ]).toString("utf8"),
    );
    for (const part of [snapshot.calendar, snapshot.english])
      if (!part || Array.isArray(part) || typeof part !== "object")
        throw Error();
    return { calendar: snapshot.calendar, english: snapshot.english };
  } catch {
    throw syncError("integrity");
  }
}

export async function exchange(send, key, version, snapshot) {
  const packet = { box: boxId(key), version };
  if (snapshot) packet.data = seal(key, version + 1, snapshot);
  const result = await send(packet);
  if (!Number.isSafeInteger(result?.version) || result.version < version)
    throw syncError("integrity");
  if (!result.version) throw syncError("badCode");
  if (result.stored === true && snapshot && result.version === version + 1)
    return { version: result.version, stored: true };
  if (result.version === version && !snapshot) return { version };
  if (result.version <= version || typeof result.data !== "string")
    throw syncError("integrity");
  return {
    version: result.version,
    progress: unseal(key, result.version, result.data),
  };
}
