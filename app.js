const catalog = [
  { noun: "Headphones", category: "Audio & Video", adjectives: ["Wireless", "Studio", "Compact", "Pro"] },
  { noun: "Keyboard", category: "Office Gear", adjectives: ["Wireless", "Ergonomic", "Compact", "Pro"] },
  { noun: "Monitor", category: "Electronics", adjectives: ["Ultra", "Studio", "Pro", "Smart"] },
  { noun: "Speaker", category: "Audio & Video", adjectives: ["Wireless", "Compact", "Smart", "Studio"] },
  { noun: "Mouse", category: "Office Gear", adjectives: ["Wireless", "Ergonomic", "Compact", "Pro"] },
  { noun: "Webcam", category: "Audio & Video", adjectives: ["Pro", "Ultra", "Compact", "Smart"] },
  { noun: "Charger", category: "Accessories", adjectives: ["Wireless", "Compact", "Ultra", "Smart"] },
  { noun: "Lamp", category: "Smart Home", adjectives: ["Smart", "Ergonomic", "Compact", "Studio"] },
  { noun: "Backpack", category: "Accessories", adjectives: ["Compact", "Pro", "Ultra", "Everyday"] },
  { noun: "Stand", category: "Office Gear", adjectives: ["Ergonomic", "Compact", "Pro", "Studio"] }
];

const items = Array.from({ length: 100 }, (_, i) => {
  const id = i + 1;
  const entry = catalog[i % catalog.length];
  const adj = entry.adjectives[Math.floor(i / catalog.length) % entry.adjectives.length];
  const price = (19.99 + ((id * 7) % 180)).toFixed(2);

  return {
    id,
    title: `Product #${id} - ${adj} ${entry.noun}`,
    category: entry.category,
    price: `$${price}`,
    image: `https://picsum.photos/seed/hci_product_${id}/400/250`
  };
});

const container = document.getElementById("container");
const nav = document.getElementById("nav");

function renderItems(list, append = false) {
  const html = list.map(item => `
    <div class="card">
      <img src="${item.image}" alt="${item.title}" class="card-img" loading="lazy" />
      <h3>${item.title}</h3>
      <p>${item.category} — <strong>${item.price}</strong></p>
    </div>
  `).join("");

  if (append) {
    container.insertAdjacentHTML("beforeend", html);
  } else {
    container.innerHTML = html;
  }
}

function setMode(mode) {
  currentMode = mode;
  nav.innerHTML = "";

  if (mode === "pagination") {
    renderItems(items.slice(0, 12));
    nav.innerHTML = `
      <button onclick="renderItems(items.slice(0, 12))">Page 1</button>
      <button onclick="renderItems(items.slice(12, 24))">Page 2</button>
      <button onclick="renderItems(items.slice(24, 36))">Page 3</button>
      <button onclick="renderItems(items.slice(36, 48))">Page 4</button>
      <button onclick="renderItems(items.slice(48, 60))">Page 5</button>
    `;
  } else {
    infiniteCount = 12;
    renderItems(items.slice(0, infiniteCount));
    nav.innerHTML = "<p><em>Scroll down to load more products...</em></p>";
  }
}

window.addEventListener("scroll", () => {
  if (currentMode !== "infinite" || infiniteCount >= items.length) return;

  if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 120) {
    const nextBatch = items.slice(infiniteCount, infiniteCount + 12);
    renderItems(nextBatch, true);
    infiniteCount += 12;
  }
});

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

setMode("pagination");