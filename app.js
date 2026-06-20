// Order in the Court — infinite legal-themed Spelling Bee
// Pure client-side; ports the Python generation logic to JS.

const RANKS = [
  { name: "Paralegal",     pct: 0  },
  { name: "Associate",     pct: 5  },
  { name: "Counsel",       pct: 15 },
  { name: "Partner",       pct: 30 },
  { name: "Judge",         pct: 50 },
  { name: "Chief Justice", pct: 70 },
];
const MIN_WORDS = 20, MAX_WORDS = 80;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const STORE_KEY = "oitc.v1";

let WORDS = [];          // full filtered dictionary
let SEEDS = [];          // words with exactly 7 unique letters
let game = null;         // { id, createdAt, letters:Set, outer:[6], center, answers:Set, pangrams:Set, maxScore }
let found = new Set();
let score = 0;
let entry = "";
let docket = { currentId: null, cases: [], seen: [] };   // persisted
let seen = new Set();

// ---------- bootstrap ----------
fetch("words.txt")
  .then((r) => r.text())
  .then((txt) => {
    WORDS = txt.split("\n").map((w) => w.trim()).filter(Boolean);
    SEEDS = WORDS.filter((w) => new Set(w).size === 7);
    loadDocket();
    bind();
  });

// ---------- persistence ----------
function loadDocket() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) docket = { seen: [], ...JSON.parse(raw) };
  } catch {}
  seen = new Set(docket.seen);
  const cur = docket.cases.find((c) => c.id === docket.currentId);
  if (cur) openCase(cur.id);
  else newGame();
}

function persist() {
  const idx = docket.cases.findIndex((c) => c.id === game.id);
  const rec = {
    id: game.id,
    createdAt: game.createdAt,
    center: game.center,
    outer: game.outer,
    answers: [...game.answers],
    pangrams: [...game.pangrams],
    maxScore: game.maxScore,
    found: [...found],
    score,
    revealed: !!game.revealed,
  };
  if (idx >= 0) docket.cases[idx] = rec; else docket.cases.unshift(rec);
  docket.currentId = game.id;
  docket.cases = docket.cases.slice(0, 50);
  docket.seen = [...seen];
  try { localStorage.setItem(STORE_KEY, JSON.stringify(docket)); } catch {}
  renderArchive();
}

function openCase(id) {
  const rec = docket.cases.find((c) => c.id === id);
  if (!rec) return;
  game = {
    id: rec.id,
    createdAt: rec.createdAt,
    center: rec.center,
    outer: [...rec.outer],
    letters: new Set([rec.center, ...rec.outer]),
    answers: new Set(rec.answers),
    pangrams: new Set(rec.pangrams),
    maxScore: rec.maxScore,
    revealed: !!rec.revealed,
  };
  found = new Set(rec.found);
  score = rec.score;
  entry = "";
  docket.currentId = id;
  renderAll();
  persist();
}

// ---------- generation ----------
function puzzleKey(letters, center) {
  return [...letters].sort().join("") + "/" + center;
}

function generate() {
  for (let tries = 0; ; tries++) {
    const seed = SEEDS[(Math.random() * SEEDS.length) | 0];
    const letters = new Set(seed);
    const arr = [...letters];
    const center = arr[(Math.random() * 7) | 0];

    const key = puzzleKey(letters, center);
    if (seen.has(key) && tries < 500) continue;

    const answers = [];
    const pangrams = [];
    for (const w of WORDS) {
      if (!w.includes(center)) continue;
      let ok = true;
      const used = new Set();
      for (const ch of w) {
        if (!letters.has(ch)) { ok = false; break; }
        used.add(ch);
      }
      if (!ok) continue;
      answers.push(w);
      if (used.size === 7) pangrams.push(w);
    }
    if (answers.length < MIN_WORDS || answers.length > MAX_WORDS) continue;

    seen.add(key);
    const outer = arr.filter((l) => l !== center);
    let maxScore = 0;
    for (const w of answers) maxScore += scoreWord(w, pangrams.includes(w));
    return {
      id: Date.now().toString(36),
      createdAt: Date.now(),
      letters, outer, center,
      answers: new Set(answers), pangrams: new Set(pangrams), maxScore,
    };
  }
}

function scoreWord(w, isPangram) {
  if (w.length === 4) return 1;
  return w.length + (isPangram ? 7 : 0);
}

// ---------- game lifecycle ----------
function newGame() {
  game = generate();
  found = new Set();
  score = 0;
  entry = "";
  shuffle(game.outer);
  renderAll();
  persist();
}

function renderAll() {
  renderHive();
  renderInput();
  renderFound();
  renderRank();
  renderArchive();
}

function submit() {
  const w = entry.toLowerCase();
  if (!w) return;
  if (w.length < 4)                  return reject("too short");
  if (!w.includes(game.center))      return reject("missing center letter");
  if ([...w].some(c => !game.letters.has(c))) return reject("inadmissible letters");
  if (found.has(w))                  return reject("already on the record");
  if (!game.answers.has(w))          return reject("no precedent");

  const pg = game.pangrams.has(w);
  const pts = scoreWord(w, pg);
  score += pts;
  found.add(w);
  toast(pg ? "Pangram! +" + pts : praise(pts), pg ? "pangram" : "good");
  entry = "";
  renderInput();
  renderFound();
  renderRank();
  persist();
}

const PRAISE = {
  lo:  ["Allowed", "Noted", "On the record", "Admitted"],
  mid: ["Motion granted", "So ordered", "Sustained", "Overruled in your favor"],
  hi:  ["Sustained!", "Well argued!", "Compelling!", "Case closed!", "I'll allow it!"],
};
function praise(pts) {
  const tier = pts >= 7 ? PRAISE.hi : pts >= 5 ? PRAISE.mid : PRAISE.lo;
  return tier[(Math.random() * tier.length) | 0] + " +" + pts;
}

function reject(reason) {
  toast("Objection — " + reason, "bad");
  const row = $(".input-row");
  row.classList.add("reject");
  setTimeout(() => row.classList.remove("reject"), 360);
  entry = "";
  renderInput();
}

let toastTimer;
function toast(msg, cls) {
  const t = $("#toast");
  clearTimeout(toastTimer);
  t.className = "toast";            // reset so the gavel re-animates each time
  void t.offsetWidth;               // force reflow
  $("#toast-text").textContent = msg;
  t.className = "toast show " + (cls || "");
  toastTimer = setTimeout(() => (t.className = "toast"), cls === "bad" ? 900 : 1500);
}

// ---------- rendering ----------
function renderHive() {
  $(".cell.center span").textContent = game.center;
  $$(".cell:not(.center)").forEach((c, i) => (c.querySelector("span").textContent = game.outer[i]));
}

function renderInput() {
  $("#input").innerHTML = [...entry]
    .map((ch) => {
      const cls = ch === game.center ? "c" : game.letters.has(ch) ? "" : "x";
      return `<span class="${cls}">${ch}</span>`;
    })
    .join("");
}

function renderFound() {
  $("#found-count").textContent = found.size;
  const list = game.revealed ? [...game.answers].sort() : [...found].sort();
  $("#found-list").innerHTML = list
    .map((w) => {
      const cls = [];
      if (game.pangrams.has(w)) cls.push("pangram");
      if (game.revealed && !found.has(w)) cls.push("missed");
      return `<li class="${cls.join(" ")}">${w}</li>`;
    })
    .join("");
  const btn = $("#reveal");
  btn.classList.remove("confirm");
  if (game.revealed) { btn.textContent = "Revealed"; btn.disabled = true; }
  else { btn.textContent = "Reveal"; btn.disabled = false; }
}

function rankFor(scoreVal, maxScore) {
  const pct = maxScore ? (scoreVal / maxScore) * 100 : 0;
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (pct >= RANKS[i].pct) idx = i;
  return RANKS[idx].name;
}

function renderArchive() {
  const ul = $("#archive-list");
  if (!ul) return;
  ul.innerHTML = docket.cases
    .map((c) => {
      const date = new Date(c.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const letters = [c.center, ...c.outer]
        .map((l, i) => `<span class="${i === 0 ? "c" : ""}">${l}</span>`)
        .join("");
      const active = c.id === docket.currentId ? "active" : "";
      const rank = rankFor(c.score, c.maxScore) + (c.revealed ? ` <span class="arch-revealed">· Revealed</span>` : "");
      return `<li data-id="${c.id}" class="${active}">
        <div class="arch-top"><span class="arch-date">${date}</span><span class="arch-rank">${rank}</span></div>
        <div class="arch-letters">${letters}</div>
        <div class="arch-progress">${c.found.length} / ${c.answers.length} words &middot; ${c.score} pts</div>
      </li>`;
    })
    .join("");
  ul.querySelectorAll("li").forEach((li) =>
    li.addEventListener("click", () => {
      openCase(li.dataset.id);
      document.body.classList.remove("archive-open");
    })
  );
}

function rankThreshold(i) {
  return Math.round((game.maxScore * RANKS[i].pct) / 100);
}

function renderRankings() {
  let cur = 0;
  for (let i = 0; i < RANKS.length; i++) if (score >= rankThreshold(i)) cur = i;
  $("#rankings-list").innerHTML = RANKS
    .map((r, i) => {
      const cls = i === cur ? "current" : i < cur ? "reached" : "";
      const dot = i === cur ? `<span class="r-dot">${score}</span>` : `<span class="r-dot"></span>`;
      return `<li class="${cls}">${dot}<span class="r-name">${r.name}</span><span class="r-pts">${rankThreshold(i)}</span></li>`;
    })
    .reverse()
    .join("");
  $("#rankings-foot").innerHTML =
    `This case has <b>${game.answers.size}</b> words, <b>${game.pangrams.size}</b> pangram${game.pangrams.size === 1 ? "" : "s"}, and <b>${game.maxScore}</b> total points.`;
}

function renderRank() {
  const pct = game.maxScore ? (score / game.maxScore) * 100 : 0;
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (pct >= RANKS[i].pct) idx = i;
  $("#rank-label").textContent = RANKS[idx].name;
  // marker sits on the dot for current rank; fill goes to that dot
  const dotPct = (idx / (RANKS.length - 1)) * 100;
  $("#rank-fill").style.width = dotPct + "%";
  $("#rank-marker").style.left = dotPct + "%";
  $("#rank-marker").textContent = score;
  $$(".rank-dots span").forEach((d, i) => d.classList.toggle("hit", i <= idx));
}

// ---------- input binding ----------
function bind() {
  $$(".cell").forEach((c) =>
    c.addEventListener("click", () => {
      entry += c.querySelector("span").textContent;
      renderInput();
    })
  );
  $("#delete").onclick = () => { entry = entry.slice(0, -1); renderInput(); };
  $("#enter").onclick = submit;
  $("#shuffle").onclick = () => {
    shuffle(game.outer);
    const hive = $("#hive"), btn = $("#shuffle");
    hive.classList.add("shuffling");
    btn.classList.add("spin");
    setTimeout(() => { renderHive(); hive.classList.remove("shuffling"); }, 180);
    setTimeout(() => btn.classList.remove("spin"), 350);
  };
  $("#new-game").onclick = () => { newGame(); toast("New case on the docket", "good"); };
  $("#reveal").onclick = () => {
    const btn = $("#reveal");
    if (game.revealed) return;
    if (!btn.classList.contains("confirm")) {
      btn.classList.add("confirm");
      btn.textContent = "Reveal — sure?";
      setTimeout(() => {
        if (!game.revealed) { btn.classList.remove("confirm"); btn.textContent = "Reveal"; }
      }, 3000);
      return;
    }
    game.revealed = true;
    renderFound();
    persist();
  };
  $("#open-archive").onclick = () => document.body.classList.add("archive-open");
  $("#close-archive").onclick = () => closeOverlays();
  $("#close-rankings").onclick = () => closeOverlays();
  $("#scrim").onclick = () => closeOverlays();
  $("#rank-row").onclick = () => { renderRankings(); document.body.classList.add("rankings-open"); };

  window.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("archive-open") || document.body.classList.contains("rankings-open")) {
      if (e.key === "Escape") closeOverlays();
      return;
    }
    if (e.key === "Enter") return submit();
    if (e.key === "Backspace") { entry = entry.slice(0, -1); return renderInput(); }
    if (e.key === " ") { e.preventDefault(); return $("#shuffle").click(); }
    if (/^[a-zA-Z]$/.test(e.key)) { entry += e.key.toLowerCase(); renderInput(); }
  });
}

function closeOverlays() {
  document.body.classList.remove("archive-open", "rankings-open");
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
}
