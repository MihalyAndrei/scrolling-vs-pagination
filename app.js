const PAGE_BATCH_SIZE = 24;
const TARGET_COUNT_TO_FIND = 5; 
const ELIGIBLE_COUNT = 12; 
const SET_SIZE = 200; 
const SHARE_FILLER = true;  
const MIN_CATEGORY_SIZE = 20; 
const CATALOG_SEED = 20240601;
const STORAGE_KEY = "hci_two_stage_runs_v2";
const CATALOG_KEY = "hci_catalog_v2";

const METHOD_NAMES = { pagination: "Pagination", infinite: "Infinite Scroll" };

const PREFERRED_TASK_CATEGORIES = ["kitchen accessories", "groceries"];
const CATEGORY_LABELS_RO = {
  "kitchen accessories": "accesorii de bucatarie",
  "groceries": "produse alimentare",
  "sports accessories": "accesorii sportive",
  "mobile accessories": "accesorii pentru telefon",
  "smartphones": "telefoane",
  "home decoration": "decoruri de casa"
};

const DJ_URLS = [
  "https://dummyjson.com/products?limit=100&skip=0",
  "https://dummyjson.com/products?limit=100&skip=100",
  "https://dummyjson.com/products?limit=100&skip=200"
];
const PL_URLS = [0, 100, 200, 300].map(
  o => `https://api.escuelajs.co/api/v1/products?offset=${o}&limit=100`
);
const FS_URL = "https://fakestoreapi.com/products";


const EXTRA_PRODUCTS = [
];

const COLUMNS = [
  { key: "participant",         label: "Participant" },
  { key: "order",               label: "Order" },
  { key: "pagination_time_sec", label: "Pag Time (s)" },
  { key: "infinite_time_sec",   label: "Inf Time (s)" },
  { key: "total_time_sec",      label: "Total Time (s)" },
  { key: "pag_found",           label: "Pag Found" },
  { key: "inf_found",           label: "Inf Found" },
  { key: "pag_interactions",    label: "Pag Interactions" },
  { key: "inf_interactions",    label: "Inf Interactions" },
  { key: "pag_wrong",           label: "Pag Wrong" },
  { key: "inf_wrong",           label: "Inf Wrong" },
  { key: "pagination_ease",     label: "Pag Ease" },
  { key: "pagination_orient",   label: "Pag Orient" },
  { key: "pagination_effort",   label: "Pag Effort" },
  { key: "infinite_ease",       label: "Inf Ease" },
  { key: "infinite_orient",     label: "Inf Orient" },
  { key: "infinite_effort",     label: "Inf Effort" },
  { key: "preference",          label: "Preference" },
  { key: "timestamp",           label: "Timestamp" }
];

const LIKERT_ITEMS = [
  { key: "ease",   text: "It was easy to find the requested products." },
  { key: "orient", text: "I always knew where I was in the list." },
  { key: "effort", text: "Browsing did not feel tiring." }
];

const METHOD_NAMES_SHORT = METHOD_NAMES;

let SETS = null; 
let items = [];
let stage = "pagination"; 
let stepIndex = 0;
let runOrder = ["pagination", "infinite"];
let currentPageIndex = 0;
let infiniteCount = PAGE_BATCH_SIZE;

let runActive = false;
let startTime = 0;
let timerId = null;

let paginationTime = "0.00";
let infiniteTime = "0.00";

let activeParticipant = "";
let selectedValidIds = new Set();
let stats = newStats();

let results = loadResults();

function newStats() {
  return {
    pagination: { interactions: 0, wrong: 0, found: 0 },
    infinite:   { interactions: 0, wrong: 0, found: 0 }
  };
}

const views = {
  home: document.getElementById("view-home"),
  test: document.getElementById("view-test"),
  table: document.getElementById("view-table")
};

const statusEl = document.getElementById("catalog-status");
const startBtnEl = document.getElementById("btn-open-setup");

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
const likertQuestionsEl = document.getElementById("likert-questions");
const runSummaryEl = document.getElementById("run-summary");
const resultsHeadEl = document.getElementById("results-head");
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
  Object.entries(views).forEach(([k, el]) => el.classList.toggle("active", k === name));
  if (name === "table") renderTable();
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(list, rnd) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeCategory(raw) {
  return String(raw || "").replaceAll("-", " ").trim().toLowerCase();
}

function extractImageUrl(rawImages, thumbnail) {
  if (typeof thumbnail === "string" && (thumbnail.startsWith("http://") || thumbnail.startsWith("https://"))) {
    return thumbnail;
  }
  let arr = rawImages;
  if (typeof arr === "string") {
    try { arr = JSON.parse(arr); } catch { arr = [arr]; }
  }
  if (!Array.isArray(arr)) return "";
  const valid = arr.find(u => typeof u === "string" && (u.startsWith("http://") || u.startsWith("https://")));
  return valid || "";
}

function matchesConfig(item, config) {
  return item.category === config.category &&
         item.priceNum >= config.minPrice &&
         item.priceNum <= config.maxPrice;
}

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchPool() {
  const [dj, pl, fs] = await Promise.all([
    Promise.all(DJ_URLS.map(fetchJsonSafe)),
    Promise.all(PL_URLS.map(fetchJsonSafe)),
    fetchJsonSafe(FS_URL)
  ]);

  const combined = [];

  // DummyJSON
  dj.flatMap(d => d?.products || []).forEach(p => {
    if (!p || !p.title) return;
    combined.push({
      key: `dj_${p.id}`,
      title: String(p.title).trim(),
      category: normalizeCategory(p.category || "general"),
      priceNum: Number(p.price) || 0,
      image: extractImageUrl(p.images, p.thumbnail)
    });
  });

  // FakeStore API
  (Array.isArray(fs) ? fs : []).forEach(p => {
    if (!p || !p.title) return;
    combined.push({
      key: `fs_${p.id}`,
      title: String(p.title).trim(),
      category: normalizeCategory(p.category || "general"),
      priceNum: Number(p.price) || 0,
      image: typeof p.image === "string" ? p.image : ""
    });
  });

  // Platzi
  pl.flatMap(d => (Array.isArray(d) ? d : [])).forEach(p => {
    if (!p || !p.title) return;
    const catName = typeof p.category === "object" ? p.category?.name : p.category;
    combined.push({
      key: `pl_${p.id}`,
      title: String(p.title).trim(),
      category: normalizeCategory(catName || "general"),
      priceNum: Number(p.price) || 0,
      image: extractImageUrl(p.images, "")
    });
  });

  EXTRA_PRODUCTS.forEach((p, i) => {
    if (!p || !p.title || !p.image) return;
    combined.push({
      key: `ex_${i}`,
      title: String(p.title).trim(),
      category: normalizeCategory(p.category || "general"),
      priceNum: Number(p.price) || 0,
      image: String(p.image)
    });
  });

  const seenKeys = new Set();
  const seenTitleCat = new Set();
  const pool = [];
  for (const e of combined) {
    const tc = `${e.title.toLowerCase()}|${e.category}`;
    if (!e.image || e.priceNum <= 0 || seenKeys.has(e.key) || seenTitleCat.has(tc)) continue;
    seenKeys.add(e.key);
    seenTitleCat.add(tc);
    pool.push({ ...e, price: `$${e.priceNum.toFixed(2)}` });
  }

  pool.sort((a, b) => (a.key < b.key ? -1 : 1)); 
  return pool;
}

function preloadImage(url, timeoutMs = 15000) {
  return new Promise(resolve => {
    const img = new Image();
    let finished = false;
    const finish = ok => { if (!finished) { finished = true; resolve(ok); } };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    setTimeout(() => finish(false), timeoutMs);
    img.src = url;
  });
}

async function preloadAll(list, onProgress) {
  const ok = new Array(list.length).fill(false);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < list.length) {
      const i = next++;
      ok[i] = await preloadImage(list[i].image);
      done += 1;
      onProgress(done, list.length);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  return list.filter((_, i) => ok[i]);
}

function chooseTaskCategories(byCat) {
  const big = Object.keys(byCat).filter(c => byCat[c].length >= MIN_CATEGORY_SIZE);
  const chosen = PREFERRED_TASK_CATEGORIES.filter(c => big.includes(c));
  const rest = big
    .filter(c => !chosen.includes(c))
    .sort((a, b) => byCat[b].length - byCat[a].length);
  return [...chosen, ...rest].slice(0, 2);
}

function makeTask(category, catItems) {
  const prices = catItems.map(x => x.priceNum).sort((a, b) => a - b);
  let k = Math.min(ELIGIBLE_COUNT, prices.length) - 1;
  while (k < prices.length - 1 && prices[k] === prices[k + 1]) k += 1;
  const ro = CATEGORY_LABELS_RO[category];
  return {
    category,
    displayLabel: ro ? `${category} (${ro})` : category,
    minPrice: 0,
    maxPrice: prices[k]
  };
}

function buildSets(pool) {
  const rnd = mulberry32(CATALOG_SEED);

  const byCat = {};
  pool.forEach(p => { (byCat[p.category] = byCat[p.category] || []).push(p); });

  const cats = chooseTaskCategories(byCat);
  if (cats.length < 2) return null;

  const tasks = cats.map(c => makeTask(c, byCat[c]));
  const catItems = cats.map(c => byCat[c]);

  const filler = seededShuffle(pool.filter(p => !cats.includes(p.category)), rnd);
  const fillerLen = SHARE_FILLER ? filler.length : Math.floor(filler.length / 2);
  const nCommon = Math.min(SET_SIZE, Math.min(catItems[0].length, catItems[1].length) + fillerLen);

  return [0, 1].map(s => {
    const fillerPart = SHARE_FILLER
      ? seededShuffle(filler, rnd)                           // aceleași produse, altă ordine
      : filler.slice(s * fillerLen, (s + 1) * fillerLen);    // jumătăți separate
    const need = Math.max(0, nCommon - catItems[s].length);
    const raw = [...catItems[s], ...fillerPart.slice(0, need)];

    const eligible = raw.filter(x => matchesConfig(x, tasks[s]));
    const others = seededShuffle(raw.filter(x => !matchesConfig(x, tasks[s])), rnd);

    const n = raw.length;
    const placed = new Array(n).fill(null);
    eligible.forEach((it, j) => {
      const frac = eligible.length > 1 ? 0.06 + 0.88 * (j / (eligible.length - 1)) : 0.5;
      let pos = Math.min(n - 1, Math.floor(frac * n));
      while (pos < n - 1 && placed[pos]) pos += 1;
      placed[pos] = it;
    });
    let o = 0;
    for (let i = 0; i < n; i++) if (!placed[i]) placed[i] = others[o++];

    return {
      task: tasks[s],
      eligible: eligible.length,
      items: placed.map((p, i) => ({
        id: s * 1000 + i + 1,
        title: p.title,
        category: p.category,
        priceNum: p.priceNum,
        price: p.price,
        image: p.image
      }))
    };
  });
}

function loadSavedCatalog() {
  try {
    const d = JSON.parse(localStorage.getItem(CATALOG_KEY) || "null");
    if (Array.isArray(d) && d.length === 2 &&
        d.every(s => s && s.task && Array.isArray(s.items) && s.items.length)) {
      return d;
    }
  } catch { /* ignorăm */ }
  return null;
}

function setStatus(text) {
  statusEl.textContent = text;
}

function catalogReady() {
  const a = SETS[0], b = SETS[1];
  setStatus(
    `Catalog ready: ${a.items.length} + ${b.items.length} products. ` +
    `Task 1: ${a.task.category} up to $${a.task.maxPrice.toFixed(2)} (${a.eligible} matching). ` +
    `Task 2: ${b.task.category} up to $${b.task.maxPrice.toFixed(2)} (${b.eligible} matching).`
  );
  startBtnEl.disabled = false;
}

async function initCatalog() {
  startBtnEl.disabled = true;
  setStatus("Loading catalog...");

  const saved = loadSavedCatalog();
  if (saved) {
    SETS = saved;
    await preloadAll(SETS.flatMap(s => s.items), (d, t) => setStatus(`Loading images ${d}/${t}...`));
    catalogReady();
    return;
  }

  const pool = await fetchPool();
  if (pool.length < 60) {
    setStatus("Could not load enough products. Check the internet connection and refresh the page.");
    return;
  }

  const valid = await preloadAll(pool, (d, t) => setStatus(`Loading images ${d}/${t}...`));
  const sets = buildSets(valid);
  if (!sets) {
    setStatus("Not enough products per category after loading images. Refresh the page to try again.");
    return;
  }

  SETS = sets;
  localStorage.setItem(CATALOG_KEY, JSON.stringify(SETS));
  catalogReady();
}

function updateTaskText() {
  const set = SETS[stepIndex];
  lblStageEl.textContent = `${stepIndex + 1}/2 - ${METHOD_NAMES[stage]}`;
  taskInstructionEl.textContent =
    `Task: Select ${TARGET_COUNT_TO_FIND} products in "${set.task.displayLabel}" ` +
    `between $${set.task.minPrice} and $${set.task.maxPrice.toFixed(2)} ` +
    `(${set.eligible} matching in catalog, find any ${TARGET_COUNT_TO_FIND}).`;
  taskProgressEl.textContent = `Selected: ${selectedValidIds.size} / ${TARGET_COUNT_TO_FIND}`;
}

function isEligible(item) {
  return matchesConfig(item, SETS[stepIndex].task);
}

function renderItems(list, append = false) {
  const html = list.map(item => {
    const picked = selectedValidIds.has(item.id);
    return `
      <div class="card ${picked ? "selected-match" : ""}" data-id="${item.id}">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="card-img" />
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.category)}</p>
        <p class="price">${item.price}</p>
        ${picked ? `<p class="picked-label"><strong>Selected</strong></p>` : ""}
      </div>`;
  }).join("");

  if (append) containerEl.insertAdjacentHTML("beforeend", html);
  else containerEl.innerHTML = html;
}

function renderPaginationButtons() {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_BATCH_SIZE));
  navEl.innerHTML = Array.from({ length: totalPages }, (_, idx) => {
    const cls = idx === currentPageIndex ? "active" : "";
    return `<button type="button" class="${cls}" data-page="${idx}">Page ${idx + 1}</button>`;
  }).join("");
}

function updateInfiniteNav() {
  navEl.innerHTML = infiniteCount >= items.length
    ? `<p>End of list (${items.length}/${items.length})</p>`
    : `<p>Scroll down for more (${infiniteCount}/${items.length})</p>`;
}

function fillViewport() {
  while (stage === "infinite" && infiniteCount < items.length &&
         document.body.offsetHeight <= window.innerHeight + 120) {
    renderItems(items.slice(infiniteCount, infiniteCount + PAGE_BATCH_SIZE), true);
    infiniteCount = Math.min(infiniteCount + PAGE_BATCH_SIZE, items.length);
  }
  updateInfiniteNav();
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
    fillViewport();
  }
}

navEl.addEventListener("click", e => {
  if (!runActive || stage !== "pagination") return;
  const btn = e.target.closest("button[data-page]");
  if (!btn) return;
  const nextPage = Number(btn.dataset.page);
  if (nextPage === currentPageIndex) return;
  currentPageIndex = nextPage;
  stats.pagination.interactions += 1;
  renderStageCatalog();
});

window.addEventListener("scroll", () => {
  if (!runActive || stage !== "infinite" || infiniteCount >= items.length) return;
  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 120) {
    renderItems(items.slice(infiniteCount, infiniteCount + PAGE_BATCH_SIZE), true);
    infiniteCount = Math.min(infiniteCount + PAGE_BATCH_SIZE, items.length);
    stats.infinite.interactions += 1;
    updateInfiniteNav();
  }
});

function startStageTimer() {
  clearInterval(timerId);
  timerEl.textContent = "0.00s";
  startTime = performance.now();
  timerId = setInterval(() => {
    timerEl.textContent = `${((performance.now() - startTime) / 1000).toFixed(2)}s`;
  }, 50);
}

function stopStageTimer() {
  clearInterval(timerId);
  const sec = startTime ? ((performance.now() - startTime) / 1000).toFixed(2) : "0.00";
  timerEl.textContent = `${sec}s`;
  return sec;
}

function beginStage(method) {
  stage = method;
  items = SETS[stepIndex].items;
  selectedValidIds.clear();
  currentPageIndex = 0;
  infiniteCount = PAGE_BATCH_SIZE;
  feedbackMsgEl.textContent = "";

  updateTaskText();
  renderStageCatalog();
  runActive = true;
  startStageTimer();
}

function finishStage() {
  const elapsed = stopStageTimer();
  if (stage === "pagination") paginationTime = elapsed;
  else infiniteTime = elapsed;
  stats[stage].found = selectedValidIds.size;

  stepIndex += 1;
  if (stepIndex < runOrder.length) beginStage(runOrder[stepIndex]);
  else openQuestionnaire();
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
    if (selectedValidIds.size === TARGET_COUNT_TO_FIND) finishStage();
  } else {
    stats[stage].wrong += 1;
    feedbackMsgEl.textContent = `Not matching: ${item.title} (${item.category}, ${item.price})`;
  }
});

document.getElementById("btn-giveup").addEventListener("click", () => {
  if (runActive) finishStage();
});

function buildLikert() {
  const block = method => `
    <h4>${METHOD_NAMES[method]}</h4>` +
    LIKERT_ITEMS.map(q => `
      <p><label>${q.text}<br />
        <select required data-method="${method}" data-key="${q.key}">
          <option value="">-</option>
          ${[1, 2, 3, 4, 5].map(n => `<option value="${n}">${n}</option>`).join("")}
        </select>
      </label></p>`).join("");

  likertQuestionsEl.innerHTML =
    runOrder.map(block).join("") +
    `<h4>Preference</h4>
     <p><label>Which method did you prefer?<br />
       <select required id="q-pref">
         <option value="">-</option>
         <option value="pagination">Pagination</option>
         <option value="infinite">Infinite scroll</option>
         <option value="none">No difference</option>
       </select>
     </label></p>`;
}

function openQuestionnaire() {
  runActive = false;
  clearInterval(timerId);
  catalogBoxEl.classList.add("hidden");
  runHeaderEl.classList.add("hidden");
  likertBoxEl.classList.remove("hidden");

  const totalSec = (Number(paginationTime) + Number(infiniteTime)).toFixed(2);
  runSummaryEl.textContent =
    `Pagination: ${paginationTime}s | Infinite Scroll: ${infiniteTime}s | Total: ${totalSec}s`;

  buildLikert();
  window.scrollTo(0, 0);
}

likertFormEl.addEventListener("submit", e => {
  e.preventDefault();

  const lk = {};
  likertQuestionsEl.querySelectorAll("select[data-method]").forEach(s => {
    lk[`${s.dataset.method}_${s.dataset.key}`] = Number(s.value);
  });

  const entry = {
    participant: activeParticipant || "P_Unknown",
    order: runOrder[0] === "pagination" ? "PS" : "SP",
    pagination_time_sec: paginationTime,
    infinite_time_sec: infiniteTime,
    total_time_sec: (Number(paginationTime) + Number(infiniteTime)).toFixed(2),
    pag_found: stats.pagination.found,
    inf_found: stats.infinite.found,
    pag_interactions: stats.pagination.interactions,
    inf_interactions: stats.infinite.interactions,
    pag_wrong: stats.pagination.wrong,
    inf_wrong: stats.infinite.wrong,
    ...lk,
    preference: document.getElementById("q-pref").value,
    timestamp: new Date().toISOString()
  };

  results.push(entry);
  saveResults();
  showView("home");
});

function openSetup() {
  if (!SETS) return;
  clearInterval(timerId);
  runActive = false;
  paginationTime = "0.00";
  infiniteTime = "0.00";
  stats = newStats();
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
  if (!SETS) return;
  const name = participantInputEl.value.trim();
  activeParticipant = name || `P_${results.length + 1}`;
  lblParticipantEl.textContent = activeParticipant;

  runOrder = results.length % 2 === 0 ? ["pagination", "infinite"] : ["infinite", "pagination"];
  stepIndex = 0;
  stats = newStats();
  paginationTime = "0.00";
  infiniteTime = "0.00";

  setupBoxEl.classList.add("hidden");
  runHeaderEl.classList.remove("hidden");
  likertBoxEl.classList.add("hidden");
  catalogBoxEl.classList.remove("hidden");

  beginStage(runOrder[0]);
}

function renderTable() {
  resultsHeadEl.innerHTML = "<th>#</th>" + COLUMNS.map(c => `<th>${c.label}</th>`).join("");

  if (!results.length) {
    resultsTbodyEl.innerHTML = `<tr><td colspan="${COLUMNS.length + 1}">No data</td></tr>`;
    return;
  }

  resultsTbodyEl.innerHTML = results.map((r, i) => `
    <tr>
      <td>${i + 1}</td>
      ${COLUMNS.map(c => `<td>${escapeHtml(r[c.key] ?? "")}</td>`).join("")}
    </tr>`).join("");
}

function csvCell(v) {
  return `"${String(v ?? "").replaceAll('"', '""')}"`;
}

function exportCSV() {
  if (!results.length) {
    alert("No data to export.");
    return;
  }
  const head = ["run", ...COLUMNS.map(c => c.key)].map(csvCell).join(",");
  const rows = results.map((r, i) =>
    [i + 1, ...COLUMNS.map(c => r[c.key])].map(csvCell).join(","));

  const blob = new Blob(["\ufeff" + [head, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "results.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

document.getElementById("btn-open-setup").addEventListener("click", openSetup);
document.getElementById("btn-open-table").addEventListener("click", () => showView("table"));
document.getElementById("btn-rebuild").addEventListener("click", () => {
  if (confirm("Rebuild the catalog? Do this only BEFORE collecting data, otherwise runs will use different products.")) {
    localStorage.removeItem(CATALOG_KEY);
    location.reload();
  }
});
document.getElementById("btn-back-from-test").addEventListener("click", () => {
  clearInterval(timerId);
  runActive = false;
  showView("home");
});
document.getElementById("btn-back-from-table").addEventListener("click", () => showView("home"));
document.getElementById("btn-start-run").addEventListener("click", startFullTest);
document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
document.getElementById("btn-clear-data").addEventListener("click", () => {
  if (!results.length) return;
  if (confirm("Delete all rows?")) {
    results = [];
    saveResults();
    renderTable();
  }
});

initCatalog();