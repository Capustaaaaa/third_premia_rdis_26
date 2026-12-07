const mainNominations = [
  ["01","ЛИДЕРСТВО","ЛИДЕР ГОДА","Для участника, который проявил инициативность, ответственность и лидерские качества, стал примером для команды и вдохновил окружающих на новые достижения."],
  ["02","ПРОЕКТЫ","ПРОЕКТ ГОДА","Для наиболее значимого проекта, который объединил участников, предложил интересное решение и принёс заметные результаты региональному сообществу."],
  ["03","КОМАНДА","КОМАНДА ГОДА","Для команды, которая продемонстрировала слаженную работу, взаимную поддержку, вовлечённость и способность достигать общих целей."],
  ["04","ИНИЦИАТИВА","ИНИЦИАТИВА ГОДА","Для идеи, которая не осталась на бумаге, а превратилась в реальные действия, объединила единомышленников и дала начало позитивным изменениям."],
  ["05","МЕДИА","МЕДИА ГОДА","Для наиболее результативной информационной деятельности: ярких публикаций, качественного освещения событий и продвижения ценностей детского общественного движения."],
  ["06","ДОБРО","ДОБРОЕ ДЕЛО ГОДА","Для инициативы, направленной на помощь окружающим, развитие добровольчества, поддержку людей и формирование культуры взаимопомощи."],
  ["07","СОТРУДНИЧЕСТВО","ПАРТНЁРСТВО ГОДА","Для наиболее эффективного взаимодействия, благодаря которому появились новые возможности, совместные проекты и значимые результаты."],
  ["08","РАЗВИТИЕ","ПРОРЫВ ГОДА","Для участника или объединения, показавшего заметный рост, освоившего новые направления деятельности и достигшего качественно нового уровня работы."],
  ["09","ВКЛАД","ВКЛАД В РАЗВИТИЕ РДИС","Для тех, чья системная работа, активность и вовлечённость стали важной частью развития регионального детского инициативного совета."]
];

const EXPECTED_SPECIAL_COUNT = 10;
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxvexMb2ZeNdXot1e0sAshaTw3-uaJ01vWjC9KbWuBz3nJhL5fiRtzp9IGNqsuW3FNEEg/exec";
const selected = Object.create(null);
const $ = (selector) => document.querySelector(selector);
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

const specialNominationsPromise = fetch("nominations.json", { cache: "no-store" }).then((response) => {
  if (!response.ok) throw new Error("Не удалось загрузить список номинаций.");
  return response.json();
});

function makeRequestId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Apps Script возвращает HTML в iframe и передаёт результат родительской странице через postMessage.
function postToAppsScript(fields) {
  return new Promise((resolve, reject) => {
    const requestId = makeRequestId();
    const iframe = document.createElement("iframe");
    iframe.name = `rdis-frame-${requestId}`;
    iframe.style.display = "none";
    iframe.setAttribute("aria-hidden", "true");

    const form = document.createElement("form");
    form.method = "POST";
    form.action = APPS_SCRIPT_URL;
    form.target = iframe.name;
    form.style.display = "none";

    const values = { ...fields, requestId };
    Object.entries(values).forEach(([name, value]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = String(value ?? "");
      form.appendChild(input);
    });

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timeout);
      form.remove();
      iframe.remove();
    };
    const onMessage = (event) => {
      if (event.source !== iframe.contentWindow) return;
      const message = event.data;
      if (!message || message.channel !== "rdis-premia" || message.requestId !== requestId) return;
      cleanup();
      if (message.data?.ok) resolve(message.data);
      else reject(new Error(message.data?.error || "Сервер не принял запрос."));
    };
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("Сервер не ответил. Проверь подключение и попробуй ещё раз."));
    }, 30000);

    window.addEventListener("message", onMessage);
    document.body.append(iframe, form);
    form.submit();
  });
}

function renderMainCards() {
  $("#mainCards").innerHTML = mainNominations.map(([num, group, title, description]) => `
    <article class="nom-card">
      <div class="card-index">${num} / ${escapeHtml(group)}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(description)}</p>
    </article>`).join("");
}

function updateProgress(nominations) {
  const count = Object.keys(selected).length;
  $("#voteProgress").textContent = `Выбрано номинаций: ${count} из ${nominations.length}`;
  $("#openFinalVote").disabled = count !== nominations.length;
  $("#openFinalVote").style.opacity = count === nominations.length ? "1" : ".55";
  nominations.forEach((nomination) => {
    const button = document.querySelector(`[data-nomination="${CSS.escape(nomination.id)}"]`);
    if (!button) return;
    const candidate = selected[nomination.id];
    button.innerHTML = candidate
      ? `<span>✓</span> ${escapeHtml(candidate)}`
      : `<span>✦</span> ВЫБРАТЬ УЧАСТНИКА`;
    button.classList.toggle("is-selected", Boolean(candidate));
  });
}

function openCandidateDialog(nomination, nominations) {
  $("#dialogNumber").textContent = `${nomination.id} / СПЕЦИАЛЬНАЯ НОМИНАЦИЯ`;
  $("#dialogTitle").textContent = nomination.title;
  $("#dialogDescription").textContent = nomination.description;
  const candidates = Array.isArray(nomination.candidates) ? nomination.candidates : [];
  $("#candidateList").innerHTML = candidates.length ? candidates.map((candidate) => `
    <label class="candidate">
      <input type="radio" name="candidateChoice" value="${escapeHtml(candidate)}" ${selected[nomination.id] === candidate ? "checked" : ""}>
      <span>${escapeHtml(candidate)}</span>
    </label>`).join("") : `<p class="form-error">Для этой номинации пока не добавлены кандидаты.</p>`;
  const button = $("#demoVote");
  button.disabled = !candidates.length;
  button.textContent = selected[nomination.id] ? "Изменить выбор" : "Подтвердить выбор";
  button.style.opacity = candidates.length ? "1" : ".5";
  button.style.cursor = candidates.length ? "pointer" : "not-allowed";
  button.onclick = () => {
    const choice = document.querySelector('input[name="candidateChoice"]:checked');
    if (!choice) return showToast("Сначала выбери участника");
    selected[nomination.id] = choice.value;
    $("#voteDialog").close();
    updateProgress(nominations);
  };
  $("#voteDialog").showModal();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 3000);
}

async function submitVote(event, nominations) {
  event.preventDefault();
  const error = $("#finalVoteError");
  const submitButton = $("#sendVoteButton");
  error.textContent = "";
  if (Object.keys(selected).length !== nominations.length) {
    error.textContent = `Необходимо выбрать участников во всех ${nominations.length} номинациях.`;
    return;
  }
  const formData = new FormData(event.currentTarget);
  const fullName = String(formData.get("fullName") || "").trim();
  const telegram = String(formData.get("telegram") || "").trim();
  if (fullName.length < 5) {
    error.textContent = "Укажи фамилию, имя и отчество.";
    return;
  }
  if (!telegram) {
    error.textContent = "Укажи контакт для связи.";
    return;
  }

  const vote = {
    fullName,
    telegram,
    votes: Object.fromEntries(nominations.map((nomination) => [nomination.id, selected[nomination.id]]))
  };

  submitButton.disabled = true;
  submitButton.textContent = "Отправляем голос…";
  try {
    await postToAppsScript({ action: "vote", vote: JSON.stringify(vote) });
    $("#finalVoteDialog").close();
    $("#finalVoteForm").reset();
    Object.keys(selected).forEach((key) => delete selected[key]);
    updateProgress(nominations);
    showToast("Голос успешно отправлен. Спасибо за участие!");
  } catch (err) {
    error.textContent = `${err.message} Если ошибка повторяется, сообщи организаторам.`;
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Отправить голос <span>↗</span>';
  }
}

async function init() {
  renderMainCards();
  try {
    const nominations = await specialNominationsPromise;
    if (!Array.isArray(nominations) || nominations.length !== EXPECTED_SPECIAL_COUNT) {
      throw new Error(`В nominations.json должно быть ровно ${EXPECTED_SPECIAL_COUNT} специальных номинаций.`);
    }
    $("#specialCards").innerHTML = nominations.map((nomination) => `
      <article class="nom-card">
        <div class="card-index">${escapeHtml(nomination.id)} / СПЕЦИАЛЬНАЯ</div>
        <h3>${escapeHtml(nomination.title)}</h3>
        <p>${escapeHtml(nomination.description)}</p>
        <button class="choose-button" type="button" data-nomination="${escapeHtml(nomination.id)}"><span>✦</span> ВЫБРАТЬ УЧАСТНИКА</button>
      </article>`).join("");

    nominations.forEach((nomination) => {
      document.querySelector(`[data-nomination="${CSS.escape(nomination.id)}"]`)
        .addEventListener("click", () => openCandidateDialog(nomination, nominations));
    });
    updateProgress(nominations);
    $("#openFinalVote").addEventListener("click", () => {
      if (Object.keys(selected).length === nominations.length) $("#finalVoteDialog").showModal();
    });
    $("#finalVoteForm").addEventListener("submit", (event) => submitVote(event, nominations));
  } catch (error) {
    $("#specialCards").innerHTML = `<p class="form-error">${escapeHtml(error.message)}</p>`;
    $("#voteProgress").textContent = "Не удалось загрузить номинации";
  }

  const menuToggle = $(".menu-toggle");
  if (menuToggle) menuToggle.addEventListener("click", () => $(".nav").classList.toggle("open"));
  document.querySelectorAll(".nav a").forEach((link) => link.addEventListener("click", () => $(".nav").classList.remove("open")));
}

init();
