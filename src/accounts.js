// Only the loopback service opts in. The standalone file never sends browser data.
const Accounts = (() => {
  const enabled = document.documentElement.hasAttribute("data-accounts");
  const guestKey = "studyflow.guest",
    eventKey = "studyflow.auth.changed";
  const sections = {
    "studyflow.calendar.v1": "calendar",
    "studyflow.english.v1": "english",
  };
  let user = null,
    dirty = false,
    saving = null,
    problem = "",
    retryTimer;
  const messages = {
    unavailable:
      "Не вдалося створити профіль. Якщо маєш акаунт, спробуй увійти.",
    credentials: "Перевір адресу та пароль.",
    invalid: "Введи електронну адресу і пароль від 15 до 128 символів.",
    busy: "Забагато спроб. Зачекай хвилину.",
    expired: "Сесію завершено. Увійди знову.",
    conflict:
      "В іншій вкладці є новіші зміни. Щоб побачити їх, онови сторінку.",
    large: "Завеликий обсяг даних для збереження.",
    network: "Немає з’єднання з локальним сервером.",
  };
  const errorText = (code) =>
    messages[code] || "Сервер недоступний. Спробуй ще раз.";
  async function request(route, data) {
    const response = await fetch("/api/" + route, {
      method: route === "progress" ? "PUT" : data ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(data ? { "Content-Type": "application/json" } : {}),
        ...(user ? { "X-StudyFlow-Session": user.binding } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    const result = await response.json();
    if (!response.ok)
      throw Object.assign(new Error("StudyFlow"), { code: result?.error });
    return result;
  }
  function read(key) {
    if (!user) return localStorage.getItem(key);
    return Object.hasOwn(sections, key)
      ? JSON.stringify(user.progress[sections[key]])
      : null;
  }
  function write(key, value) {
    if (!user) return localStorage.setItem(key, JSON.stringify(value));
    user.progress[sections[key]] = structuredClone(value);
    dirty = true;
    report();
    void flush();
  }
  function report() {
    const node = $("#accountStatus");
    if (node) {
      node.textContent = problem
        ? "Не збережено"
        : dirty
          ? "Зберігаю…"
          : "Збережено";
      node.classList.toggle("failed", !!problem);
    }
  }
  async function flush() {
    if (saving) return saving;
    if (!user || !dirty) return true;
    clearTimeout(retryTimer);
    saving = (async () => {
      try {
        while (dirty) {
          const pending = user.progress;
          const snapshot = { ...pending, revision: user.revision };
          const result = await request("progress", snapshot);
          user.revision = result.revision;
          problem = "";
          DeviceSync.saved();
          dirty = Object.keys(pending).some((k) => snapshot[k] !== pending[k]);
        }
        return true;
      } catch (err) {
        problem = err.code || "network";
        toast(errorText(problem));
        if (problem === "network" || problem === "server")
          retryTimer = setTimeout(flush, 5000);
        return false;
      } finally {
        saving = null;
        report();
      }
    })();
    return saving;
  }
  function authChanged() {
    try {
      sessionStorage.removeItem(guestKey);
      localStorage.setItem(eventKey, String(Date.now()));
    } catch {}
    location.reload();
  }
  function welcome(boot, register = false) {
    root.innerHTML = "";
    main.innerHTML = `<div class="access"><section class="access-panel card">
    <div class="intro"><div class="brand">${brand}StudyFlow</div>
      <h1>Свій план.<br>Свій темп.</h1>
      <p>Плануй заняття, тренуй англійську й повертайся до уроку після перерви.</p>${cat}</div>
    <div class="entry">
      <div class="switch"><button type="button" id="loginTab" class="${register ? "" : "on"}" aria-pressed="${!register}">Вхід</button>
      <button type="button" id="registerTab" class="${register ? "on" : ""}" aria-pressed="${register}">Реєстрація</button></div>
      <h2>${register ? "Створи акаунт" : "Увійди в StudyFlow"}</h2>
      <p>${register ? "Почни з порожнього календаря та власного розкладу." : "Твій розклад і результати зберігаються на цьому комп’ютері."}</p>
      <form id="accessForm" method="post">
        <label>Електронна пошта<input name="email" type="email" autocomplete="username" maxlength="254" required></label>
        <label>Пароль<span class="password-line"><input name="password" type="password" minlength="15" maxlength="128" autocomplete="${register ? "new-password" : "current-password"}" required><button id="reveal" type="button">Показати</button></span></label>
        ${register ? '<small>Від 15 до 128 символів. Вибери окремий пароль для StudyFlow.</small><label>Повтори пароль<input name="confirm" type="password" autocomplete="new-password" maxlength="128" required></label>' : ""}
        <div role="alert" id="loginAlert"></div>
        <button class="primary full" type="submit">${register ? "Створити акаунт" : "Увійти"}${ic("next", 16)}</button>
      </form>
      <button id="guest" class="plain full" type="button">Продовжити без реєстрації</button>
      <small class="guest-note">Гостьові дані залишаться у цьому браузері.</small>
    </div></section></div>`;
    $("#loginTab").onclick = () => welcome(boot);
    $("#registerTab").onclick = () => welcome(boot, true);
    $("#guest").onclick = () => {
      try {
        sessionStorage.setItem(guestKey, "1");
      } catch {}
      boot();
    };
    const form = $("#accessForm"),
      msg = $("#loginAlert");
    $("#reveal").onclick = (e) => {
      const visible = form.elements.password.type === "text";
      form.elements.password.type = visible ? "password" : "text";
      e.currentTarget.textContent = visible ? "Показати" : "Сховати";
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const email = data.get("email"),
        password = data.get("password");
      if (register && data.get("confirm") !== password) {
        msg.textContent = "Паролі не збігаються.";
        return;
      }
      msg.textContent = "";
      const controls = main.querySelectorAll("input,button");
      controls.forEach((el) => (el.disabled = true));
      try {
        await request(register ? "register" : "login", { email, password });
        form.reset();
        authChanged();
      } catch (err) {
        msg.textContent = errorText(err.code);
        controls.forEach((el) => (el.disabled = false));
      }
    };
  }
  function badge() {
    if (!enabled) return "";
    return `${user ? '<span id="accountStatus" aria-live="polite"></span>' : ""}<button class="soft account-btn" id="profile" aria-label="${user ? "Мій акаунт" : "Гостьовий режим і вхід"}">${ic("user")}<span>${user ? "Акаунт" : "Увійти"}</span></button>`;
  }
  function panel() {
    if (!user) {
      pause();
      try {
        sessionStorage.removeItem(guestKey);
      } catch {}
      location.reload();
      return;
    }
    const canImport = importAvailable();
    pop(
      "Мій акаунт",
      `<p class="profile-email">${esc(user.email)}</p>
     <p id="accountIssue" role="alert">${problem ? errorText(problem) : "Календар і уроки зберігаються на цьому Mac або ПК."}</p>
     ${canImport ? '<button id="importGuest" class="soft full">Скопіювати гостьовий прогрес</button><p>Лише для порожнього акаунта. Гостьові дані залишаться у браузері.</p>' : ""}
     <button id="devices" type="button" class="soft full">${ic("repeat", 17)}Синхронізація</button><small id="syncNote"></small>
     <button id="logout" class="primary full">Вийти з акаунта</button>`,
    );
    $("#devices").onclick = DeviceSync.open;
    DeviceSync.refresh();
    if (canImport)
      $("#importGuest").onclick = async (e) => {
        if (
          !confirm(
            "Скопіювати розклад, нотатки та англійську з цього браузера до твого акаунта?",
          )
        )
          return;
        const button = e.currentTarget;
        if (!importAvailable()) return;
        button.disabled = true;
        try {
          const transfer = { revision: 0 };
          for (const [key, section] of Object.entries(sections)) {
            const sectionData = JSON.parse(localStorage.getItem(key) || "{}");
            if (
              !sectionData ||
              typeof sectionData !== "object" ||
              Array.isArray(sectionData)
            )
              throw new Error("Invalid guest data");
            transfer[section] = sectionData;
          }
          // A failed copy must never be retried as an ordinary account edit.
          await request("progress", transfer);
          location.reload();
        } catch (err) {
          $("#accountIssue").textContent = err.code
            ? errorText(err.code)
            : "Копіювання не вдалося. Перевір з’єднання та гостьові дані.";
          button.disabled = false;
        }
      };
    $("#logout").onclick = async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        pause();
        if (!(await flush()) && !confirm("Є незбережені зміни. Вийти без них?"))
          return;
        await request("logout", {});
        dirty = false;
        authChanged();
      } catch (err) {
        if (err.code === "expired") {
          dirty = false;
          location.reload();
          return;
        }
        $("#accountIssue").textContent = errorText(err.code);
      } finally {
        button.disabled = false;
      }
    };
  }
  function importAvailable() {
    return user && !user.revision && !dirty && hasLocal();
  }
  function hasLocal() {
    try {
      return Object.keys(sections).some(
        (key) => localStorage.getItem(key) !== null,
      );
    } catch {
      return false;
    }
  }
  function attach() {
    if ($("#profile")) $("#profile").onclick = panel;
    if (user) DeviceSync.refresh();
    if (importAvailable() && $(".gridbox")) {
      const banner = document.createElement("aside");
      banner.className = "guest-copy";
      banner.innerHTML =
        '<div><strong>У браузері є гостьовий прогрес</strong><p>До першої зміни в новому акаунті можна скопіювати свій календар та англійську.</p></div><button type="button" class="soft">Переглянути</button>';
      banner.querySelector("button").onclick = panel;
      $(".gridbox").before(banner);
    }
    report();
  }
  async function start(boot) {
    if (!enabled) return boot();
    main.innerHTML = '<p class="loading">Відкриваю StudyFlow…</p>';
    try {
      user = await request("session");
    } catch {
      main.innerHTML =
        '<div class="access"><div class="card entry"><h2>Не вдалося відкрити акаунт</h2><p>Перевір, чи запущений StudyFlow на комп’ютері.</p><button class="primary" id="reconnect">Спробувати ще раз</button></div></div>';
      $("#reconnect").onclick = () => location.reload();
      return;
    }
    window.addEventListener("storage", (e) => {
      if (e.key === eventKey) {
        EnglishUI.beforeRender();
        root.replaceChildren();
        main.replaceChildren();
        dlg.close();
        dirty = false;
        location.reload();
      }
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) location.reload();
    });
    window.addEventListener("beforeunload", (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    });
    let guest = false;
    try {
      guest = sessionStorage.getItem(guestKey) === "1";
    } catch {}
    if (user)
      DeviceSync.start({
        linked: user.linked,
        call: (data) => request("sync", data),
        flush,
        revision: () => user.revision,
        pending: () => dirty || !!saving,
      });
    if (user || guest) boot();
    else welcome(boot);
  }
  return {
    start,
    read,
    write,
    badge,
    attach,
    enabled,
    async openHarness() {
      try {
        await request("learnharness", {});
      } catch (e) {
        toast(
          e.code === "expired"
            ? errorText(e.code)
            : "Не вдалося відкрити LearnHarness на цьому комп’ютері.",
        );
      }
    },
    authenticated: () => !!user,
  };
})();
