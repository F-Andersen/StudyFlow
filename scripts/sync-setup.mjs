import { mkdirSync, writeFileSync, renameSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { sshTransport } from "../sync/transport.mjs";

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { port: { type: "string" }, identity: { type: "string" } },
  });
  if (positionals.length !== 1) throw Error();
  const config = {
    target: positionals[0],
    port: Number(values.port ?? 22),
    identity: values.identity ? resolve(values.identity) : undefined,
  };
  const test = await sshTransport(config)({ op: "probe" });
  if (test?.version !== 1) throw Error();
  const dir = join(homedir(), ".studyflow");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, "sync.json"),
    temp = path + "." + process.pid + ".tmp";
  writeFileSync(temp, JSON.stringify(config, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(temp, path);
  console.log(
    "SSH і Python працюють. Перезапусти StudyFlow та відкрий Акаунт → Синхронізація.",
  );
} catch {
  console.error(
    "Перевір адресу, порт, відомий ключ сервера, вхід за SSH-ключем та Python 3 з SQLite.\nФормат команди: npm run sync:setup -- user@host [--port 22] [--identity шлях]",
  );
  process.exitCode = 1;
}
