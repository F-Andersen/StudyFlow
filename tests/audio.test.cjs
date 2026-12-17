const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = fs.readFileSync(
  require.resolve("../src/english/media.js"),
  "utf8",
);
function audio({ voices = [], getUserMedia } = {}) {
  const calls = [];
  const playback = { replaceChildren() {} };
  const w = {
    speechSynthesis: {
      getVoices: () => voices,
      speak: (x) => calls.push(x),
      cancel() {},
    },
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
  };
  const context = {
    ...w,
    window: w,
    document: { querySelector: (s) => (s === "#playback" ? playback : null) },
    navigator: { mediaDevices: { getUserMedia } },
    toast: () => {},
    clearTimeout,
  };
  return { api: vm.runInNewContext(script + ";EnglishAudio", context), calls };
}
test("a remote voice is never selected when device voices are missing", () => {
  const { api, calls } = audio({
    voices: [{ localService: false, lang: "en-GB" }],
  });
  api.say("Hello", 1);
  assert.equal(calls.length, 0);
});
test("audio uses local UK voice when available", () => {
  const { api, calls } = audio({
    voices: [
      { localService: true, lang: "en-US" },
      { localService: true, lang: "en-GB" },
    ],
  });
  api.say("Hello", 0.85);
  assert.equal(calls[0].voice.lang, "en-GB");
  assert.equal(calls[0].rate, 0.85);
});
test("leaving a question cancels a late microphone grant before recording", async () => {
  let stop = 0,
    resolve,
    requests = 0;
  const { api } = audio({
    getUserMedia: () => {
      requests++;
      return new Promise((r) => (resolve = r));
    },
  });
  assert.equal(requests, 0);
  const promise = api.record({ isConnected: true });
  api.cleanup();
  resolve({
    getTracks: () => [
      {
        stop() {
          stop++;
        },
      },
    ],
  });
  await promise;
  assert.equal(stop, 1);
});
