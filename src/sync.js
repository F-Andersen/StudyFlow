// The browser only talks to its own loopback server. SSH stays outside the page.
const DeviceSync = (() => {
  const configured = document.documentElement.hasAttribute("data-sync");
  const errors = {
    offline:
      "Немає зв’язку із сервером. Локальні зміни залишилися на пристрої.",
    badCode: "Код не підходить або сховище відсутнє на цьому сервері.",
    integrity:
      "Не вдалося перевірити цілісність або версію копії. Перезапис зупинено.",
    conflict:
      "Дані на пристрої змінилися. Онови сторінку перед повторною спробою.",
    reviewAgain:
      "На сервері вже є новіші зміни. Повтори синхронізацію та звір версії.",
    syncBusy: "Обмін уже триває. Спробуй ще раз за мить.",
    expired: "Сесія завершилась. Увійди в акаунт ще раз.",
    large: "Об’єднаний запис завеликий для StudyFlow.",
    local: "Спочатку збережи локальні зміни.",
  };
  const problem = (e) =>
    errors[e.code] || "Обмін не завершено. Перевір підключення.";
  let api,
    linked = false,
    state = "",
    timer,
    background,
    busy = false;
  const dateTime = (t) => new Date(t).toLocaleString("uk-UA");
  function notify(next) {
    state = next;
    const profile = $("#profile");
    if (profile) {
      profile.classList.toggle("sync-notice", !!next);
      if (next) profile.title = next;
      else profile.removeAttribute("title");
    }
    const text = $("#syncNote");
    if (text) text.textContent = next;
  }
  function schedule(delay = 8000) {
    if (!linked) return;
    clearTimeout(timer);
    timer = setTimeout(auto, delay);
  }
  async function auto() {
    if (
      !linked ||
      busy ||
      background ||
      document.hidden ||
      dlg.open ||
      api.pending()
    )
      return;
    background = api.call({ action: "auto", revision: api.revision() });
    try {
      const result = await background;
      const message = result.incoming
        ? "На іншому пристрої є зміни. Відкрий Акаунт → Синхронізація."
        : "";
      if (message && !state) toast(message);
      notify(message);
    } catch (err) {
      notify(problem(err));
    } finally {
      background = null;
    }
  }
  function start(options) {
    if (!configured) return;
    api = options;
    linked = !!options.linked;
    schedule(1200);
    setInterval(auto, 90000);
    window.addEventListener("online", () => schedule(1500));
    window.addEventListener("focus", () => schedule(2500));
  }
  const footer = () =>
    '<button class="plain full" id="syncBack">До налаштувань</button>';
  function display(body) {
    pop("Синхронізація", `<div class="sync-controls">${body}</div>`);
    if ($("#syncBack")) $("#syncBack").onclick = open;
    if ($("#syncCode"))
      dlg.addEventListener(
        "close",
        () => {
          if (!dlg.open && $("#syncCode")) $("#syncCode").value = "";
        },
        { once: true },
      );
  }
  function pairing(code) {
    display(`<p>На іншому пристрої відкрий <b>Акаунт → Синхронізація</b> та введи цей код.</p>
      <label>Особистий код<input id="syncCode" readonly spellcheck="false" autocomplete="off" value="${esc(code)}"></label>
      <small>Це ключ до навчальних даних. Зберігай його приватно. Не надсилай у чат і не додавай до Git.</small>
      <button id="copySync" class="primary full">Скопіювати код</button>${footer()}`);
    $("#copySync").onclick = async () => {
      const field = $("#syncCode");
      field.select();
      try {
        await navigator.clipboard.writeText(field.value);
        toast("Код скопійовано.");
      } catch {
        toast("Виділений код можна скопіювати вручну.");
      }
    };
  }
  function fieldName(path) {
    const [area, field, kind, source, topic] = path.split(" / ");
    if (area === "english")
      return (
        "Англійська · " +
        (EnglishCourse.find((item) => String(item.id) === kind)?.title || field)
      );
    if (field === "maps") {
      const label = {
        notes: "Нотатка",
        practice: "Практика",
        marks: "Завершена тема",
        pins: "Вчити далі",
        custom: "Свій курс",
      }[kind];
      const map = Roadmaps.paths().find((item) => item.id === source);
      return [
        label || "Дорожня карта",
        map?.name || source,
        map?.topics.find((item) => item.id === topic)?.title || topic,
      ]
        .filter(Boolean)
        .join(" · ");
    }
    if (field?.startsWith("d.")) return "Заняття · " + field.slice(2);
    if (field?.startsWith("rules."))
      return "Шаблон · " + dnames[Number(field.slice(6))];
    return (
      { goalStart: "Початок піврічного плану", active: "Активний таймер" }[
        field
      ] || path
    );
  }
  function review(r) {
    const item = (c) =>
      `<div class="sync-change"><b>${esc(fieldName(c.path))}</b><small>На пристрої</small><pre>${esc(c.local)}</pre><small>На сервері</small><pre>${esc(c.remote)}</pre></div>`;
    display(`<h3>Потрібен вибір версії</h3>
      <p>Кількість розбіжностей — ${r.count}. ${r.count > r.conflicts.length ? "Показано перші " + r.conflicts.length + "." : ""}Вибір стосується всіх конфліктів. Решта змін об’єднається.</p>
      <div class="sync-review">${r.conflicts.map(item).join("")}</div>
      <button id="preferLocal" class="soft full">Залишити версії з цього пристрою</button>
      <button id="preferRemote" class="soft full">Взяти версії із сервера</button>
      <button id="reviewLater" class="plain full">Вирішити пізніше</button>`);
    $("#reviewLater").onclick = () => dlg.close();
    for (const [id, prefer] of [
      ["#preferLocal", "local"],
      ["#preferRemote", "remote"],
    ]) {
      $(id).onclick = () => run("resolve", { prefer, version: r.version });
    }
  }
  function settings(r) {
    linked = r.linked;
    const backups = r.backups
      .map(
        (b) =>
          `<option value="${b.id}">${esc(dateTime(b.created))} · №${b.id}</option>`,
      )
      .join("");
    const controls = linked
      ? `
      <p><b>Пристрої пов’язані</b></p>
      <p>${r.updated ? "Останній обмін · " + esc(dateTime(r.updated)) : "Початкове об’єднання ще триває."}${r.pending ? " Є локальні зміни." : ""}</p>
      <p>Зміни надсилаються автоматично. Щоб прийняти інші записи, натисни кнопку нижче. Після об’єднання сторінка оновиться.</p>
      <button id="syncNow" class="primary full">Синхронізувати зараз</button>
      <button id="showSync" class="soft full">Показати код підключення</button>
      <button id="unlinkSync" class="plain full">Від’єднати цей пристрій</button>`
      : `
      <p>На першому пристрої створи код. На другому введи його, щоб об’єднати навчальні дані. Логіни й паролі залишаться окремими.</p>
      <button id="createSync" class="primary full">Створити код на цьому пристрої</button>
      <form id="linkSync" autocomplete="off"><label>Код з іншого пристрою<input name="code" type="password" minlength="43" maxlength="43" autocomplete="off" required></label>
      <button class="soft full">Підключити й об’єднати</button></form>`;
    display(`<p id="syncNote" role="status">${esc(state)}</p>${controls}
      ${backups ? `<details><summary>Локальні резервні копії</summary>${linked ? "<p>Для відновлення спершу від’єднай пристрій. Копії зберігаються на цьому комп’ютері.</p>" : `<label>Перед об’єднанням<select id="backupId">${backups}</select></label><button id="restoreSync" class="soft full">Відновити на цьому пристрої</button>`}</details>` : ""}`);
    if (linked) {
      $("#syncNow").onclick = () => run("run");
      $("#showSync").onclick = () => run("code");
      $("#unlinkSync").onclick = () => {
        if (
          confirm(
            "Вимкнути обмін на цьому пристрої? Дані тут і на сервері залишаться.",
          )
        )
          run("disconnect");
      };
    } else {
      $("#createSync").onclick = () => {
        if (
          confirm(
            "Зберегти зашифровану копію календаря, карт, нотаток та уроків на налаштованому сервері?",
          )
        )
          run("create");
      };
      $("#linkSync").onsubmit = (e) => {
        e.preventDefault();
        if (
          confirm(
            "Об’єднати цей профіль із даними за кодом? Пристрої отримають спільний доступ до календаря, нотаток і навчальних результатів.",
          )
        )
          run("pair", { code: e.target.elements.code.value.trim() });
      };
      if ($("#restoreSync"))
        $("#restoreSync").onclick = () => {
          if (
            confirm(
              "Відновити вибрану копію? Поточні дані потраплять до резервних копій.",
            )
          )
            run("restore", { id: +$("#backupId").value });
        };
    }
  }
  async function run(action, options = {}) {
    if (busy) return;
    busy = true;
    display('<p role="status">Перевіряю дані…</p>');
    dlg.oncancel = (e) => e.preventDefault();
    dlg.querySelector("[data-a=close]").disabled = true;
    try {
      if (background) await background.catch(() => {});
      if (!(await api.flush())) throw { code: "local" };
      const r = await api.call({
        action,
        revision: api.revision(),
        ...options,
      });
      if (action === "status") return settings(r);
      if (action === "code") return pairing(r.code);
      if (r.changed) {
        location.reload();
        return;
      }
      linked = !!r.linked;
      notify(r.conflicts ? "Є розбіжності. Вибери версію для об’єднання." : "");
      if (r.conflicts) return review(r);
      if (r.code) return pairing(r.code);
      settings(await api.call({ action: "status" }));
      toast(linked ? "Дані синхронізовано." : "Готово.");
    } catch (err) {
      display(`<p role="alert">${esc(problem(err))}</p>${footer()}`);
    } finally {
      dlg.oncancel = null;
      busy = false;
    }
  }
  function open() {
    if (!configured)
      return display(`<h3>Підключення через SSH</h3><p>Спершу налаштуй доступ до свого Linux-сервера на кожному комп’ютері. У папці StudyFlow запусти команду зі своєю адресою сервера.</p>
      <pre>npm run sync:setup -- user@host</pre><p>Після перевірки перезапусти StudyFlow. Гостьові дані в обміні участі не беруть.</p>`);
    return run("status");
  }
  return { start, open, refresh: () => notify(state), saved: () => schedule() };
})();
