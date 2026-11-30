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



let startTime = 0;
let timerId = null;
const timerEl = document.getElementById("timer");

function startTimer() {
  clearInterval(timerId);
  startTime = performance.now();
  timerId = setInterval(() => {
    timerEl.textContent = `${((performance.now() - startTime) / 1000).toFixed(2)}s`;
  }, 50);
}

function stopTimer() {
  clearInterval(timerId);
}

setMode("pagination");