// English audio is opt-in. Only request a local voice and never record in the background.
const EnglishAudio = (() => {
  let utterance,
    button,
    recorder,
    liveStream,
    url,
    request = 0,
    limit;
  function stopVoice() {
    if (button) button.classList.remove("speaking");
    if (utterance) {
      utterance = null;
      window.speechSynthesis?.cancel();
    }
  }
  function say(text, speed, b) {
    stopVoice();
    const synth = window.speechSynthesis;
    const failed = () => {
      stopVoice();
      toast(
        "Англійський голос недоступний. Скористайся транскрипцією або додай голос у налаштуваннях системи.",
      );
      document.querySelector("#showText")?.click();
    };
    if (!synth || !window.SpeechSynthesisUtterance) return failed();
    const voices = synth
      .getVoices()
      .filter((v) => v.localService && /^en[-_]/i.test(v.lang));
    const voice = voices.find((v) => /^en[-_]GB$/i.test(v.lang)) || voices[0];
    if (!voice) return failed();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice.lang;
    u.voice = voice;
    u.rate = speed;
    button = b;
    button?.classList.add("speaking");
    utterance = u;
    u.onend = () => {
      if (u === utterance) {
        utterance = null;
        button?.classList.remove("speaking");
      }
    };
    u.onerror = () => {
      if (u === utterance) failed();
    };
    try {
      synth.speak(u);
    } catch {
      failed();
    }
  }
  function cleanup() {
    stopVoice();
    request++;
    const recButton = document.querySelector('[data-a="en-record"]');
    if (recButton) {
      recButton.disabled = false;
      recButton.textContent = "Записати відповідь";
    }
    const player = document.querySelector("#playback audio");
    if (player) {
      player.pause();
      player.removeAttribute("src");
      player.remove();
    }
    clearTimeout(limit);
    if (recorder?.state === "recording") recorder.stop();
    liveStream?.getTracks().forEach((t) => t.stop());
    if (url) URL.revokeObjectURL(url);
    url = liveStream = recorder = null;
  }
  async function record(b) {
    if (recorder?.state === "recording") {
      recorder.stop();
      return;
    }
    cleanup();
    const current = request;
    const out = document.querySelector("#playback");
    out.replaceChildren();
    b.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((t) => t.stop());
      if (current !== request || !b.isConnected) {
        release();
        return;
      }
      liveStream = stream;
      const data = [],
        r = new MediaRecorder(stream);
      recorder = r;
      r.ondataavailable = (ev) => {
        if (ev.data.size) data.push(ev.data);
      };
      r.onstop = () => {
        release();
        if (request !== current) return;
        clearTimeout(limit);
        b.textContent = "Записати ще раз";
        if (!data.length) {
          out.textContent = "Запис порожній. Спробуй ще раз.";
          return;
        }
        const audio = document.createElement("audio");
        url = URL.createObjectURL(new Blob(data, { type: r.mimeType }));
        audio.src = url;
        audio.controls = true;
        out.replaceChildren(audio);
      };
      r.start();
      b.textContent = "Зупинити запис";
      limit = setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 30000);
    } catch {
      if (request === current) {
        cleanup();
        out.textContent =
          "Мікрофон недоступний. Можна відповісти вголос без запису.";
      }
    } finally {
      b.disabled = false;
    }
  }
  window.speechSynthesis?.getVoices();
  return { cleanup, say, record };
})();
