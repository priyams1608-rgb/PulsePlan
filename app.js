// Simple localStorage keys so everything stays in the browser
const STORAGE_KEY = "pulseplan_v1";

const defaultHistory = [
  { day: "Mon", energy: 78, load: 50 },
  { day: "Tue", energy: 70, load: 62 },
  { day: "Wed", energy: 62, load: 74 },
  { day: "Thu", energy: 58, load: 66 },
  { day: "Fri", energy: 69, load: 48 },
  { day: "Sat", energy: 82, load: 36 },
  { day: "Today", energy: 70, load: 50 }
];

let data = loadData();

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) return saved;
  } catch (err) {
    console.log("Could not read saved data, starting fresh");
  }
  return {
    energy: 70,
    hours: 4,
    dark: false,
    tasks: []
  };
}

let history = JSON.parse(localStorage.getItem("pulseplan_hist")) || defaultHistory;

function saveAll() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  localStorage.setItem("pulseplan_hist", JSON.stringify(history));
}

// Grab elements
const energySlider = document.getElementById("energySlider");
const energyText = document.getElementById("energyText");
const hoursInput = document.getElementById("hoursInput");
const capHint = document.getElementById("capHint");
const statusBox = document.getElementById("statusBox");
const balanceBtn = document.getElementById("balanceBtn");
const taskForm = document.getElementById("taskForm");
const taskList = document.getElementById("taskList");
const darkBtn = document.getElementById("darkBtn");

energySlider.value = data.energy;
energyText.textContent = data.energy + "%";
hoursInput.value = data.hours;
if (data.dark) {
  document.body.classList.add("dark");
  darkBtn.textContent = "Light Mode";
}

// How many hours a student can safely sustain scales with mental energy
function getSafeHoursCap(energy) {
  return Number(Math.max(1.5, (energy / 100) * 7.5).toFixed(1));
}

function getTaskHoursTotal(includeDeferred = false) {
  return data.tasks.reduce((sum, t) => {
    if (!includeDeferred && t.deferred) return sum;
    return sum + (Number(t.hrs) || 0);
  }, 0);
}

function getLoadScore() {
  const weights = { low: 8, medium: 14, high: 22 };
  const activeTasks = data.tasks.filter((t) => !t.deferred);

  let taskScore = 0;
  for (const t of activeTasks) {
    const hrs = Number(t.hrs) || 0;
    taskScore += (weights[t.load] || 14) * hrs;
  }
  taskScore = taskScore * 0.65;

  const safeCap = getSafeHoursCap(data.energy);
  const planned = Math.max(0, Number(data.hours) || 0);
  const ratio = planned / safeCap;

  let scheduleLoad = Math.min(100, ratio * 55);
  if (planned > safeCap) {
    scheduleLoad = Math.min(100, scheduleLoad + (planned - safeCap) * 10);
  }

  const taskHrs = getTaskHoursTotal(false);
  const mismatchPenalty = taskHrs > planned + 0.5 ? (taskHrs - planned) * 6 : 0;

  const combined = taskScore * 0.55 + scheduleLoad * 0.45 + mismatchPenalty;
  return Math.min(100, Math.round(combined));
}

function refreshCheck() {
  data.energy = Number(energySlider.value);
  data.hours = Math.max(0, Number(hoursInput.value) || 0);
  energyText.textContent = data.energy + "%";

  const safeCap = getSafeHoursCap(data.energy);
  const taskHrs = getTaskHoursTotal(false);
  const load = getLoadScore();

  if (capHint) {
    capHint.textContent = `Safe cap at ${data.energy}% energy: ~${safeCap}h · Active tasks: ${taskHrs.toFixed(1)}h`;
  }

  statusBox.className = "status";
  balanceBtn.classList.add("hidden");

  const overHours = data.hours > safeCap;
  const highRisk =
    load >= 75 ||
    (data.hours >= safeCap * 1.35 && data.energy <= 55) ||
    (data.energy <= 35 && data.hours >= 4);

  if (highRisk) {
    statusBox.classList.add("high");
    statusBox.textContent = `Burnout risk: load ${load}/100 · planned ${data.hours}h vs ${safeCap}h safe cap.`;
    balanceBtn.classList.remove("hidden");
  } else if (overHours || load > data.energy + 10) {
    statusBox.classList.add("mid");
    statusBox.textContent = `Getting tight: load ${load}/100 · planned ${data.hours}h (cap ${safeCap}h).`;
    if (taskHrs > safeCap) balanceBtn.classList.remove("hidden");
  } else {
    statusBox.classList.add("ok");
    statusBox.textContent = `Balanced: load ${load}/100 · planned ${data.hours}h within ${safeCap}h cap.`;
  }

  history[history.length - 1] = { day: "Today", energy: data.energy, load };
  saveAll();
  drawChart();
}

function renderTasks() {
  taskList.innerHTML = "";

  if (data.tasks.length === 0) {
    taskList.innerHTML = '<li class="muted small">No tasks yet.</li>';
    return;
  }

  data.tasks.forEach((t, i) => {
    const li = document.createElement("li");
    li.className = t.deferred ? "task done-later" : "task";

    const info = document.createElement("div");
    info.innerHTML = `<div class="task-title">${escapeHtml(t.title)}</div>
      <div class="muted small">${t.hrs}h · ${t.load} load · ${t.priority} priority</div>`;

    const btns = document.createElement("div");
    btns.style.display = "flex";
    btns.style.gap = "6px";

    const deferBtn = document.createElement("button");
    deferBtn.type = "button";
    deferBtn.textContent = t.deferred ? "Undo" : "Later";
    deferBtn.addEventListener("click", () => {
      t.deferred = !t.deferred;
      renderTasks();
      refreshCheck();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.textContent = "x";
    delBtn.addEventListener("click", () => {
      data.tasks.splice(i, 1);
      renderTasks();
      refreshCheck();
    });

    btns.append(deferBtn, delBtn);
    li.append(info, btns);
    taskList.appendChild(li);
  });
}

function escapeHtml(str) {
  return str
    .replaceAll("&", "&")
    .replaceAll("<", "<")
    .replaceAll(">", ">");
}

energySlider.addEventListener("input", () => {
  energyText.textContent = energySlider.value + "%";
  refreshCheck();
});

hoursInput.addEventListener("input", refreshCheck);

document.getElementById("checkBtn").addEventListener("click", refreshCheck);

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = document.getElementById("titleInput").value.trim();
  if (!title) return;

  data.tasks.push({
    title,
    load: document.getElementById("loadSelect").value,
    priority: document.getElementById("prioritySelect").value,
    hrs: Number(document.getElementById("hrsInput").value) || 1,
    deferred: false
  });

  taskForm.reset();
  document.getElementById("hrsInput").value = 1;
  renderTasks();
  refreshCheck();
});

balanceBtn.addEventListener("click", () => {
  const safeCap = getSafeHoursCap(data.energy);

  const priorityOrder = ["low", "medium"];
  for (const prio of priorityOrder) {
    for (const t of data.tasks) {
      if (getTaskHoursTotal(false) <= safeCap) break;
      if (!t.deferred && t.priority === prio) {
        t.deferred = true;
      }
    }
  }

  const remainingHrs = getTaskHoursTotal(false);
  if (data.hours > safeCap) {
    data.hours = remainingHrs > 0 ? Math.min(safeCap, Math.max(remainingHrs, 1)) : safeCap;
    hoursInput.value = data.hours;
  }

  renderTasks();
  refreshCheck();
});

darkBtn.addEventListener("click", () => {
  data.dark = !data.dark;
  document.body.classList.toggle("dark", data.dark);
  darkBtn.textContent = data.dark ? "Light Mode" : "Dark Mode";
  saveAll();
  drawChart();
});

document.getElementById("demoBtn").addEventListener("click", () => {
  energySlider.value = 35;
  hoursInput.value = 8;
  data.tasks = [
    { title: "DAA DP problems", load: "high", priority: "high", hrs: 2, deferred: false },
    { title: "OS lab writeup", load: "high", priority: "medium", hrs: 1.5, deferred: false },
    { title: "Slide formatting", load: "low", priority: "low", hrs: 1, deferred: false },
    { title: "Flashcard review", load: "medium", priority: "low", hrs: 1, deferred: false }
  ];
  renderTasks();
  refreshCheck();
});

// Pomodoro
let secondsLeft = 25 * 60;
let timerId = null;
const clock = document.getElementById("clock");

function showClock() {
  const m = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const s = String(secondsLeft % 60).padStart(2, "0");
  clock.textContent = `${m}:${s}`;
}

document.getElementById("startBtn").addEventListener("click", () => {
  if (timerId) return;
  timerId = setInterval(() => {
    if (secondsLeft > 0) {
      secondsLeft--;
      showClock();
    } else {
      clearInterval(timerId);
      timerId = null;
      statusBox.textContent = "Pomodoro done — take a short break.";
    }
  }, 1000);
});

document.getElementById("pauseBtn").addEventListener("click", () => {
  clearInterval(timerId);
  timerId = null;
});

function setMode(mins, btnId) {
  clearInterval(timerId);
  timerId = null;
  secondsLeft = mins * 60;
  showClock();
  document.getElementById("focusMode").classList.toggle("active", btnId === "focusMode");
  document.getElementById("breakMode").classList.toggle("active", btnId === "breakMode");
}

document.getElementById("resetBtn").addEventListener("click", () => {
  const isBreak = document.getElementById("breakMode").classList.contains("active");
  setMode(isBreak ? 5 : 25, isBreak ? "breakMode" : "focusMode");
});

document.getElementById("focusMode").addEventListener("click", () => setMode(25, "focusMode"));
document.getElementById("breakMode").addEventListener("click", () => setMode(5, "breakMode"));

// 60s reset
let resetId = null;
document.getElementById("resetStartBtn").addEventListener("click", () => {
  clearInterval(resetId);
  let left = 60;
  const msg = document.getElementById("resetMsg");
  const bar = document.getElementById("resetBar");
  const label = document.getElementById("resetLeft");

  bar.style.width = "0%";
  label.textContent = "60s";

  resetId = setInterval(() => {
    left--;
    const done = 60 - left;
    bar.style.width = (done / 60) * 100 + "%";
    label.textContent = left + "s";

    const step = done % 12;
    if (step < 4) msg.textContent = "Breathe in (4s)...";
    else if (step < 8) msg.textContent = "Hold (4s)...";
    else msg.textContent = "Breathe out (4s)...";

    if (left <= 0) {
      clearInterval(resetId);
      msg.textContent = "Done. Back to it.";
    }
  }, 1000);
});

// Simple line chart
function drawChart() {
  const canvas = document.getElementById("chart");
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const pad = 24;

  ctx.clearRect(0, 0, w, h);

  const step = (w - pad * 2) / (history.length - 1);

  function drawSeries(key, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    history.forEach((pt, idx) => {
      const x = pad + idx * step;
      const y = h - pad - (pt[key] / 100) * (h - pad * 2);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  drawSeries("energy", "#16a34a");
  drawSeries("load", "#4f46e5");

  ctx.fillStyle = data.dark ? "#9ca3af" : "#6b7280";
  ctx.font = "11px sans-serif";
  ctx.textAlign = "center";
  history.forEach((pt, idx) => {
    ctx.fillText(pt.day, pad + idx * step, h - 6);
  });
}

renderTasks();
refreshCheck();