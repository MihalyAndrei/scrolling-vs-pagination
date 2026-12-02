const TOTAL_CATALOG_SIZE = 250;
const PAGE_BATCH_SIZE = 24;
const TARGET_COUNT_TO_FIND = 3;
const STORAGE_KEY = "hci_two_stage_runs_v1";

let items = [];
let stage = "pagination"; 
let currentPageIndex = 0;
let infiniteCount = PAGE_BATCH_SIZE;

let runActive = false;
let startTime = 0;
let timerId = null;

let paginationTime = "0.00";
let infiniteTime = "0.00";

let activeParticipant = "";
let selectedValidIds = new Set();
let completedStages = 0;
let interactionsCount = 0;
let wrongClicks = 0;

let results = loadResults();

const stageConfigs = {
  pagination: {
    label: "1/2 - Pagination",
    category: "furniture",
    minPrice: 0,
    maxPrice: 500,
    eligibleCount: 0
  },
  infinite: {
    label: "2/2 - Infinite Scroll",
    category: "home decoration",
    minPrice: 0,
    maxPrice: 500,
    eligibleCount: 0
  }
};

const views = {
  home: document.getElementById("view-home"),
  test: document.getElementById("view-test"),
  table: document.getElementById("view-table")
};

const participantInputEl = document.getElementById("participant-input");
const setupBoxEl = document.getElementById("setup-box");
const runHeaderEl = document.getElementById("run-header");
const lblParticipantEl = document.getElementById("lbl-participant");
const lblStageEl = document.getElementById("lbl-stage");
const timerEl = document.getElementById("timer");
const taskInstructionEl = document.getElementById("task-instruction");
const taskProgressEl = document.getElementById("task-progress");
const feedbackMsgEl = document.getElementById("feedback-msg");

const catalogBoxEl = document.getElementById("catalog-box");
const containerEl = document.getElementById("container");
const navEl = document.getElementById("nav");

const likertBoxEl = document.getElementById("likert-box");
const likertFormEl = document.getElementById("likert-form");
const runSummaryEl = document.getElementById("run-summary");
const resultsTbodyEl = document.getElementById("results-tbody");

function loadResults() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveResults() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
}

function showView(name) {
  Object.entries(views).forEach(([k, el]) => {
    el.classList.toggle("active", k === name);
  });
  if (name === "table") {
    renderTable();
  }
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeCategory(raw) {
  return String(raw || "").replaceAll("-", " ").trim().toLowerCase();
}

function computeRange(allItems, rawCat, desired = 30) {
  const category = normalizeCategory(rawCat);
  const prices = allItems
    .filter(x => x.category === category)
    .map(x => x.priceNum)
    .sort((a, b) => a - b);

  if (!prices.length) {
    return { category, minPrice: 0, maxPrice: 9999, eligibleCount: 0 };
  }

  const count = Math.min(desired, prices.length);
  const minPrice = Math.floor(prices[0]);
  const maxPrice = Math.ceil(prices[count - 1]);

  const eligibleCount = allItems.filter(
    x => x.category === category && x.priceNum >= minPrice && x.priceNum <= maxPrice
  ).length;

  return { category, minPrice, maxPrice, eligibleCount };
}

async function loadCatalog() {
  try {
    const [r1, r2] = await Promise.all([
      fetch("https://dummyjson.com/products?limit=100&skip=0"),
      fetch("https://dummyjson.com/products?limit=100&skip=100")
    ]);
    const [d1, d2] = await Promise.all([r1.json(), r2.json()]);
    const all = [...(d1.products || []), ...(d2.products || [])];

    const excluded = new Set(["beauty", "fragrances"]);
    const filtered = all.filter(p => !excluded.has(p.category));
    const source = filtered.length ? filtered : all;

    const built = Array.from({ length: TOTAL_CATALOG_SIZE }, (_, idx) => {
      const p = source[idx % source.length];
      const priceNum = Number(p.price) || 0;
      return {
        id: idx + 1,
        title: p.title,
        category: normalizeCategory(p.category),
        priceNum,
        price: `$${priceNum.toFixed(2)}`,
        image: p.thumbnail || (p.images && p.images[0]) || ""
      };
    });

    items = shuffleArray(built);
    stageConfigs.pagination = {
      ...stageConfigs.pagination,
      ...computeRange(items, "furniture", 30)
    };
    stageConfigs.infinite = {
      ...stageConfigs.infinite,
      ...computeRange(items, "home decoration", 30)
    };
  } catch (err) {
    console.error("Catalog error:", err);
  }
}

function updateTaskText() {
  const cfg = stageConfigs[stage];
  lblStageEl.textContent = cfg.label;
  taskInstructionEl.textContent =
    `Task: Select ${TARGET_COUNT_TO_FIND} products in "${cfg.category}" between $${cfg.minPrice} and $${cfg.maxPrice}.`;
  taskProgressEl.textContent = `Selected: ${selectedValidIds.size} / ${TARGET_COUNT_TO_FIND}`;
}

function isEligible(item) {
  const cfg = stageConfigs[stage];
  return (
    item.category === cfg.category &&
    item.priceNum >= cfg.minPrice &&
    item.priceNum <= cfg.maxPrice
  );
}

function renderItems(list, append = false) {
  const html = list
    .map(item => {
      const picked = selectedValidIds.has(item.id);
      return `
        <div class="card ${picked ? "selected-match" : ""}" data-id="${item.id}">
          <img src="${item.image}" alt="${item.title}" class="card-img" loading="lazy" />
          <h3>${item.title}</h3>
          <p>${item.category} - <strong>${item.price}</strong></p>
          ${picked ? `<p><strong>Selected</strong></p>` : ""}
        </div>
      `;
    })
    .join("");

  if (append) {
    containerEl.insertAdjacentHTML("beforeend", html);
  } else {
    containerEl.innerHTML = html;
  }
}

function renderPaginationButtons() {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_BATCH_SIZE));
  navEl.innerHTML = Array.from({ length: totalPages }, (_, idx) => {
    const cls = idx === currentPageIndex ? "active" : "";
    return `<button type="button" class="${cls}" data-page="${idx}">Page ${idx + 1}</button>`;
  }).join("");
}

function renderStageCatalog() {
  navEl.innerHTML = "";
  window.scrollTo(0, 0);

  if (stage === "pagination") {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_BATCH_SIZE));
    currentPageIndex = Math.min(currentPageIndex, totalPages - 1);
    const start = currentPageIndex * PAGE_BATCH_SIZE;
    renderItems(items.slice(start, start + PAGE_BATCH_SIZE), false);
    renderPaginationButtons();
  } else {
    infiniteCount = Math.min(PAGE_BATCH_SIZE, items.length);
    renderItems(items.slice(0, infiniteCount), false);
    navEl.innerHTML = `<p>Scroll down for more (${infiniteCount}/${items.length})</p>`;
  }
}

navEl.addEventListener("click", e => {
  if (!runActive || stage !== "pagination") return;
  const btn = e.target.closest("button[data-page]");
  if (!btn) return;
  const nextPage = Number(btn.dataset.page);
  if (nextPage === currentPageIndex) return;
  currentPageIndex = nextPage;
  interactionsCount += 1;
  renderStageCatalog();
});

window.addEventListener("scroll", () => {
  if (!runActive || stage !== "infinite" || infiniteCount >= items.length) return;
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 120) {
    const nextBatch = items.slice(infiniteCount, infiniteCount + PAGE_BATCH_SIZE);
    renderItems(nextBatch, true);
    infiniteCount = Math.min(infiniteCount + PAGE_BATCH_SIZE, items.length);
    interactionsCount += 1;
    navEl.innerHTML = `<p>Scroll down for more (${infiniteCount}/${items.length})</p>`;
  }
});

function startStageTimer() {
  clearInterval(timerId);
  timerEl.textContent = "0.00s";
  startTime = performance.now();
  timerId = setInterval(() => {
    const sec = ((performance.now() - startTime) / 1000).toFixed(2);
    timerEl.textContent = `${sec}s`;
  }, 50);
}

function stopStageTimer() {
  clearInterval(timerId);
  const sec = startTime ? ((performance.now() - startTime) / 1000).toFixed(2) : "0.00";
  timerEl.textContent = `${sec}s`;
  return sec;
}

function beginStage(nextStage) {
  stage = nextStage;
  selectedValidIds.clear();
  currentPageIndex = 0;
  infiniteCount = PAGE_BATCH_SIZE;
  feedbackMsgEl.textContent = "";

  updateTaskText();
  renderStageCatalog();
  runActive = true;
  startStageTimer();
}

function openQuestionnaire() {
  runActive = false;
  clearInterval(timerId);
  catalogBoxEl.classList.add("hidden");
  likertBoxEl.classList.remove("hidden");

  const totalSec = (Number(paginationTime) + Number(infiniteTime)).toFixed(2);
  runSummaryEl.textContent =
    `Pagination: ${paginationTime}s | Infinite Scroll: ${infiniteTime}s | Total: ${totalSec}s | Wrong clicks: ${wrongClicks}`;

  likertFormEl.reset();
  window.scrollTo(0, 0);
}

containerEl.addEventListener("click", e => {
  if (!runActive || selectedValidIds.size >= TARGET_COUNT_TO_FIND) return;
  const card = e.target.closest(".card");
  if (!card) return;

  const id = Number(card.dataset.id);
  const item = items.find(x => x.id === id);
  if (!item || selectedValidIds.has(item.id)) return;

  if (isEligible(item)) {
    selectedValidIds.add(item.id);
    card.classList.add("selected-match");
    if (!card.querySelector(".picked-label")) {
      const p = document.createElement("p");
      p.className = "picked-label";
      p.innerHTML = "<strong>Selected</strong>";
      card.appendChild(p);
    }
    updateTaskText();
    feedbackMsgEl.textContent = `Selected: ${item.title} (${item.price})`;

    if (selectedValidIds.size === TARGET_COUNT_TO_FIND) {
      const elapsed = stopStageTimer();
      completedStages += 1;

      if (stage === "pagination") {
        paginationTime = elapsed;
        beginStage("infinite");
      } else if (stage === "infinite") {
        infiniteTime = elapsed;
        openQuestionnaire();
      }
    }
  } else {
    wrongClicks += 1;
    feedbackMsgEl.textContent = `Not matching: ${item.title} (${item.category}, ${item.price})`;
  }
});

function openSetup() {
  clearInterval(timerId);
  runActive = false;
  paginationTime = "0.00";
  infiniteTime = "0.00";
  completedStages = 0;
  interactionsCount = 0;
  wrongClicks = 0;
  selectedValidIds.clear();

  setupBoxEl.classList.remove("hidden");
  runHeaderEl.classList.add("hidden");
  likertBoxEl.classList.add("hidden");
  catalogBoxEl.classList.add("hidden");
  participantInputEl.value = "";

  showView("test");
  participantInputEl.focus();
}

function startFullTest() {
  const name = participantInputEl.value.trim();
  activeParticipant = name || `P_${results.length + 1}`;
  lblParticipantEl.textContent = activeParticipant;

  paginationTime = "0.00";
  infiniteTime = "0.00";
  completedStages = 0;
  interactionsCount = 0;
  wrongClicks = 0;

  setupBoxEl.classList.add("hidden");
  runHeaderEl.classList.remove("hidden");
  likertBoxEl.classList.add("hidden");
  catalogBoxEl.classList.remove("hidden");

  beginStage("pagination");
}

function renderTable() {
  if (!results.length) {
    resultsTbodyEl.innerHTML = `<tr><td colspan="13">No data</td></tr>`;
    return;
  }

  resultsTbodyEl.innerHTML = results
    .map((r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${escapeHtml(r.participant)}</td>
        <td>${r.pagination_time_sec}</td>
        <td>${r.infinite_time_sec}</td>
        <td>${r.total_time_sec}</td>
        <td>${r.success ? "Yes (6/6)" : `No (${r.completed_items}/6)`}</td>
        <td>${r.q_pag_ease}</td>
        <td>${r.q_pag_control}</td>
        <td>${r.q_inf_comfort}</td>
        <td>${r.q_inf_ease}</td>
        <td>${r.q_cmp_tracking}</td>
        <td>${r.q_cmp_speed}</td>
        <td>${r.q_overall_comfort}</td>
      </tr>
    `)
    .join("");
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function exportCSV() {
  if (!results.length) {
    alert("No data to export.");
    return;
  }

  const headers = [
    "run",
    "participant",
    "pagination_time_sec",
    "infinite_time_sec",
    "total_time_sec",
    "success",
    "completed_items",
    "interactions_count",
    "wrong_clicks",
    "q_pag_ease",
    "q_pag_control",
    "q_inf_comfort",
    "q_inf_ease",
    "q_cmp_tracking",
    "q_cmp_speed",
    "q_overall_comfort",
    "timestamp"
  ];

  const rows = results.map((r, i) => [
    i + 1,
    `"${String(r.participant).replaceAll('"', '""')}"`,
    r.pagination_time_sec,
    r.infinite_time_sec,
    r.total_time_sec,
    r.success ? 1 : 0,
    r.completed_items,
    r.interactions_count,
    r.wrong_clicks,
    r.q_pag_ease,
    r.q_pag_control,
    r.q_inf_comfort,
    r.q_inf_ease,
    r.q_cmp_tracking,
    r.q_cmp_speed,
    r.q_overall_comfort,
    r.timestamp
  ].join(","));

  const csv = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
  const link = document.createElement("a");
  link.href = encodeURI(csv);
  link.download = "results.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

document.getElementById("btn-open-setup").addEventListener("click", openSetup);
document.getElementById("btn-open-table").addEventListener("click", () => showView("table"));
document.getElementById("btn-back-from-test").addEventListener("click", () => {
  clearInterval(timerId);
  runActive = false;
  showView("home");
});
document.getElementById("btn-back-from-table").addEventListener("click", () => showView("home"));
document.getElementById("btn-start-run").addEventListener("click", startFullTest);

likertFormEl.addEventListener("submit", e => {
  e.preventDefault();

  const pagNum = Number(paginationTime) || 0;
  const infNum = Number(infiniteTime) || 0;
  const totalSec = (pagNum + infNum).toFixed(2);
  const completedItems = completedStages * TARGET_COUNT_TO_FIND;

  const entry = {
    participant: activeParticipant || "P_Unknown",
    pagination_time_sec: paginationTime,
    infinite_time_sec: infiniteTime,
    total_time_sec: totalSec,
    success: completedStages === 2,
    completed_items: completedItems,
    interactions_count: interactionsCount,
    wrong_clicks: wrongClicks,
    q_pag_ease: Number(document.getElementById("q-pag-ease").value),
    q_pag_control: Number(document.getElementById("q-pag-control").value),
    q_inf_comfort: Number(document.getElementById("q-inf-comfort").value),
    q_inf_ease: Number(document.getElementById("q-inf-ease").value),
    q_cmp_tracking: Number(document.getElementById("q-cmp-tracking").value),
    q_cmp_speed: Number(document.getElementById("q-cmp-speed").value),
    q_overall_comfort: Number(document.getElementById("q-overall-comfort").value),
    timestamp: new Date().toISOString()
  };

  results.push(entry);
  saveResults();
  showView("home");
});

document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
document.getElementById("btn-clear-data").addEventListener("click", () => {
  if (!results.length) return;
  if (confirm("Delete all rows?")) {
    results = [];
    saveResults();
    renderTable();
  }
});

loadCatalog();