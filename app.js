let items = [];
let currentMode = "pagination";
let infiniteCount = 12;
let lastElapsedTime = "0.00";
let results = JSON.parse(localStorage.getItem("hci_results") || "[]");

let startTime = 0;
let timerId = null;
const timerEl = document.getElementById("timer");

const TARGET_COUNT_TO_FIND = 3;
let selectedValidIds = new Set();
let interactionsCount = 0;
let wrongClicks = 0;

const modeConfigs = {
  pagination: {
    category: "furniture",
    minPrice: 0,
    maxPrice: 500,
    eligibleCount: 0
  },
  infinite: {
    category: "home decoration",
    minPrice: 0,
    maxPrice: 500,
    eligibleCount: 0
  }
};

function computePriceRangeForTarget(allItems, category, desiredEligible = 30) {
  const catPrices = allItems
    .filter(item => item.category === category)
    .map(item => item.priceNum)
    .sort((a, b) => a - b);

  if (catPrices.length === 0) {
    return { minPrice: 0, maxPrice: 9999, eligibleCount: 0 };
  }

  const count = Math.min(desiredEligible, catPrices.length);
  const minPrice = Math.floor(catPrices[0]);
  const maxPrice = Math.ceil(catPrices[count - 1]);

  const actualEligible = allItems.filter(
    item =>
      item.category === category &&
      item.priceNum >= minPrice &&
      item.priceNum <= maxPrice
  ).length;

  return { minPrice, maxPrice, eligibleCount: actualEligible };
}

function updateTaskUI() {
  const cfg = modeConfigs[currentMode];
  const taskEl = document.getElementById("task-instruction");
  const progressEl = document.getElementById("task-progress");

  if (taskEl) {
    taskEl.textContent =
      `Task: Select ${TARGET_COUNT_TO_FIND} products from category "${cfg.category}" ` +
      `priced between $${cfg.minPrice} and $${cfg.maxPrice} ` +
      `(${cfg.eligibleCount} eligible items in catalog).`;
  }

  if (progressEl) {
    progressEl.innerHTML = `Selected: <strong>${selectedValidIds.size} / ${TARGET_COUNT_TO_FIND}</strong>`;
  }
}

async function loadRealCatalog() {
  try {
    const [res1, res2] = await Promise.all([
      fetch("https://dummyjson.com/products?limit=100&skip=0"),
      fetch("https://dummyjson.com/products?limit=100&skip=100")
    ]);

    const [data1, data2] = await Promise.all([res1.json(), res2.json()]);
    const allProducts = [...(data1.products || []), ...(data2.products || [])];

    const excludedCategories = new Set(["beauty", "fragrances"]);
    const filteredProducts = allProducts.filter(p => !excludedCategories.has(p.category));
    const sourceList = filteredProducts.length > 0 ? filteredProducts : allProducts;

    const totalCatalogSize = 250;
    items = Array.from({ length: totalCatalogSize }, (_, index) => {
      const p = sourceList[index % sourceList.length];
      const numericPrice = Number(p.price);

      return {
        id: index + 1,
        title: p.title,
        category: p.category.replace("-", " "),
        priceNum: numericPrice,
        price: `$${numericPrice.toFixed(2)}`,
        image: p.thumbnail || (p.images && p.images[0])
      };
    });

    modeConfigs.pagination = computePriceRangeForTarget(items, "furniture", 30);
    modeConfigs.infinite = computePriceRangeForTarget(items, "home decoration", 30);

    setMode(currentMode);
  } catch (err) {
    console.error("Failed to load real catalog:", err);
  }
}

loadRealCatalog();


const container = document.getElementById("container");
const nav = document.getElementById("nav");

function isProductEligible(item) {
  const cfg = modeConfigs[currentMode];
  return (
    item.category === cfg.category &&
    item.priceNum >= cfg.minPrice &&
    item.priceNum <= cfg.maxPrice
  );
}


function renderItems(list, append = false) {
  const html = list.map(item => {
    const isPicked = selectedValidIds.has(item.id);
    return `
      <div class="card ${isPicked ? "selected-match" : ""}" data-id="${item.id}" style="cursor: pointer;">
        <img src="${item.image}" alt="${item.title}" class="card-img" loading="lazy" />
        <h3>${item.title}</h3>
        <p>${item.category} — <strong>${item.price}</strong></p>
        ${isPicked ? `<p><strong>✓ Selected</strong></p>` : ""}
      </div>
    `;
  }).join("");

  if (append) {
    container.insertAdjacentHTML("beforeend", html);
  } else {
    container.innerHTML = html;
  }
}

container.addEventListener("click", (event) => {
  const card = event.target.closest(".card");
  if (!card) return;

  const clickedId = Number(card.dataset.id);
  const item = items.find(i => i.id === clickedId);
  if (!item) return;

  if (selectedValidIds.has(item.id)) return;

  if (isProductEligible(item)) {
    if (selectedValidIds.size < TARGET_COUNT_TO_FIND) {
      selectedValidIds.add(item.id);
      updateTaskUI();

      // Re-randează cardul curent pentru a arăta marcajul ✓ Selected
      const pickedBadge = document.createElement("p");
      pickedBadge.innerHTML = "<strong>✓ Selected</strong>";
      card.classList.add("selected-match");
      card.appendChild(pickedBadge);

      if (selectedValidIds.size === TARGET_COUNT_TO_FIND) {
        stopTimer();
      }
    }
  } else {
    wrongClicks += 1;
  }
});

function goToPage(start, end) {
  interactionsCount += 1;
  renderItems(items.slice(start, end));
}

function setMode(mode) {
  currentMode = mode;
  nav.innerHTML = "";
  selectedValidIds.clear();
  interactionsCount = 0;
  wrongClicks = 0;
  updateTaskUI();

  if (mode === "pagination") {
    const pageSize = 12;
    const totalPages = Math.ceil(items.length / pageSize);

    renderItems(items.slice(0, pageSize));

    nav.innerHTML = Array.from({ length: totalPages }, (_, idx) => {
      const start = idx * pageSize;
      const end = start + pageSize;
      return `<button onclick="goToPage(${start}, ${end})">Page ${idx + 1}</button>`;
    }).join("");
  } else {
    infiniteCount = 12;
    renderItems(items.slice(0, infiniteCount));
    nav.innerHTML = "<p><em>Scroll down to load more products...</em></p>";
  }
}

let currentMode = "pagination";
let infiniteCount = 12;
let lastElapsedTime = "0.00";
let results = JSON.parse(localStorage.getItem("hci_results") || "[]");

let startTime = 0;
let timerId = null;
const timerEl = document.getElementById("timer");

function startTimer() {
  clearInterval(timerId);
  startTime = performance.now();
  timerId = setInterval(() => {
    lastElapsedTime = ((performance.now() - startTime) / 1000).toFixed(2);
    timerEl.textContent = `${lastElapsedTime}s`;
  }, 50);
}

function stopTimer() {
  clearInterval(timerId);
  if (startTime) {
    lastElapsedTime = ((performance.now() - startTime) / 1000).toFixed(2);
    timerEl.textContent = `${lastElapsedTime}s`;
  }
}

function saveSession() {
  const participant = document.getElementById("participant-id").value.trim() || "P_Unknown";
  const control = document.getElementById("likert-control").value;
  const comfort = document.getElementById("likert-comfort").value;
  const ease = document.getElementById("likert-ease").value;
  const statusEl = document.getElementById("save-status");

  const entry = {
    participant,
    mode: currentMode,
    time_sec: lastElapsedTime,
    likert_control: control,
    likert_comfort: comfort,
    likert_ease: ease,
    timestamp: new Date().toISOString()
  };

  results.push(entry);
  localStorage.setItem("hci_results", JSON.stringify(results));
  statusEl.textContent = `Saved (${results.length} total)`;
}

function exportCSV() {
  if (results.length === 0) {
    alert("No results saved yet.");
    return;
  }

  const header = [
    "participant",
    "mode",
    "time_sec",
    "likert_control",
    "likert_comfort",
    "likert_ease",
    "timestamp"
  ];

  const rows = results.map(r => [
    r.participant,
    r.mode,
    r.time_sec,
    r.likert_control,
    r.likert_comfort,
    r.likert_ease,
    r.timestamp
  ].join(","));

  const csv = "data:text/csv;charset=utf-8," + [header.join(","), ...rows].join("\n");

  const link = document.createElement("a");
  link.href = encodeURI(csv);
  link.download = "results.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}