import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const read = (f, encoding = "utf8") =>
  readFileSync(new URL("src/" + f, root), encoding);
export function build() {
  const fonts = ["cyrillic", "cyrillic-ext", "latin"]
    .map((name, i) => {
      const unicode = [
        "U+0400-045F,U+0490-0491,U+04B0-04B1",
        "U+0460-052F,U+2DE0-2DFF,U+A640-A69F",
        "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212",
      ][i];
      return (
        "@font-face{font-family:Manrope;font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64," +
        read("fonts/" + name + ".woff2", "base64") +
        ') format("woff2");unicode-range:' +
        unicode +
        "}"
      );
    })
    .join("");
  const data = ["course", "sounds"]
    .map((name) => {
      const value = JSON.stringify(
        JSON.parse(read("english/" + name + ".json")),
      ).replaceAll("<", "\\u003c");
      return (
        "const " +
        (name === "course" ? "EnglishCourse" : "EnglishSounds") +
        "=" +
        value +
        ";"
      );
    })
    .join("\n");
  const chapters = JSON.stringify(
    JSON.parse(read("roadmaps/chapters.json")),
  ).replaceAll("<", "\\u003c");
  const js =
    data +
    "const BookChapters=" +
    chapters +
    ";" +
    [
      "calendar",
      "icons",
      "accounts",
      "sync",
      "app",
      "english/engine",
      "english/media",
      "english/view",
      "roadmaps/topics",
      "roadmaps/view",
      "progress/metrics",
      "progress/chart",
      "progress/view",
    ]
      .map((n) => read(n + ".js"))
      .join("\n;\n");
  return read("index.html")
    .replace(
      "/*STYLES*/",
      () =>
        fonts +
        read("styles.css") +
        read("english/styles.css") +
        read("accounts.css") +
        read("roadmaps/styles.css") +
        read("progress/styles.css"),
    )
    .replace("/*CODE*/", () => js)
    .replace("<!--LICENSE-->", () => "<!--" + read("fonts/OFL.txt") + "-->");
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync(new URL("dist/", root), { recursive: true });
  writeFileSync(new URL("dist/index.html", root), build());
  console.log("Built dist/index.html");
}
