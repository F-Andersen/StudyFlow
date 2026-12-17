// Topic IDs stay stable when labels, sources or order change.
const StudyPaths = (() => {
  const docs = "https://developer.mozilla.org/en-US/docs/";
  const jsGuide = docs + "Web/JavaScript/Guide/";
  const web = [
    [
      "web",
      "Як браузер отримує сторінку",
      "Поясни шлях запиту від адресного рядка до відповіді сервера. Перевір один запит у Network.",
      docs +
        "Learn_web_development/Getting_started/Web_standards/How_the_web_works",
      "browser-environment",
    ],
    [
      "layout",
      "HTML, доступність, CSS, Flexbox і Grid",
      "Зверстай форму з підписами та сітку з трьох карток. Перевір Tab і вузький екран.",
      docs + "Learn_web_development/Core/CSS_layout",
      "styles-and-classes",
    ],
    [
      "git",
      "Термінал, Git і GitHub",
      "Створи дві гілки, порівняй зміни до і після git add та поясни результат злиття.",
      "https://git-scm.com/book/uk/v2",
    ],
    [
      "js",
      "JavaScript з нуля",
      "Напиши функцію-лічильник. Поясни типи значень, область видимості й замикання.",
      jsGuide + "Grammar_and_types",
      "variables",
    ],
    [
      "dom",
      "DOM і події",
      "Створи список із додаванням та видаленням рядків через один обробник.",
      docs + "Learn_web_development/Core/Scripting/DOM_scripting",
      "dom-nodes",
    ],
    [
      "objects",
      "Об’єкти, масиви, this і прототипи",
      "Згрупуй масив занять за напрямами й додай об’єкту метод підрахунку хвилин.",
      jsGuide + "Working_with_objects",
      "object",
    ],
    [
      "async",
      "Цикл подій, проміси й async/await",
      "Передбач порядок виводу для таймера й промісу, потім перевір у консолі.",
      jsGuide + "Using_promises",
      "promise-basics",
    ],
    [
      "fetch",
      "HTTP, fetch та обробка помилок",
      "Покажи завантаження, результат і стан помилки під час запиту JSON.",
      docs + "Web/API/Fetch_API/Using_Fetch",
      "fetch",
    ],
    [
      "ts",
      "TypeScript",
      "Опиши типи для відповіді API та оброби відсутнє значення без any.",
      "https://www.typescriptlang.org/docs/handbook/intro.html",
    ],
    [
      "react",
      "Компоненти, стан та ефекти React",
      "Збери список занять з фільтром і винеси рядок у компонент.",
      "https://react.dev/learn",
    ],
    [
      "forms",
      "Форми, маршрути та серверні дані",
      "Додай форму редагування, стан завантаження та перехід за прямим посиланням.",
      "https://reactrouter.com/start/declarative/routing",
      "forms-submit",
    ],
    [
      "qa",
      "Тести, налагодження, безпека й швидкодія",
      "Знайди причину помилки у DevTools, додай тест і порівняй час завантаження.",
      docs + "Learn_web_development/Extensions/Testing",
      "debugging-chrome",
    ],
    [
      "ci",
      "Архітектура, збірка, CI/CD та рев’ю",
      "Відокрем логіку від інтерфейсу та запусти тести під час збірки.",
      "https://docs.github.com/en/actions",
      "modules-intro",
    ],
    [
      "project",
      "Самостійний проєкт",
      "Реалізуй одну функцію від вимог до тестів і поясни обрані рішення.",
    ],
    [
      "api",
      "Node.js, REST, SQL і міграції",
      "Створи API із типами, двома пов’язаними таблицями та міграцією.",
      "https://nodejs.org/learn/getting-started/introduction-to-nodejs",
      "json",
    ],
    [
      "ship",
      "Авторизація, Docker, запуск і моніторинг",
      "Збери застосунок із входом, перевір обмеження доступу й додай перевірку стану.",
      "https://docs.docker.com/learn/",
      "cookie",
    ],
  ];
  const guide = [
    ["Introduction", "Вступ до JavaScript", "intro"],
    ["Grammar_and_types", "Граматика, змінні й типи", "variables"],
    ["Control_flow_and_error_handling", "Умови та обробка помилок", "ifelse"],
    ["Loops_and_iteration", "Цикли та перебір", "while-for"],
    ["Functions", "Функції", "function-basics"],
    ["Expressions_and_operators", "Вирази й оператори", "operators"],
    ["Numbers_and_strings", "Числа та рядки", "number"],
    ["Representing_dates_times", "Дата й час", "date"],
    ["Regular_expressions", "Регулярні вирази", "regexp-introduction"],
    ["Indexed_collections", "Масиви й індексовані колекції", "array"],
    ["Keyed_collections", "Колекції з ключами", "map-set"],
    ["Working_with_objects", "Робота з об’єктами", "object"],
    ["Using_classes", "Класи", "class"],
    ["Using_promises", "Проміси", "promise-basics"],
    ["Typed_arrays", "Типізовані масиви", "arraybuffer-binary-arrays"],
    ["Iterators_and_generators", "Ітератори й генератори", "generators"],
    ["Resource_management", "Управління ресурсами", "try-catch"],
    ["Internationalization", "Міжнародні формати"],
    ["Modules", "Модулі", "modules-intro"],
    ["Language_overview", "Огляд мови", "javascript-specials"],
    ["Data_structures", "Структури даних", "types"],
    [
      "Enumerability_and_ownership_of_properties",
      "Перебір власних і успадкованих властивостей",
      "property-descriptors",
    ],
    [
      "Inheritance_and_the_prototype_chain",
      "Прототипи й наслідування",
      "prototype-inheritance",
    ],
    [
      "Equality_comparisons_and_sameness",
      "Порівняння та рівність",
      "comparison",
    ],
    ["Closures", "Замикання", "closure"],
    ["Meta_programming", "Метапрограмування", "proxy"],
    ["Memory_management", "Управління пам’яттю", "garbage-collection"],
    ["Agent_communication_and_coordination", "Взаємодія агентів JavaScript"],
  ];
  const pyDocs = "https://docs.python.org/3/";
  const python = [
    [
      "first",
      "Перший скрипт, змінні й типи",
      "Створи середовище та перетвори кількість хвилин на години й хвилини.",
      pyDocs + "tutorial/introduction.html",
    ],
    [
      "loops",
      "Умови й цикли",
      "Знайди всі вільні дні у списку занять.",
      pyDocs + "tutorial/controlflow.html",
    ],
    [
      "collections",
      "Списки, кортежі, множини та словники",
      "Порахуй кількість занять для кожного предмета.",
      pyDocs + "tutorial/datastructures.html",
    ],
    [
      "modules",
      "Функції та модулі",
      "Винеси підрахунок часу в модуль і виклич його з іншого файлу.",
      pyDocs + "tutorial/modules.html",
    ],
    [
      "files",
      "Файли, JSON та винятки",
      "Завантаж розклад із JSON і поясни, що відбудеться за відсутності файлу.",
      pyDocs + "tutorial/inputoutput.html",
    ],
    [
      "classes",
      "Класи й об’єкти",
      "Створи клас заняття з перевіркою тривалості.",
      pyDocs + "tutorial/classes.html",
    ],
    [
      "tests",
      "Анотації типів і pytest",
      "Напиши тести для порожнього списку та накладання двох занять.",
      "https://docs.pytest.org/en/stable/getting-started.html",
    ],
    [
      "http",
      "HTTP та API",
      "Прочитай JSON через HTTP і оброби недоступний ресурс.",
      pyDocs + "library/urllib.request.html",
    ],
    [
      "sql",
      "SQLite та SQL",
      "Збережи розклад і вибери заняття за датою.",
      pyDocs + "library/sqlite3.html",
    ],
    [
      "data",
      "NumPy і pandas",
      "Побудуй зведення тривалості занять за тиждень.",
      "https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html",
    ],
    [
      "async",
      "Асинхронність і FastAPI",
      "Додай асинхронний маршрут, перевір помилкову дату.",
      "https://fastapi.tiangolo.com/tutorial/",
    ],
    [
      "project",
      "Власний API",
      "Напиши тести до API і поясни запуск у README.",
      "https://fastapi.tiangolo.com/tutorial/testing/",
    ],
  ];
  const torch = "https://docs.pytorch.org/tutorials/beginner/basics/";
  const sk = "https://scikit-learn.org/stable/modules/";
  const ai = [
    [
      "vectors",
      "Вектори та матриці",
      "Створи дві матриці, перевір їх розмірність і перемнож.",
      "https://numpy.org/doc/stable/user/absolute_beginners.html",
    ],
    [
      "clean",
      "Підготовка даних",
      "Знайди пропуски та обери спосіб їх обробки.",
      sk + "preprocessing.html",
    ],
    [
      "split",
      "Тренувальна і тестова вибірки",
      "Розділи дані до навчання і перевір відсутність перетинів.",
      sk + "cross_validation.html",
    ],
    [
      "regression",
      "Лінійна регресія",
      "Порівняй прогноз із середнім за помилкою на тестовій вибірці.",
      sk + "linear_model.html",
    ],
    [
      "metrics",
      "Класифікація та метрики",
      "Побудуй матрицю помилок і поясни precision та recall.",
      sk + "model_evaluation.html",
    ],
    [
      "gradient",
      "Градієнтний спуск",
      "Виконай крок оновлення ваг для простої функції.",
      torch + "autogradqs_tutorial.html",
    ],
    [
      "tensors",
      "Тензори PyTorch, CPU і GPU",
      "Створи тензор і перевір доступний пристрій.",
      torch + "tensorqs_tutorial.html",
    ],
    [
      "layers",
      "Шари й функції активації",
      "Накресли розміри входів і виходів двох шарів.",
      torch + "buildmodel_tutorial.html",
    ],
    [
      "training",
      "Навчання першої мережі",
      "Збери цикл навчання і запиши втрати після кожної епохи.",
      torch + "optimization_tutorial.html",
    ],
    [
      "validation",
      "Валідація й перенавчання",
      "Зістав графіки навчальної та валідаційної помилки.",
      sk + "learning_curve.html",
    ],
    [
      "export",
      "Збереження та запуск моделі",
      "Збережи ваги і звір прогноз після повторного відкриття.",
      torch + "saveloadrun_tutorial.html",
    ],
    [
      "project",
      "Самостійний проєкт",
      "Порівняй модель з базовим прогнозом і опиши обмеження результатів.",
      torch + "intro.html",
    ],
  ];
  const rows = (items) =>
    items.map(([id, title, goal, url, book]) => ({
      id,
      title,
      goal,
      url,
      book,
    }));
  function catalog(chapters) {
    return [
      {
        id: "js",
        k: "js",
        name: "Веброзробка",
        source: "План LearnHarness",
        topics: rows(web),
      },
      {
        id: "mdn",
        k: "js",
        name: "JavaScript з нуля",
        source: "MDN · JavaScript Guide",
        topics: guide.map(([id, title, book]) => ({
          id,
          title,
          url: jsGuide + id,
          book,
        })),
      },
      {
        id: "book",
        k: "js",
        name: "Підручник JavaScript",
        source: "Українська читальня",
        topics: chapters.map(([id, title, minutes]) => ({
          id,
          title,
          minutes,
          book: id,
        })),
      },
      {
        id: "py",
        k: "py",
        name: "Python",
        source: "Від основ до API",
        topics: rows(python),
      },
      {
        id: "ai",
        k: "ai",
        name: "Нейромережі",
        source: "NumPy, scikit-learn і PyTorch",
        topics: rows(ai),
      },
    ];
  }
  function totals(path, marks = {}, date) {
    const done = path.topics.filter((t) => marks[t.id]);
    return {
      count: done.length,
      pct: Math.round((100 * done.length) / path.topics.length),
      today: done.filter((t) => marks[t.id] === date).length,
      next: path.topics.find((t) => !marks[t.id]),
    };
  }
  return { catalog, totals };
})();
if (typeof module !== "undefined") module.exports = StudyPaths;
