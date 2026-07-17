// TimeBox 프론트엔드 — 주간 캘린더 + 브레인덤프 + 회고. 순수 로컬, 빌드 없음.

// ── 캘린더 지오메트리 (styles.css --hour-px 와 일치) ──────────────
const HOUR_PX = 56;
const START_HOUR = 6;
const END_HOUR = 24;
const SNAP = 15; // 분 단위 스냅
const DEFAULT_DUR = 60; // 새 블록 기본 길이(분)
const DAY_MIN = START_HOUR * 60;
const END_MIN = END_HOUR * 60;

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

// ── 날짜/시간 유틸 ───────────────────────────────────────────────
function iso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function parseIso(s) {
  return new Date(`${s}T00:00:00`);
}
function addDays(d, n) {
  const x = new Date(d);
  x.setDate(d.getDate() + n);
  return x;
}
function startOfWeek(d) {
  // 일요일 시작
  return addDays(d, -d.getDay());
}
function timeToMin(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
function minToTime(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function snap(min) {
  return Math.round(min / SNAP) * SNAP;
}
function newId() {
  return "t" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36);
}

// ── 상태 ─────────────────────────────────────────────────────────
let weekStart = startOfWeek(new Date());
let activeDate = iso(new Date());
let editingId = null; // 인라인 편집 중인 할 일 id
const daysData = {}; // isoDate -> { tasks, blocks, retro }

const $ = (sel) => document.querySelector(sel);

// ── 서버 I/O ─────────────────────────────────────────────────────
async function loadWeek() {
  const start = iso(weekStart);
  const res = await fetch(`/api/week/${start}`);
  const { days } = await res.json();
  for (const d of days) daysData[d.date] = d;
  render();
}

const saveTimers = {}; // date -> timeout
function setSaveState(txt) {
  $("#saveState").textContent = txt;
}
// kind: 'plan' | 'retro'
function queueSave(date, kind) {
  setSaveState("저장 중…");
  clearTimeout(saveTimers[date + kind]);
  saveTimers[date + kind] = setTimeout(() => doSave(date, kind), 500);
}
async function doSave(date, kind) {
  const d = daysData[date];
  if (!d) return;
  const body =
    kind === "retro"
      ? { retro: d.retro }
      : { tasks: d.tasks, blocks: d.blocks };
  try {
    await fetch(`/api/day/${date}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaveState("저장됨");
  } catch (e) {
    setSaveState("저장 실패");
  }
}

// ── 데이터 접근 헬퍼 ─────────────────────────────────────────────
function dayOf(date) {
  if (!daysData[date]) daysData[date] = { date, tasks: [], blocks: [], retro: "" };
  return daysData[date];
}
function isPlaced(date, taskId) {
  return dayOf(date).blocks.some((b) => b.taskId === taskId);
}
function taskTitle(date, taskId) {
  const t = dayOf(date).tasks.find((t) => t.id === taskId);
  return t ? t.title : "(삭제됨)";
}

// ── 렌더 ─────────────────────────────────────────────────────────
function render() {
  renderWeekLabel();
  renderPanel();
  renderCalendar();
}

function renderWeekLabel() {
  const end = addDays(weekStart, 6);
  const fmt = (d) => `${d.getMonth() + 1}.${d.getDate()}`;
  $("#weekLabel").textContent = `${weekStart.getFullYear()} · ${fmt(weekStart)} – ${fmt(end)}`;
}

function renderPanel() {
  const d = parseIso(activeDate);
  $("#panelDate").textContent = `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;

  const list = $("#taskList");
  list.innerHTML = "";
  for (const t of dayOf(activeDate).tasks) {
    list.appendChild(taskEl(t));
  }

  const retro = $("#retro");
  if (retro.value !== dayOf(activeDate).retro) {
    retro.value = dayOf(activeDate).retro || "";
  }
}

function taskEl(t) {
  const li = document.createElement("li");
  const editing = t.id === editingId;
  li.className =
    "task" + (t.big3 ? " big3" : "") + (isPlaced(activeDate, t.id) ? " placed" : "");
  li.dataset.id = t.id;

  const star = document.createElement("button");
  star.className = "star" + (t.big3 ? " on" : "");
  star.textContent = t.big3 ? "★" : "☆";
  star.title = "Big3 표시";
  star.addEventListener("pointerdown", (e) => e.stopPropagation());
  star.addEventListener("click", (e) => {
    e.stopPropagation();
    t.big3 = !t.big3;
    queueSave(activeDate, "plan");
    renderPanel();
  });
  li.appendChild(star);

  if (editing) {
    // 인라인 편집: 그 자리에서 이름 작성
    const input = document.createElement("input");
    input.className = "task-edit";
    input.value = t.title;
    input.placeholder = "할 일 이름…";
    input.addEventListener("pointerdown", (e) => e.stopPropagation());
    const commit = () => {
      t.title = input.value.trim();
      editingId = null;
      const day = dayOf(activeDate);
      if (!t.title) {
        day.tasks = day.tasks.filter((x) => x.id !== t.id);
      }
      queueSave(activeDate, "plan");
      render();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") input.blur();
      else if (e.key === "Escape") {
        input.value = t.title;
        input.blur();
      }
    });
    input.addEventListener("blur", commit);
    li.appendChild(input);
    // 렌더 직후 포커스
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
    return li;
  }

  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = t.title;
  title.addEventListener("dblclick", (e) => {
    e.stopPropagation();
    editingId = t.id;
    renderPanel();
  });

  const dot = document.createElement("span");
  if (isPlaced(activeDate, t.id)) dot.className = "placed-dot";

  const del = document.createElement("button");
  del.className = "task-del";
  del.textContent = "✕";
  del.title = "삭제";
  del.addEventListener("pointerdown", (e) => e.stopPropagation());
  del.addEventListener("click", (e) => {
    e.stopPropagation();
    const day = dayOf(activeDate);
    day.tasks = day.tasks.filter((x) => x.id !== t.id);
    day.blocks = day.blocks.filter((b) => b.taskId !== t.id);
    queueSave(activeDate, "plan");
    render();
  });

  li.append(title, dot, del);
  li.addEventListener("pointerdown", (e) => startCreateDrag(e, t.id));
  return li;
}

function renderCalendar() {
  // 헤더
  const head = $("#calHead");
  head.innerHTML = "";
  const spacer = document.createElement("div");
  head.appendChild(spacer);
  const todayIso = iso(new Date());
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const di = iso(d);
    const cell = document.createElement("div");
    cell.className =
      "dayhead" +
      (di === activeDate ? " active" : "") +
      (di === todayIso ? " today" : "") +
      (d.getDay() === 0 ? " sun" : "");
    cell.innerHTML = `<div class="dow">${DOW[d.getDay()]}</div><div class="dom">${d.getDate()}</div>`;
    cell.addEventListener("click", () => {
      activeDate = di;
      render();
    });
    head.appendChild(cell);
  }

  // 시간 눈금
  const gutter = $("#timeGutter");
  gutter.innerHTML = "";
  for (let h = START_HOUR; h < END_HOUR; h++) {
    const row = document.createElement("div");
    row.className = "hour";
    row.innerHTML = `<span>${String(h).padStart(2, "0")}:00</span>`;
    gutter.appendChild(row);
  }

  // 날짜 컬럼
  const cols = $("#dayCols");
  cols.innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const di = iso(d);
    const col = document.createElement("div");
    col.className = "daycol" + (di === activeDate ? " active" : "");
    col.dataset.date = di;
    for (let h = START_HOUR; h < END_HOUR; h++) {
      const line = document.createElement("div");
      line.className = "hourline" + (h === START_HOUR ? " first" : "");
      col.appendChild(line);
    }
    renderBlocks(col, di);
    cols.appendChild(col);
  }

  renderNowLine();
}

// 현재 시각 빨간선 — 이번 주에 오늘이 있고, 표시 시간대 안일 때만.
function renderNowLine() {
  document.querySelectorAll(".now-line, .now-label").forEach((e) => e.remove());
  const now = new Date();
  const t0 = parseIso(iso(now));
  if (t0 < weekStart || t0 > addDays(weekStart, 6)) return;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (nowMin < DAY_MIN || nowMin > END_MIN) return;
  const y = ((nowMin - DAY_MIN) / 60) * HOUR_PX;

  const line = document.createElement("div");
  line.className = "now-line";
  line.style.top = y + "px";
  $("#dayCols").appendChild(line);

  const label = document.createElement("div");
  label.className = "now-label";
  label.style.top = y + "px";
  label.textContent = minToTime(nowMin);
  $("#timeGutter").appendChild(label);
}

function renderBlocks(col, date) {
  const blocks = dayOf(date).blocks;
  const lay = computeLayout(blocks);
  blocks.forEach((b, idx) => {
    const s = timeToMin(b.start);
    const e = timeToMin(b.end);
    const heightPx = ((e - s) / 60) * HOUR_PX;
    const compact = heightPx < 40; // 짧은 블록은 제목 옆에 시간 인라인

    const el = document.createElement("div");
    el.className = "block" + (b.done ? " done" : "") + (compact ? " compact" : "");
    el.dataset.date = date;
    el.dataset.idx = String(idx);
    el.style.top = ((s - DAY_MIN) / 60) * HOUR_PX + "px";
    el.style.height = Math.max(16, heightPx) + "px";

    const { colIndex, colCount } = lay[idx];
    if (colCount > 1) {
      el.style.left = `calc(${(colIndex / colCount) * 100}% + 2px)`;
      el.style.width = `calc(${(1 / colCount) * 100}% - 4px)`;
      el.style.right = "auto";
    }

    const title = escapeHtml(taskTitle(date, b.taskId));
    const time = `${b.start}–${b.end}`;
    const check = `<span class="b-check">${b.done ? "✓" : ""}</span>`;
    const body = compact
      ? `<div class="b-titleline">${check}<span class="b-title">${title}</span><span class="b-time">${time}</span></div>`
      : `<div class="b-titleline">${check}<span class="b-title">${title}</span></div>` +
        `<div class="b-time">${time}</div>`;

    el.innerHTML =
      `<div class="b-resize top"></div>` +
      body +
      `<div class="b-del">✕</div>` +
      `<div class="b-resize bottom"></div>`;

    el.querySelector(".b-check").addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      b.done = !b.done;
      queueSave(date, "plan");
      renderCalendar();
    });
    el.querySelector(".b-del").addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      const day = dayOf(date);
      day.blocks.splice(idx, 1);
      queueSave(date, "plan");
      render();
    });
    el.querySelector(".b-resize.top").addEventListener("pointerdown", (ev) =>
      startResizeDrag(ev, date, idx, "top")
    );
    el.querySelector(".b-resize.bottom").addEventListener("pointerdown", (ev) =>
      startResizeDrag(ev, date, idx, "bottom")
    );
    el.addEventListener("pointerdown", (ev) => startMoveDrag(ev, date, idx));

    col.appendChild(el);
  });
}

// 겹치는 블록을 나란히 배치하기 위한 컬럼(레인) 계산
function computeLayout(blocks) {
  const ev = blocks
    .map((b, idx) => ({ idx, s: timeToMin(b.start), e: timeToMin(b.end) }))
    .sort((a, b) => a.s - b.s || a.e - b.e);
  const out = {};
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const colEnds = [];
    for (const it of cluster) {
      let placed = -1;
      for (let c = 0; c < colEnds.length; c++) {
        if (colEnds[c] <= it.s) {
          colEnds[c] = it.e;
          placed = c;
          break;
        }
      }
      if (placed === -1) {
        placed = colEnds.length;
        colEnds.push(it.e);
      }
      it.col = placed;
    }
    const n = colEnds.length;
    for (const it of cluster) out[it.idx] = { colIndex: it.col, colCount: n };
    cluster = [];
    clusterEnd = -1;
  };
  for (const it of ev) {
    if (cluster.length && it.s >= clusterEnd) flush();
    cluster.push(it);
    clusterEnd = clusterEnd === -1 ? it.e : Math.max(clusterEnd, it.e);
  }
  if (cluster.length) flush();
  return out;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])
  );
}

// ── 드래그: 패널 할 일 → 캘린더 블록 생성 ───────────────────────
function startCreateDrag(e, taskId) {
  e.preventDefault();
  const li = e.currentTarget;
  li.classList.add("dragging");
  const activeCol = document.querySelector(`.daycol[data-date="${activeDate}"]`);
  const preview = document.createElement("div");
  preview.className = "drop-preview";
  let armed = false;

  function move(ev) {
    const rect = activeCol.getBoundingClientRect();
    const inside =
      ev.clientX >= rect.left &&
      ev.clientX <= rect.right &&
      ev.clientY >= rect.top &&
      ev.clientY <= rect.bottom;
    if (inside) {
      if (!armed) {
        activeCol.appendChild(preview);
        activeCol.classList.add("drop-target");
        armed = true;
      }
      let startMin = snap(DAY_MIN + ((ev.clientY - rect.top) / HOUR_PX) * 60);
      startMin = Math.max(DAY_MIN, Math.min(END_MIN - DEFAULT_DUR, startMin));
      preview.style.top = ((startMin - DAY_MIN) / 60) * HOUR_PX + "px";
      preview.style.height = (DEFAULT_DUR / 60) * HOUR_PX + "px";
      preview.dataset.start = String(startMin);
    } else if (armed) {
      preview.remove();
      activeCol.classList.remove("drop-target");
      armed = false;
    }
  }
  function up() {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    li.classList.remove("dragging");
    activeCol.classList.remove("drop-target");
    if (armed) {
      const startMin = Number(preview.dataset.start);
      preview.remove();
      dayOf(activeDate).blocks.push({
        taskId,
        start: minToTime(startMin),
        end: minToTime(startMin + DEFAULT_DUR),
        done: false,
      });
      queueSave(activeDate, "plan");
      render();
    }
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}

// ── 드래그: 블록 이동(세로) / 클릭: 시간 편집 팝오버 ─────────────
// 살짝이라도 움직이면 이동 드래그, 안 움직이고 떼면 클릭 → 팝오버.
// 이동 중엔 원본을 연하게 두고 옮겨질 자리에 찐한 초록 고스트를 띄운다.
function startMoveDrag(e, date, idx) {
  e.preventDefault();
  const el = e.currentTarget;
  const block = dayOf(date).blocks[idx];
  const startY = e.clientY;
  const startX = e.clientX;
  const origStart = timeToMin(block.start);
  const dur = timeToMin(block.end) - origStart;

  let dragging = false;
  let ghost = null;
  let newStart = origStart;

  function ensureGhost() {
    el.classList.add("moving");
    ghost = document.createElement("div");
    ghost.className = "block drag-ghost";
    if (el.style.left) ghost.style.left = el.style.left;
    if (el.style.right) ghost.style.right = el.style.right;
    if (el.style.width) ghost.style.width = el.style.width;
    ghost.style.height = el.style.height;
    ghost.style.top = el.style.top;
    ghost.innerHTML =
      `<div class="b-titleline"><span class="b-title">${escapeHtml(
        taskTitle(date, block.taskId)
      )}</span></div><div class="b-time">${block.start}–${block.end}</div>`;
    el.parentElement.appendChild(ghost);
  }

  function move(ev) {
    if (!dragging) {
      // 임계값(4px) 넘기 전까진 클릭 후보 — 고스트 안 만듦
      if (Math.abs(ev.clientY - startY) < 4 && Math.abs(ev.clientX - startX) < 4) return;
      dragging = true;
      ensureGhost();
    }
    const deltaMin = snap(((ev.clientY - startY) / HOUR_PX) * 60);
    let s = origStart + deltaMin;
    s = Math.max(DAY_MIN, Math.min(END_MIN - dur, s));
    newStart = s;
    ghost.style.top = ((s - DAY_MIN) / 60) * HOUR_PX + "px";
    ghost.querySelector(".b-time").textContent = `${minToTime(s)}–${minToTime(s + dur)}`;
  }
  function up() {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    if (!dragging) {
      // 안 움직이고 뗌 → 클릭 → 시간 편집 팝오버
      openBlockEditor(date, idx, el);
      return;
    }
    if (ghost) ghost.remove();
    el.classList.remove("moving");
    if (newStart !== origStart) {
      block.start = minToTime(newStart);
      block.end = minToTime(newStart + dur);
      queueSave(date, "plan");
    }
    render();
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}

// ── 블록 클릭 편집 팝오버 (시작 시각 + 길이 직접 입력) ──────────
let curPop = null;
function onPopOutside(e) {
  if (curPop && !curPop.contains(e.target)) closeBlockEditor();
}
function onPopKey(e) {
  if (e.key === "Escape") closeBlockEditor();
}
function closeBlockEditor() {
  if (curPop) curPop.remove();
  curPop = null;
  document.removeEventListener("pointerdown", onPopOutside, true);
  document.removeEventListener("keydown", onPopKey, true);
}

// "1시간 30분" / "2시간" / "90분" / "1.5시간" / "90"(분) 파싱 → 분
function parseDuration(str) {
  const s = String(str).trim();
  if (!s) return null;
  const hMatch = s.match(/(\d+(?:\.\d+)?)\s*시간/);
  const mMatch = s.match(/(\d+)\s*분/);
  if (hMatch || mMatch) {
    const h = hMatch ? parseFloat(hMatch[1]) : 0;
    const m = mMatch ? parseInt(mMatch[1], 10) : 0;
    return Math.round(h * 60 + m);
  }
  const n = parseFloat(s); // 숫자만 → 분
  return isNaN(n) ? null : Math.round(n);
}
function durLabel(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}시간 ${m}분`;
  if (h) return `${h}시간`;
  return `${m}분`;
}

function openBlockEditor(date, idx, el) {
  closeBlockEditor();
  const block = dayOf(date).blocks[idx];

  const pop = document.createElement("div");
  pop.className = "block-pop";
  pop.innerHTML =
    `<div class="pop-title">${escapeHtml(taskTitle(date, block.taskId))}</div>` +
    `<div class="pop-row"><span class="pop-label">시작</span>` +
    `<input class="pop-start" type="time" step="900" value="${block.start}" /></div>` +
    `<div class="pop-row"><span class="pop-label">길이</span>` +
    `<input class="pop-dur" type="text" placeholder="예: 1시간 30분" /></div>` +
    `<div class="pop-chips">` +
    `<button type="button" data-min="30">30분</button>` +
    `<button type="button" data-min="60">1시간</button>` +
    `<button type="button" data-min="90">1시간 30분</button>` +
    `<button type="button" data-min="120">2시간</button></div>` +
    `<div class="pop-range"></div>`;
  document.body.appendChild(pop);
  curPop = pop;

  const startInput = pop.querySelector(".pop-start");
  const durInput = pop.querySelector(".pop-dur");
  const rangeEl = pop.querySelector(".pop-range");
  durInput.value = durLabel(timeToMin(block.end) - timeToMin(block.start));

  function reposition() {
    const fresh = document.querySelector(
      `.daycol[data-date="${date}"] .block[data-idx="${idx}"]`
    );
    positionPop(pop, fresh || el);
  }
  function apply() {
    let sm = snap(timeToMin(startInput.value || block.start));
    sm = Math.max(DAY_MIN, Math.min(END_MIN - SNAP, sm));
    let dur = parseDuration(durInput.value);
    if (dur == null) dur = timeToMin(block.end) - timeToMin(block.start);
    dur = Math.max(SNAP, snap(dur));
    if (sm + dur > END_MIN) dur = END_MIN - sm;
    block.start = minToTime(sm);
    block.end = minToTime(sm + dur);
    // 정규화된 값 되반영
    startInput.value = block.start;
    durInput.value = durLabel(dur);
    rangeEl.textContent = `${block.start} – ${block.end}`;
    queueSave(date, "plan");
    render();
    reposition();
  }

  rangeEl.textContent = `${block.start} – ${block.end}`;
  startInput.addEventListener("change", apply);
  durInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") apply();
  });
  durInput.addEventListener("blur", apply);
  pop.querySelectorAll(".pop-chips button").forEach((btn) => {
    btn.addEventListener("click", () => {
      durInput.value = durLabel(Number(btn.dataset.min));
      apply();
    });
  });

  reposition();
  requestAnimationFrame(() => {
    durInput.focus();
    durInput.select();
  });
  setTimeout(() => {
    document.addEventListener("pointerdown", onPopOutside, true);
    document.addEventListener("keydown", onPopKey, true);
  }, 0);
}

function positionPop(pop, el) {
  const r = el.getBoundingClientRect();
  const pw = pop.offsetWidth || 210;
  const ph = pop.offsetHeight || 160;
  const gap = 8;
  let left = r.right + gap;
  if (left + pw > window.innerWidth - 8) left = r.left - pw - gap;
  if (left < 8) left = 8;
  let top = r.top;
  if (top + ph > window.innerHeight - 8) top = window.innerHeight - ph - 8;
  if (top < 8) top = 8;
  pop.style.left = left + "px";
  pop.style.top = top + "px";
}

// ── 드래그: 블록 리사이즈(모서리) ───────────────────────────────
function startResizeDrag(e, date, idx, edge) {
  e.preventDefault();
  e.stopPropagation();
  const el = e.target.closest(".block");
  const block = dayOf(date).blocks[idx];
  const startY = e.clientY;
  const origStart = timeToMin(block.start);
  const origEnd = timeToMin(block.end);
  el.style.zIndex = "50"; // 리사이즈 중 다른 블록 위로

  function move(ev) {
    const deltaMin = snap(((ev.clientY - startY) / HOUR_PX) * 60);
    let s = origStart;
    let en = origEnd;
    if (edge === "top") {
      s = Math.max(DAY_MIN, Math.min(origEnd - SNAP, origStart + deltaMin));
    } else {
      en = Math.min(END_MIN, Math.max(origStart + SNAP, origEnd + deltaMin));
    }
    el.style.top = ((s - DAY_MIN) / 60) * HOUR_PX + "px";
    el.style.height = Math.max(16, ((en - s) / 60) * HOUR_PX) + "px";
    el.querySelector(".b-time").textContent = `${minToTime(s)}–${minToTime(en)}`;
    el.dataset.newStart = String(s);
    el.dataset.newEnd = String(en);
  }
  function up() {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    if (el.dataset.newStart) {
      block.start = minToTime(Number(el.dataset.newStart));
      block.end = minToTime(Number(el.dataset.newEnd));
      queueSave(date, "plan");
    }
    render();
  }
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
}

// ── 브레인덤프 입력 ──────────────────────────────────────────────
// + 를 누르면 빈 할 일을 만들고 그 자리에서 바로 편집.
function addTask() {
  const t = { id: newId(), title: "", big3: false };
  dayOf(activeDate).tasks.push(t);
  editingId = t.id;
  renderPanel();
}

// ── 이벤트 배선 ──────────────────────────────────────────────────
$("#addTask").addEventListener("click", addTask);
$("#retro").addEventListener("input", (e) => {
  dayOf(activeDate).retro = e.target.value;
  queueSave(activeDate, "retro");
});

$("#prevWeek").addEventListener("click", () => {
  weekStart = addDays(weekStart, -7);
  syncActiveToWeek();
  loadWeek();
});
$("#nextWeek").addEventListener("click", () => {
  weekStart = addDays(weekStart, 7);
  syncActiveToWeek();
  loadWeek();
});
$("#today").addEventListener("click", () => {
  weekStart = startOfWeek(new Date());
  activeDate = iso(new Date());
  loadWeek();
});

function syncActiveToWeek() {
  // 새 주로 이동하면 활성일을 그 주 안으로 옮긴다.
  const a = parseIso(activeDate);
  if (a < weekStart || a > addDays(weekStart, 6)) {
    activeDate = iso(weekStart);
  }
}

// 페이지 이탈 전 대기 중인 저장 flush
window.addEventListener("beforeunload", () => {
  for (const key in saveTimers) clearTimeout(saveTimers[key]);
});

// ── 시작 ─────────────────────────────────────────────────────────
loadWeek();
// 현재 시각선만 주기적으로 갱신 (전체 재렌더 없이 → 드래그/편집 방해 안 함)
setInterval(renderNowLine, 30000);
