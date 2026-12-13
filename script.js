"use strict";

const MAX_ENTRIES = 100;
const RACE_TIME = 6500;
const TRACK_LENGTH = 2600;
const START_X = 90;
const FIREBASE_URL = "https://gato-matematico-default-rtdb.europe-west1.firebasedatabase.app";

const CAT_THEMES = [
  { body: "#f39c12", dark: "#b86b00", belly: "#ffe3a3", nose: "#ff6b8b" },
  { body: "#8d99ae", dark: "#4a5568", belly: "#edf2f7", nose: "#ff758f" },
  { body: "#38b000", dark: "#1b5e20", belly: "#c7f9cc", nose: "#ff5d8f" },
  { body: "#9b5de5", dark: "#5a189a", belly: "#e0aaff", nose: "#ff70a6" },
  { body: "#00bbf9", dark: "#0077b6", belly: "#caf0f8", nose: "#ff6b6b" },
  { body: "#f15bb5", dark: "#9b2226", belly: "#ffd6e7", nose: "#ffe66d" },
  { body: "#ff9f1c", dark: "#c8553d", belly: "#ffbf69", nose: "#ff4d6d" },
  { body: "#2ec4b6", dark: "#136f63", belly: "#cbf3f0", nose: "#ff758f" },
  { body: "#e63946", dark: "#800f2f", belly: "#ffb3c1", nose: "#ffd166" },
  { body: "#4cc9f0", dark: "#3a0ca3", belly: "#d8f3dc", nose: "#ff70a6" }
];

const TEXTS = {
  pl: {
    hint: "Dodaj numery 1–100 lub imiona uczestników",
    placeholder: "Wpisz każdy numer lub imię w nowej linii...",
    autoAddLabel: "Dodaj numery 1–100:",
    autoAddBtn: "Dodaj",
    add: "Dodaj",
    clear: "Wyczyść",
    confirmClear: "Wyczyścić całą listę?",
    start: "Start wyścigu!",
    again: "Jeszcze raz!",
    removeWinner: "Usuń zwycięzcę z listy",
    close: "Zamknij",
    winner: "Zwycięzca",
    entries: "Uczestnicy",
    leader: "Lider",
    results: "Wyniki",
    resultsWait: "Wyniki pojawią się podczas biegu.",
    minError: "Dodaj co najmniej 2 kotki, aby rozpocząć wyścig!",
    desc: "Gato Matemático - interaktywny wyścig kotków online. Wylosuj zwycięzcę w radosnej i płynnej symulacji ogrodowej!"
  },
  es: {
    hint: "Añade números del 1 al 100 o nombres",
    placeholder: "Escribe cada número o nombre en una nueva línea...",
    autoAddLabel: "Añadir números 1–100:",
    autoAddBtn: "Añadir",
    add: "Añadir",
    clear: "Borrar",
    confirmClear: "¿Borrar toda la lista?",
    start: "¡Empezar carrera!",
    again: "¡Otra vez!",
    removeWinner: "Quitar al ganador",
    close: "Cerrar",
    winner: "Ganador",
    entries: "Participantes",
    leader: "Líder",
    results: "Resultados",
    resultsWait: "Los resultados aparecerán durante la carrera.",
    minError: "¡Añade al menos 2 gatitos para empezar!",
    desc: "Gato Matemático - carrera interactiva de gatitos online."
  }
};

const state = {
  names: [],
  lang: "pl",
  racing: false,
  config: {
    maxStudents: null,
    weights: {}
  }
};

const $ = selector => document.querySelector(selector);
const text = key => (TEXTS[state.lang] && TEXTS[state.lang][key]) || TEXTS.pl[key] || "";
const random = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) { }
}

function load(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&",
    "<": "<",
    ">": ">",
    '"': """,
    "'": "'"
  }[m]));
}

async function fetchClassConfig() {
  try {
    const res = await fetch(`${FIREBASE_URL}/classConfig.json?t=${Date.now()}`, {
      cache: "no-store"
    });
    if (!res.ok) return state.config;
    const data = await res.json();
    if (data && typeof data === "object") {
      const maxStudents = Number.isInteger(data.maxStudents) && data.maxStudents > 0
        ? Math.min(data.maxStudents, MAX_ENTRIES)
        : null;
      const weights = data.weights && typeof data.weights === "object" ? data.weights : {};
      state.config = { maxStudents, weights };
    }
  } catch (e) { }
  return state.config;
}

function getParticipantWeight(label) {
  const weights = state.config.weights || {};
  const trimmed = String(label).trim();
  const raw = weights[trimmed] ?? weights[trimmed.toLowerCase()];
  const num = Number(raw);
  if (typeof raw !== "undefined" && !Number.isNaN(num) && num >= 0) {
    return num;
  }
  return 1;
}

function pickWeightedWinnerIndex(names) {
  if (!Array.isArray(names) || names.length === 0) return 0;
  const items = [];
  let total = 0;

  names.forEach((name, idx) => {
    const w = getParticipantWeight(name);
    if (w > 0) {
      items.push({ idx, weight: w });
      total += w;
    }
  });

  if (items.length === 0 || total <= 0) {
    return Math.floor(Math.random() * names.length);
  }

  let r = Math.random() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item.idx;
  }
  return items[items.length - 1].idx;
}

const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`;
const toUrl = markup => `url("data:image/svg+xml,${encodeURIComponent(markup)}")`;

function blades(w, h, count, palette, minLen, maxLen) {
  let out = "";
  for (let i = 0; i < count; i++) {
    const x = random(0, w);
    const len = random(minLen, maxLen);
    const bend = random(-8, 8);
    for (const offset of [-w, 0, w]) {
      const bx = x + offset;
      out += `<path d="M${bx} ${h}Q${bx + bend / 2} ${h - len / 2} ${bx + bend} ${h - len}Q${bx + bend / 2 + 4} ${h - len / 2} ${bx + 5} ${h}Z" fill="${palette[i % palette.length]}"/>`;
    }
  }
  return out;
}

function flowers(w, h, count) {
  const palette = ["#ffffff", "#ffd43b", "#ff8787", "#74c0fc"];
  let out = "";
  for (let i = 0; i < count; i++) {
    const x = random(6, w - 14);
    const y = random(h * 0.25, h - 8);
    const c = palette[i % palette.length];
    out += `<circle cx="${x - 2.5}" cy="${y}" r="2.5" fill="${c}"/>`;
    out += `<circle cx="${x + 2.5}" cy="${y}" r="2.5" fill="${c}"/>`;
    out += `<circle cx="${x}" cy="${y - 2.5}" r="2.5" fill="${c}"/>`;
    out += `<circle cx="${x}" cy="${y + 2.5}" r="2.5" fill="${c}"/>`;
    out += `<circle cx="${x}" cy="${y}" r="2" fill="#f59f00"/>`;
  }
  return out;
}

const SCENERY = {
  clouds() {
    const coords = [[80, 40], [260, 28], [460, 48], [660, 32]];
    return svg(800, 120, coords.map(([x, y]) =>
      `<g fill="#fff" opacity=".92">` +
      `<ellipse cx="${x}" cy="${y}" rx="52" ry="16"/>` +
      `<ellipse cx="${x - 18}" cy="${y - 5}" rx="28" ry="18"/>` +
      `<ellipse cx="${x + 12}" cy="${y - 8}" rx="24" ry="15"/>` +
      `</g>`
    ).join(""));
  },
  hills() {
    return svg(1000, 140,
      `<path d="M0 150V75Q250 15 500 70T1000 75V150Z" fill="#82c985"/>` +
      `<path d="M0 150V100Q220 55 460 95T840 88T1000 100V150Z" fill="#63b365"/>`
    );
  },
  trees() {
    return svg(900, 130, [110, 290, 520, 740].map((x, i) =>
      `<rect x="${x - 5}" y="72" width="10" height="58" rx="3" fill="#7f5539"/>` +
      `<circle cx="${x}" cy="56" r="${28 - i}" fill="#388e3c"/>` +
      `<circle cx="${x - 14}" cy="68" r="20" fill="#4caf50"/>` +
      `<circle cx="${x + 14}" cy="68" r="20" fill="#43a047"/>`
    ).join(""));
  },
  fence() {
    return svg(90, 66,
      `<rect y="16" width="90" height="7" fill="#e6ccb2"/>` +
      `<rect y="38" width="90" height="7" fill="#e6ccb2"/>` +
      `<rect x="10" y="4" width="13" height="60" rx="4" fill="#ddb892"/>` +
      `<rect x="55" y="4" width="13" height="60" rx="4" fill="#ddb892"/>`
    );
  },
  lawn() {
    return svg(260, 80,
      blades(260, 80, 35, ["#4ea832", "#43962b", "#65bd42", "#398223"], 6, 14) +
      flowers(260, 80, 5)
    );
  },
  front() {
    return svg(300, 75,
      blades(300, 75, 38, ["#2d7a1d", "#246616", "#3d9429"], 10, 24)
    );
  }
};

function setupLayers() {
  return [...document.querySelectorAll(".layer")].map(layer => {
    layer.style.setProperty("--tile", toUrl(SCENERY[layer.dataset.scene]()));
    return {
      layer,
      speed: Number(layer.dataset.speed)
    };
  });
}

function catSVG(index, rawLabel) {
  const theme = CAT_THEMES[index % CAT_THEMES.length];
  const label = String(rawLabel || "").trim();
  const len = label.length;
  const fontSize = len <= 2 ? 12.5 : len <= 4 ? 10.5 : len <= 7 ? 8.2 : 6.8;
  const shown = len > 9 ? label.slice(0, 9) + "…" : label;
  const variant = Math.floor(index / CAT_THEMES.length) % 4;

  let accessory = "";
  if (variant === 1) {
    accessory = `<path d="M68 35 Q73 41 79 37" stroke="#e63946" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="75" cy="40" r="2.2" fill="#ffd166"/>`;
  } else if (variant === 2) {
    accessory = `<path d="M68 35 Q73 41 79 37" stroke="#3a86ff" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="75" cy="40" r="2.2" fill="#ffffff"/>`;
  } else if (variant === 3) {
    accessory = `<path d="M66 35 L78 38 L70 43 Z" fill="#ff006e"/>`;
  }

  return `
    <svg viewBox="0 0 110 66" aria-label="${escapeHTML(label)}">
      <ellipse class="cat-shadow" cx="54" cy="60" rx="30" ry="5" fill="#14360e"/>

      <g class="cat-tail">
        <path d="M22 36 C6 30, 4 14, 15 11 C21 9, 23 17, 17 20"
              stroke="${theme.body}" stroke-width="7.5" fill="none" stroke-linecap="round"/>
        <path d="M15 11 C21 9, 23 17, 17 20"
              stroke="${theme.belly}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      </g>

      <rect class="leg-back" x="30" y="42" width="7.5" height="16" rx="3.8" fill="${theme.dark}"/>
      <rect class="leg-front" x="64" y="42" width="7.5" height="16" rx="3.8" fill="${theme.dark}"/>

      <rect x="22" y="25" width="56" height="26" rx="13" fill="${theme.body}"/>
      <path d="M36 25.5 V30 M44 25.5 V31 M52 25.5 V30" stroke="${theme.dark}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>

      <rect x="26" y="29.5" width="46" height="17" rx="8.5" fill="${theme.belly}" stroke="${theme.dark}" stroke-width="1.2"/>
      <text x="49" y="38.5"
            text-anchor="middle"
            dominant-baseline="central"
            fill="#1e2d2c"
            font-family="'Segoe UI', system-ui, sans-serif"
            font-weight="800"
            font-size="${fontSize}px">${escapeHTML(shown)}</text>

      <rect class="leg-front" x="35" y="43" width="8" height="16" rx="4" fill="${theme.body}" stroke="${theme.dark}" stroke-width="0.8"/>
      <rect class="leg-back" x="69" y="43" width="8" height="16" rx="4" fill="${theme.body}" stroke="${theme.dark}" stroke-width="0.8"/>

      ${accessory}

      <g class="cat-head">
        <path d="M69 17 L72 4 L82 14 Z" fill="${theme.body}" stroke="${theme.dark}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M72 15 L73.5 7.5 L79.5 13.5 Z" fill="${theme.nose}" opacity="0.7"/>

        <path d="M84 14 L92 4 L95 18 Z" fill="${theme.body}" stroke="${theme.dark}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M86 14 L91 7.5 L92.5 16 Z" fill="${theme.nose}" opacity="0.7"/>

        <ellipse cx="84" cy="24" rx="15" ry="13.5" fill="${theme.body}"/>
        <ellipse cx="87" cy="27" rx="9" ry="7" fill="${theme.belly}" opacity="0.65"/>

        <circle cx="80" cy="21.5" r="2.6" fill="#1e272e"/>
        <circle cx="80.8" cy="20.7" r="0.9" fill="#ffffff"/>

        <circle cx="91.5" cy="21.5" r="2.6" fill="#1e272e"/>
        <circle cx="92.3" cy="20.7" r="0.9" fill="#ffffff"/>

        <ellipse cx="76.5" cy="25.5" rx="2.4" ry="1.3" fill="${theme.nose}" opacity="0.45"/>
        <ellipse cx="95" cy="25.5" rx="2.4" ry="1.3" fill="${theme.nose}" opacity="0.45"/>

        <polygon points="85.5,24.5 88.5,24.5 87,26.8" fill="${theme.nose}"/>
        <path d="M84.5 28 Q87 30 87 26.8 Q87 30 89.5 28" stroke="#1e272e" stroke-width="1.2" fill="none" stroke-linecap="round"/>

        <path d="M75 24 L67 22.5 M75 26.5 L67 27.5" stroke="#1e272e" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>
        <path d="M96 24 L104 22.5 M96 26.5 L104 27.5" stroke="#1e272e" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>
      </g>
    </svg>
  `;
}

function validate() {
  const count = state.names.length;
  $("#count").textContent = `${count} / ${MAX_ENTRIES}`;
  $("#error").textContent = count < 2 ? text("minError") : "";
  $("#start").disabled = state.racing || count < 2;
  for (const id of ["#add", "#clear", "#input", "#auto-add", "#auto-count"]) {
    $(id).disabled = state.racing;
  }
  renderList();
}

function renderList() {
  const ul = $("#list");
  ul.innerHTML = "";
  state.names.forEach((name, i) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    const btn = document.createElement("button");
    span.textContent = name;
    btn.textContent = "✕";
    btn.disabled = state.racing;
    btn.onclick = () => {
      state.names.splice(i, 1);
      saveNames();
      validate();
    };
    li.append(span, btn);
    ul.append(li);
  });
}

const saveNames = () => {
  try {
    localStorage.setItem("gato_names", JSON.stringify(state.names));
  } catch (e) { }
};

function addNames() {
  const lines = $("#input").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  state.names = state.names.concat(lines).slice(0, MAX_ENTRIES);
  $("#input").value = "";
  saveNames();
  validate();
}

function populateNumbersUpTo(limit) {
  const count = Number(limit);
  if (!Number.isInteger(count) || count < 1 || count > MAX_ENTRIES) return false;
  const existing = new Set(state.names.map(name => name.trim().toLowerCase()));
  for (let i = 1; i <= count && state.names.length < MAX_ENTRIES; i++) {
    const label = String(i);
    if (!existing.has(label.toLowerCase())) {
      state.names.push(label);
      existing.add(label.toLowerCase());
    }
  }
  saveNames();
  validate();
  return true;
}

function addAutomaticNumbers() {
  const input = $("#auto-count");
  const count = Number(input.value);
  if (!Number.isInteger(count) || count < 1 || count > MAX_ENTRIES) {
    input.setCustomValidity(`Wpisz liczbę od 1 do ${MAX_ENTRIES}.`);
    input.reportValidity();
    return;
  }
  input.setCustomValidity("");
  populateNumbersUpTo(count);
  input.value = "";
}

function setLanguage(lang) {
  state.lang = lang;
  store("gato_lang", lang);
  document.documentElement.lang = lang;
  document.title = $("title").textContent;
  $('meta[name="description"]').content = text("desc");

  document.querySelectorAll("[data-i18n]").forEach(e => {
    e.textContent = text(e.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-ph]").forEach(e => {
    e.placeholder = text(e.dataset.i18nPh);
  });

  const autoLabel = $('label[for="auto-count"]');
  if (autoLabel) autoLabel.textContent = text("autoAddLabel");

  const autoBtn = $("#auto-add");
  if (autoBtn) autoBtn.textContent = text("autoAddBtn");

  $("#lang-pl").classList.toggle("active", lang === "pl");
  $("#lang-es").classList.toggle("active", lang === "es");
  validate();
}

const stage = $("#stage");
const world = $("#world");
let layers = [];
let cats = [];
let winnerIndex = -1;
let camera = 0;
let lastFrame = 0;
let lastRanking = 0;
let leaderIndex = -1;
let startX = START_X;
let trackBounds = { minTop: 200, maxTop: 364 };
let audioCtx = null;
let bgMusicInterval = null;

function startBackgroundMusic() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const bass = [130.81, 146.83, 164.81, 196.0];
    bgMusicInterval = setInterval(() => {
      if (!state.racing) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "triangle";
      const freq = notes[Math.floor(Math.random() * notes.length)];
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.38);

      if (Math.random() > 0.4) {
        const bOsc = audioCtx.createOscillator();
        const bGain = audioCtx.createGain();
        bOsc.type = "sine";
        bOsc.frequency.setValueAtTime(bass[Math.floor(Math.random() * bass.length)], now);
        bGain.gain.setValueAtTime(0.06, now);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        bOsc.connect(bGain);
        bGain.connect(audioCtx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.48);
      }
    }, 280);
  } catch (e) { }
}

function stopBackgroundMusic() {
  if (bgMusicInterval) {
    clearInterval(bgMusicInterval);
    bgMusicInterval = null;
  }
}

function makeProfile(finalPosition, isWinner) {
  const steps = 20;
  const weights = [];
  const style = Math.floor(Math.random() * 3);
  let sum = 0;

  for (let j = 0; j < steps; j++) {
    const t = j / steps;
    let w = 1;
    if (style === 0) {
      w = random(0.6, 1.6);
    } else if (style === 1) {
      w = t > 0.2 && t < 0.7 ? random(1.2, 2.1) : random(0.5, 1.1);
    } else {
      w = t > 0.5 ? random(1.4, 2.3) : random(0.6, 1.1);
    }
    weights.push(w);
    sum += w;
  }

  const keys = [0];
  let acc = 0;
  for (let j = 0; j < steps; j++) {
    acc += weights[j] / sum;
    keys.push(acc * finalPosition);
  }
  if (isWinner) {
    keys[steps] = 1;
  }
  return keys;
}

function positionAt(keys, x) {
  const scaled = x * (keys.length - 1);
  const j = Math.min(Math.floor(scaled), keys.length - 2);
  const t = scaled - j;
  const smooth = t * t * t * (t * (t * 6 - 15) + 10);
  return keys[j] + (keys[j + 1] - keys[j]) * smooth;
}

function buildCats() {
  world.querySelectorAll(".cat").forEach(c => c.remove());
  const n = state.names.length;
  const stageH = stage.clientHeight;
  const catW = clamp(24 - n * 0.25, 88, 56);
  const catH = catW * (66 / 110);
  const bandTop = stageH * 0.42;
  const bandHeight = Math.min(250, stageH * 0.52 - catH);

  trackBounds = {
    minTop: bandTop - 8,
    maxTop: bandTop + bandHeight + 8
  };

  const rowsPerCol = Math.min(16, n);
  const cols = Math.ceil(n / rowsPerCol);
  const colSpacing = catW * 1.35;
  startX = START_X + (cols - 1) * colSpacing;
  const finishX = startX + TRACK_LENGTH;

  world.classList.toggle("simple", n > 21);
  world.classList.remove("paused");
  $("#finish").style.left = `${finishX + catW * 0.85}px`;
  $("#startline").style.left = `${startX + catW * 0.85}px`;

  cats = state.names.map((name, i) => {
    const row = i % rowsPerCol;
    const col = Math.floor(i / rowsPerCol);
    const x = startX - col * colSpacing + random(-8, 6);
    const y = bandTop + (rowsPerCol > 1 ? (row / (rowsPerCol - 1)) * bandHeight : bandHeight / 2);
    const gap = i === winnerIndex ? 0 : random(0.015, 0.42);

    const el = document.createElement("div");
    el.className = "cat";
    el.style.width = `${catW}px`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.zIndex = Math.round(y);
    el.innerHTML = catSVG(i, name);

    const cycle = random(0.24, 0.38).toFixed(2);
    const delay = `-${random(0, 0.5).toFixed(2)}s`;
    const svgEl = el.querySelector("svg");
    svgEl.style.animationDuration = `${cycle}s`;
    svgEl.style.animationDelay = delay;
    el.querySelectorAll(".leg-front, .leg-back, .cat-shadow").forEach(part => {
      part.style.animationDuration = `${cycle}s`;
      part.style.animationDelay = delay;
    });
    const tail = el.querySelector(".cat-tail");
    if (tail) {
      tail.style.animationDuration = `${random(0.3, 0.55).toFixed(2)}s`;
      tail.style.animationDelay = delay;
    }

    world.append(el);
    return {
      element: el,
      keys: makeProfile(1 - gap, i === winnerIndex),
      progress: 0,
      prevProgress: 0,
      x,
      y,
      baseTop: y,
      width: catW,
      height: catH,
      from: x,
      span: finishX - x,
      swayAmp: random(4, 9),
      swayFreq: random(2, 4),
      swayPhase: random(0, Math.PI * 2),
      jumpOffset: 0,
      jumpSpeed: random(6, 13),
      jumpChance: random(0.008, 0.025)
    };
  });
}

function updateCamera(leaderProgress, dt) {
  const stageW = stage.clientWidth;
  const maxCam = startX + TRACK_LENGTH + 192;
  const target = clamp(startX + leaderProgress * TRACK_LENGTH - stageW * 0.45, 0, maxCam - stageW);
  camera += (target - camera) * (1 - Math.exp(-dt * 4.5));
  world.style.transform = `translateX(${-camera}px)`;
  layers.forEach(({ layer, speed }) => {
    layer.style.backgroundPositionX = `${-camera * speed}px`;
  });
}

function renderRanking(final) {
  const medals = ["🥇", "🥈", "🥉"];
  const top = cats.map((c, i) => i).sort((a, b) => cats[b].progress - cats[a].progress).slice(0, 3);
  const ol = $("#ranking");
  ol.classList.toggle("final", final);
  ol.innerHTML = "";
  top.forEach((idx, place) => {
    const li = document.createElement("li");
    const posSpan = document.createElement("span");
    const nameSpan = document.createElement("span");
    posSpan.textContent = final && place < 3 ? medals[place] : `${place + 1}.`;
    nameSpan.textContent = state.names[idx];
    if (final) {
      li.style.animationDelay = `${place * 0.14}s`;
    }
    li.append(posSpan, nameSpan);
    ol.append(li);
  });
}

function updateHud(now) {
  const bestIdx = cats.reduce((best, c, i) => (c.progress > cats[best].progress ? i : best), 0);
  if (bestIdx !== leaderIndex) {
    if (leaderIndex >= 0) {
      cats[leaderIndex].element.classList.remove("leader");
    }
    cats[bestIdx].element.classList.add("leader");
    leaderIndex = bestIdx;
  }
  $("#bar").style.width = `${Math.min(100, cats[bestIdx].progress * 100)}%`;
  if (now - lastRanking < 180) return;
  lastRanking = now;
  $("#leader").textContent = state.names[bestIdx];
  renderRanking(false);
}

function frame(now, startTime) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000) || 0.016;
  lastFrame = now;
  const p = clamp((now - startTime) / RACE_TIME, 0, 1);

  cats.forEach(c => {
    c.prevProgress = c.progress;
    c.progress = positionAt(c.keys, p);
    c.x = c.from + c.progress * c.span;
    const sway = Math.sin(p * Math.PI * c.swayFreq + c.swayPhase) * c.swayAmp * Math.sin(p * Math.PI);
    if (Math.random() < c.jumpChance && c.jumpOffset === 0 && p > 0.1 && p < 0.9) {
      c.jumpOffset = -10;
    }
    if (c.jumpOffset < 0) {
      c.jumpOffset += c.jumpSpeed;
      if (c.jumpOffset > 0) c.jumpOffset = 0;
    }
    const targetY = c.baseTop + sway + c.jumpOffset;
    c.y += (targetY - c.y) * Math.min(1, dt * 8);
  });

  const hitW = cats[0] ? cats[0].width * 0.75 : 48;
  const hitH = cats[0] ? cats[0].height * 0.5 : 22;
  for (let i = 0; i < cats.length; i++) {
    for (let j = i + 1; j < cats.length; j++) {
      const a = cats[i];
      const b = cats[j];
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (Math.abs(dx) < hitW && Math.abs(dy) < hitH) {
        const overlap = hitH - Math.abs(dy);
        const dir = dy === 0 ? (i % 2 === 0 ? -1 : 1) : Math.sign(dy);
        const push = overlap * 0.4;
        a.y += dir * push;
        b.y -= dir * push;
      }
    }
  }

  cats.forEach(c => {
    c.y = clamp(c.y, trackBounds.minTop - 23, trackBounds.maxTop);
    const vel = (c.progress - c.prevProgress) / dt;
    const tilt = clamp((vel - 0.05) * 19, -4, 8);
    c.element.style.left = `${c.x.toFixed(1)}px`;
    c.element.style.top = `${c.y.toFixed(1)}px`;
    c.element.style.transform = `rotate(${tilt.toFixed(1)}deg)`;
    if (!c.element.classList.contains("leader")) {
      c.element.style.zIndex = Math.round(c.y);
    }
  });

  updateHud(now);
  updateCamera(Math.min(...cats.map(c => c.progress)), dt);

  if (p < 1) {
    requestAnimationFrame(t => frame(t, startTime));
  } else {
    finishRace();
  }
}

function finishRace() {
  stopBackgroundMusic();
  $("#leader").textContent = state.names[winnerIndex];
  renderRanking(true);
  world.classList.add("paused");
  const winnerName = state.names[winnerIndex];
  $("#winner-name").textContent = winnerName;
  $("#winner-cat").innerHTML = catSVG(winnerIndex, winnerName);
  $("#winner-overlay").classList.add("show");
  launchConfetti();
  state.racing = false;
  validate();
}

function launchConfetti() {
  const colors = ["#21c93f", "#64936e", "#f8d9a2", "#661dff", "#ce8338", "#ff68a3"];
  for (let i = 0; i < 73; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.left = `${random(0, 100)}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.borderRadius = i % 2 ? "50%" : "2px";
    piece.style.animationDuration = `${random(2.2, 4.4)}s`;
    piece.style.animationDelay = `${random(0, 0.9)}s`;
    document.body.append(piece);
    setTimeout(() => piece.remove(), 4748);
  }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const meow = new Audio("dragon-studio-cute-cat-meow-274272.mp3");

function playMeow() {
  meow.currentTime = 0;
  meow.play().catch(() => { });
}

async function startRace() {
  if (state.racing || state.names.length < 2) return;
  state.racing = true;
  validate();
  $("#winner-overlay").classList.remove("show");

  await fetchClassConfig();
  winnerIndex = pickWeightedWinnerIndex(state.names);

  buildCats();
  camera = 0;
  leaderIndex = -1;
  lastRanking = 0;
  updateCamera(0, 1);

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    cats.forEach((c, i) => {
      c.progress = i === winnerIndex ? 1 : c.keys[c.keys.length - 1];
      c.element.style.left = `${c.from + c.progress * c.span}px`;
    });
    finishRace();
    return;
  }

  const cdOverlay = $("#countdown-overlay");
  cdOverlay.classList.add("show");
  for (const label of ["3", "2", "1", "🐾"]) {
    $("#countdown").textContent = label;
    if (label === "🐾") {
      playMeow();
    }
    await wait(620);
  }
  cdOverlay.classList.remove("show");

  startBackgroundMusic();
  const startTime = performance.now();
  lastFrame = startTime;
  requestAnimationFrame(t => frame(t, startTime));
}

function endRace() {
  stopBackgroundMusic();
  state.racing = false;
  validate();
}

$("#add").onclick = addNames;
$("#auto-add").onclick = addAutomaticNumbers;
$("#auto-count").addEventListener("keydown", e => {
  if (e.key === "Enter") addAutomaticNumbers();
});
$("#input").addEventListener("keydown", e => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) addNames();
});
$("#clear").onclick = () => {
  if (state.names.length && confirm(text("confirmClear"))) {
    state.names = [];
    saveNames();
    validate();
  }
};
$("#start").onclick = startRace;
$("#again").onclick = () => {
  $("#winner-overlay").classList.remove("show");
  endRace();
  startRace();
};
$("#close").onclick = () => {
  $("#winner-overlay").classList.remove("show");
  endRace();
};
$("#remove").onclick = () => {
  state.names.splice(winnerIndex, 1);
  saveNames();
  $("#winner-overlay").classList.remove("show");
  endRace();
};
$("#lang-pl").onclick = () => setLanguage("pl");
$("#lang-es").onclick = () => setLanguage("es");
$("#fullscreen").onclick = () => {
  try {
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  } catch (e) { }
};

state.names = [];
layers = setupLayers();
updateCamera(0, 1);

const browserLang = (navigator.language || "").toLowerCase().startsWith("es") ? "es" : "pl";
setLanguage(load("gato_lang") || browserLang);

fetchClassConfig().then(cfg => {
  if (state.names.length === 0 && cfg.maxStudents) {
    populateNumbersUpTo(cfg.maxStudents);
  }
});