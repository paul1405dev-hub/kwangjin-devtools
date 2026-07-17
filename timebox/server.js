// TimeBox 로컬 서버 — SecondBrain 의 03_Daily 에 하루=파일 하나로 read/write.
// 프론트매터(YAML) = 계획(tasks/blocks), 본문 = 회고 텍스트. 둘은 독립적으로 갱신된다.

import express from "express";
import matter from "gray-matter";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 데이터는 이 앱 밖(SecondBrain 저장소) 절대 경로에 쓴다. SPEC §4-1.
const DATA_DIR = "C:/Users/KwangJin/Programming/SecondBrain/Life/03_Daily";
const PORT = 4179;

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const RETRO_HEADING = "## 회고";

function fileFor(date) {
  return path.join(DATA_DIR, `${date}.md`);
}

// 본문에서 "## 회고" 헤딩을 벗겨 편집용 텍스트만 돌려준다.
function stripRetro(content) {
  const m = content.match(/^\s*##\s*회고\s*\n?/);
  return (m ? content.slice(m[0].length) : content).trim();
}

// 편집용 텍스트를 파일 본문 형태(헤딩 포함)로 감싼다.
function wrapRetro(retro) {
  const t = (retro || "").trim();
  return t ? `${RETRO_HEADING}\n\n${t}\n` : "";
}

async function readDay(date) {
  try {
    const raw = await fs.readFile(fileFor(date), "utf8");
    const g = matter(raw);
    const d = g.data || {};
    return {
      date,
      tasks: Array.isArray(d.tasks) ? d.tasks : [],
      blocks: Array.isArray(d.blocks) ? d.blocks : [],
      retro: stripRetro(g.content),
    };
  } catch (e) {
    if (e.code === "ENOENT") {
      return { date, tasks: [], blocks: [], retro: "" };
    }
    throw e;
  }
}

// 파일을 쓴다. plan/retro 중 넘어온 것만 갱신하고 나머지는 기존 파일 값을 보존한다.
async function writeDay(date, patch) {
  let existing = { data: { date }, content: "" };
  try {
    const raw = await fs.readFile(fileFor(date), "utf8");
    const g = matter(raw);
    existing = { data: g.data || { date }, content: g.content || "" };
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }

  const data = { ...existing.data, date };
  if (patch.tasks !== undefined) data.tasks = patch.tasks;
  if (patch.blocks !== undefined) data.blocks = patch.blocks;

  let content = existing.content;
  if (patch.retro !== undefined) content = wrapRetro(patch.retro);

  // tasks/blocks 를 date 다음에 오도록 키 순서 정리.
  const ordered = { date: data.date };
  if (data.tasks !== undefined) ordered.tasks = data.tasks;
  if (data.blocks !== undefined) ordered.blocks = data.blocks;

  const out = matter.stringify(content ? `\n${content}` : "\n", ordered);

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(fileFor(date), out, "utf8");
  return readDay(date);
}

app.get("/api/day/:date", async (req, res) => {
  const { date } = req.params;
  if (!DATE_RE.test(date)) return res.status(400).json({ error: "bad date" });
  try {
    res.json(await readDay(date));
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// 한 주(7일)를 한 번에 로드해 라운드트립을 줄인다.
app.get("/api/week/:start", async (req, res) => {
  const { start } = req.params;
  if (!DATE_RE.test(start)) return res.status(400).json({ error: "bad date" });
  try {
    const base = new Date(`${start}T00:00:00`);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      days.push(await readDay(isoDate(d)));
    }
    res.json({ start, days });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.put("/api/day/:date", async (req, res) => {
  const { date } = req.params;
  if (!DATE_RE.test(date)) return res.status(400).json({ error: "bad date" });
  try {
    const { tasks, blocks, retro } = req.body || {};
    res.json(await writeDay(date, { tasks, blocks, retro }));
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

function isoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

app.listen(PORT, () => {
  console.log(`TimeBox → http://localhost:${PORT}`);
  console.log(`데이터: ${DATA_DIR}`);
});
