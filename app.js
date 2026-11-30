const items = [
  "Item #1", "Item #2", "Item #3", "Item #4", "Item #5",
  "Item #6", "Item #7", "Item #8", "Item #9", "Item #10",
  "Item #11", "Item #12", "Item #13", "Item #14", "Item #15"
];

const container = document.getElementById("container");
const nav = document.getElementById("nav");

function renderItems(list) {
  container.innerHTML = list.map(item => `<div class="card">${item}</div>`).join("");
}

function setMode(mode) {
  nav.innerHTML = "";

  if (mode === "pagination") {
    renderItems(items.slice(0, 5));
    nav.innerHTML = `
      <button onclick="renderItems(items.slice(0, 5))">Page 1</button>
      <button onclick="renderItems(items.slice(5, 10))">Page 2</button>
      <button onclick="renderItems(items.slice(10, 15))">Page 3</button>
    `;
  } else {
    renderItems(items);
    nav.innerHTML = "<p><em>Infinite scroll mode selected</em></p>";
  }
}

setMode("pagination");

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