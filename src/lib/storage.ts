// Client storage — SQLite trên server (một nhà, mở cửa nào cũng thấy).
// API giữ nguyên chữ ký sync: đọc từ cache, ghi cache + đẩy server (keepalive để không mất khi tắt tab).
// Trang nào dùng cũng `await storeReady()` một lần ở đầu <script>.
// Lần đầu chạy sẽ gộp dữ liệu cũ còn kẹt trong localStorage lên server (dedupe, gọi lại vô hại).

let cache: Record<string, any> = {};
let hydrating: Promise<void> | null = null;

const BM_PREFIX = "phucphatphap:bookmark:";
const PROGRESS_KEY = "phucphatphap:progress";

/** Đợi cache nạp xong từ server (kèm gộp dữ liệu localStorage cũ). */
export function storeReady(): Promise<void> {
  if (!hydrating) hydrating = hydrate();
  return hydrating;
}

function push(op: object): void {
  storeReady().then(() =>
    fetch("/api/store", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(op),
      keepalive: true,
    })
      .then((r) => {
        if (!r.ok) console.warn("[store] ghi lỗi", r.status);
      })
      .catch((e) => console.warn("[store] không ghi được", e)),
  );
}

async function hydrate(): Promise<void> {
  let server: Record<string, any> = {};
  try {
    const r = await fetch("/api/store");
    if (!r.ok) throw new Error("GET " + r.status);
    const raw = (await r.json()) as Record<string, string>;
    for (const [k, v] of Object.entries(raw)) {
      try {
        server[k] = JSON.parse(v);
      } catch {
        /* record hỏng — bỏ */
      }
    }
  } catch (e) {
    console.warn("[store] không tải được, dùng trống", e);
  }
  // Gộp dữ liệu cũ trong localStorage lên server một lần.
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("phucphatphap:")) continue;
      const raw = localStorage.getItem(k);
      if (raw == null) continue;
      let parsed: any;
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }
      if (Array.isArray(parsed)) {
        pushMerge(k, parsed);
        const base = Array.isArray(server[k]) ? server[k] : [];
        server[k] = [...base, ...parsed].filter(
          (e, idx, arr) => arr.findIndex((x) => JSON.stringify(x) === JSON.stringify(e)) === idx,
        );
      } else {
        if (server[k] === undefined) {
          server[k] = parsed;
          pushPutDirect(k, raw);
        }
      }
    }
  } catch {
    /* localStorage khóa — bỏ qua */
  }
  cache = server;
}

function pushMerge(key: string, entries: any[]): void {
  storeReady().then(() =>
    fetch("/api/store", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ op: "merge", key, entries }),
      keepalive: true,
    }).catch((e) => console.warn("[store] không gộp được", e)),
  );
}

function pushPutDirect(key: string, raw: string): void {
  storeReady().then(() =>
    fetch("/api/store", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key, value: raw }),
      keepalive: true,
    }).catch((e) => console.warn("[store] không đẩy được", e)),
  );
}

function safeGet(key: string): any {
  return key in cache ? cache[key] : null;
}

function safeSet(key: string, value: any) {
  cache[key] = value;
  pushPutDirect(key, JSON.stringify(value));
}

/** Danh sách slug đã bookmark theo type (favorite | read-later | bookmark). */
export function getBookmarks(type: string): string[] {
  const list = safeGet(`${BM_PREFIX}${type}`);
  return Array.isArray(list) ? list.filter((s) => typeof s === "string") : [];
}

/** Kiểm tra một slug có được bookmark theo type hay không. */
export function isBookmarked(slug: string, type: string): boolean {
  return getBookmarks(type).includes(slug);
}

/** Bật/tắt bookmark. Trả về trạng thái MỚI (true = đã bookmark). */
export function toggleBookmark(slug: string, type: string): boolean {
  const list = getBookmarks(type);
  const idx = list.indexOf(slug);
  let active: boolean;
  if (idx >= 0) {
    list.splice(idx, 1);
    active = false;
  } else {
    list.push(slug);
    active = true;
  }
  safeSet(`${BM_PREFIX}${type}`, list);
  return active;
}

/** Xoá một slug khỏi bookmark (không trả state). */
export function removeBookmark(slug: string, type: string) {
  const list = getBookmarks(type).filter((s) => s !== slug);
  safeSet(`${BM_PREFIX}${type}`, list);
}

/** % đọc đã lưu theo slug. */
export function getProgress(slug: string): number {
  const map = safeGet(PROGRESS_KEY);
  if (!map || typeof map !== "object") return 0;
  const v = Number(map[slug]);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** Lưu % đọc theo slug. */
export function setProgress(slug: string, percent: number) {
  const p = Math.min(100, Math.max(0, Math.round(percent)));
  const map = safeGet(PROGRESS_KEY) || {};
  map[slug] = p;
  safeSet(PROGRESS_KEY, map);
}

/** Tất cả progress dạng { slug, percent } (để render badge / tiếp tục đọc). */
export function getAllProgress(): { slug: string; percent: number }[] {
  const map = safeGet(PROGRESS_KEY);
  if (!map || typeof map !== "object") return [];
  return Object.entries(map)
    .filter(([k, v]) => typeof k === "string" && Number(v) > 0)
    .map(([slug, percent]) => ({ slug, percent: Number(percent) }));
}

// --- Sổ tu tập: log số biến tụng ---

const CHANT_KEY = "phucphatphap:chant-log";

export interface ChantEntry { t: string; n: number; m: string; }

/** Tất cả lượt ghi (cũ → mới). */
export function getChantLogs(): ChantEntry[] {
  const list = safeGet(CHANT_KEY);
  if (!Array.isArray(list)) return [];
  return list.filter(
    (e) => e && typeof e.t === "string" && Number.isFinite(Number(e.n)) && Number(e.n) > 0
  ).map((e) => ({ t: e.t, n: Number(e.n), m: typeof e.m === "string" ? e.m : "dai-bi" }));
}

/** Ghi một lượt tụng. `day` dạng yyyy-mm-dd để ghi bù cho một ngày đã qua (giờ lấy lúc bấm). */
export function addChantLog(n: number, mantra = "dai-bi", day?: string): ChantEntry {
  let t = new Date();
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const [y, m, d] = day.split("-").map(Number);
    t = new Date(y, m - 1, d, t.getHours(), t.getMinutes(), t.getSeconds());
  }
  const entry = { t: t.toISOString(), n: Math.floor(n), m: mantra };
  const list = getChantLogs();
  list.push(entry);
  safeSet(CHANT_KEY, list);
  return entry;
}

/** Xoá một lượt ghi (khi nhập nhầm). */
export function removeChantLog(t: string) {
  safeSet(CHANT_KEY, getChantLogs().filter((e) => e.t !== t));
}

/** Xuất toàn bộ sổ tụng ra file JSON (backup thủ công). */
export function exportChantLogs(): string {
  return JSON.stringify({ app: "phucphatphap-chants", v: 1, logs: getChantLogs() }, null, 2);
}

/** Nhập sổ từ file JSON đã xuất (gộp, bỏ record hỏng/trùng giờ). Trả về số record nhập được. */
export function importChantLogs(json: string): number {
  let data: any;
  try { data = JSON.parse(json); } catch { return 0; }
  const incoming = Array.isArray(data) ? data : data.logs;
  if (!Array.isArray(incoming)) return 0;
  const seen = new Set(getChantLogs().map((e) => e.t));
  let added = 0;
  const list = getChantLogs();
  for (const e of incoming) {
    if (!e || typeof e.t !== "string" || seen.has(e.t)) continue;
    const n = Math.floor(Number(e.n));
    if (!Number.isFinite(n) || n < 1) continue;
    list.push({ t: e.t, n, m: typeof e.m === "string" ? e.m : "dai-bi" });
    seen.add(e.t);
    added += 1;
  }
  if (added) safeSet(CHANT_KEY, list);
  return added;
}

// --- Chuỗi ngày tụng ---

/** Số ngày tụng liên tiếp, đếm lùi từ `today`. Chưa tụng hôm nay thì chuỗi vẫn tính từ hôm qua (hôm qua chưa hết hạn). */
export function chantStreak(dayKeys: Iterable<string>, today: string): number {
  const has = new Set(dayKeys);
  const [y, m, d] = today.split("-").map(Number);
  const cur = new Date(y, m - 1, d);
  if (!has.has(today)) cur.setDate(cur.getDate() - 1);
  const key = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  let n = 0;
  while (has.has(key(cur))) { n += 1; cur.setDate(cur.getDate() - 1); }
  return n;
}

// --- Bản nháp buổi tụng đang bấm dở (đóng trang mở lại vẫn còn) ---

const DRAFT_KEY = "phucphatphap:chant-draft";

/** Số biến đang bấm dở của buổi hiện tại. */
export function getChantDraft(): number {
  const n = Number(safeGet(DRAFT_KEY));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Lưu số biến đang bấm dở. */
export function setChantDraft(n: number) {
  safeSet(DRAFT_KEY, Math.max(0, Math.floor(n)));
}

// --- Danh mục bài tụng (một chỗ duy nhất, dùng cho select + hiển thị log) ---

export const MANTRAS = [
  { key: "dai-bi", label: "Chú Đại Bi" },
  { key: "chuan-de", label: "Chú Chuẩn Đề" },
  { key: "lang-nghiem", label: "Thần chú Lăng Nghiêm" },
  { key: "mani", label: "Om Mani Padme Hum" },
  { key: "a-di-da", label: "Niệm Phật A Di Đà" },
  { key: "khac", label: "Bài khác" },
];

/** Nhãn hiển thị của một bài tụng; key lạ thì trả về chính nó. */
export function mantraLabel(key: string): string {
  return MANTRAS.find((m) => m.key === key)?.label ?? key;
}

// --- Sổ đọc: lịch sử đọc bài (mỗi lần mở trang = một phiên) ---

const READ_KEY = "phucphatphap:read-log";
// shortcut: localStorage giới hạn ~5MB, cắt còn 500 phiên gần nhất; chuyển IndexedDB nếu cần lịch sử dài hơn.
const READ_CAP = 500;

export interface ReadEntry {
  p: string;   // path, ví dụ /bai-viet/ao-nau
  ty: string;  // loại: bai-viet | sach | chuong | media
  ti: string;  // tiêu đề trang lúc đọc
  st: string;  // ISO lúc bắt đầu đọc
  sec: number; // số giây thực sự nhìn trang
  a: number;   // % vị trí đọc thấp nhất
  b: number;   // % vị trí đọc cao nhất
}

/** Toàn bộ phiên đọc (cũ → mới). */
export function getReadLogs(): ReadEntry[] {
  const list = safeGet(READ_KEY);
  if (!Array.isArray(list)) return [];
  return list
    .filter((e) => e && typeof e.p === "string" && typeof e.st === "string")
    .map((e) => ({
      p: e.p,
      ty: typeof e.ty === "string" ? e.ty : "bai-viet",
      ti: typeof e.ti === "string" ? e.ti : e.p,
      st: e.st,
      sec: Math.max(0, Math.floor(Number(e.sec) || 0)),
      a: Math.min(100, Math.max(0, Math.round(Number(e.a) || 0))),
      b: Math.min(100, Math.max(0, Math.round(Number(e.b) || 0))),
    }));
}

/** Ghi một phiên đọc. Trả về entry đã lưu (null nếu không đủ điều kiện). */
export function addReadEntry(e: Omit<ReadEntry, "st"> & { st?: string }): ReadEntry | null {
  if (!e.p || (e.sec ?? 0) < 3) return null;
  const entry: ReadEntry = {
    p: e.p,
    ty: e.ty || "bai-viet",
    ti: (e.ti || e.p).slice(0, 160),
    st: e.st || new Date().toISOString(),
    sec: Math.floor(e.sec),
    a: Math.min(100, Math.max(0, Math.round(e.a))),
    b: Math.min(100, Math.max(0, Math.round(e.b))),
  };
  const list = getReadLogs();
  list.push(entry);
  cache[READ_KEY] = list.slice(-READ_CAP);
  push({ op: "append", key: READ_KEY, entry, cap: READ_CAP });
  return entry;
}

export interface ReadStat {
  p: string; ty: string; ti: string;
  count: number;   // đọc mấy lần
  seconds: number; // tổng thời gian
  last: string;    // lần đọc cuối
  first: string;   // lần đọc đầu
  a: number; b: number; // khoảng đã đọc trải rộng nhất
}

/** Tổng hợp lịch sử đọc theo từng trang, mới đọc nhất lên đầu. */
export function getReadStats(): ReadStat[] {
  const map = new Map<string, ReadStat>();
  for (const e of getReadLogs()) {
    const cur = map.get(e.p);
    if (!cur) {
      map.set(e.p, { p: e.p, ty: e.ty, ti: e.ti, count: 1, seconds: e.sec, last: e.st, first: e.st, a: e.a, b: e.b });
      continue;
    }
    cur.count += 1;
    cur.seconds += e.sec;
    cur.ti = e.ti;
    if (e.st > cur.last) cur.last = e.st;
    if (e.st < cur.first) cur.first = e.st;
    cur.a = Math.min(cur.a, e.a);
    cur.b = Math.max(cur.b, e.b);
  }
  return [...map.values()].sort((x, y) => y.last.localeCompare(x.last));
}

/** Xoá toàn bộ lịch sử đọc. */
export function clearReadLogs() {
  safeSet(READ_KEY, []);
}

// --- Nhật ký (thiện / ác / biết ơn) kiểu công quá cách (Liễu Phàm Tứ Huấn) ---

const DEED_KEY = "phucphatphap:deed-log";

export const DEED_KINDS = [
  { key: "thien", label: "Việc thiện" },
  { key: "ac", label: "Việc ác" },
  { key: "biet-on", label: "Biết ơn" },
];

/** Chuẩn hoá loại việc: lạ → thiện (giữ tương thích record cũ). */
function normKind(k: unknown): string {
  return DEED_KINDS.some((x) => x.key === k) ? (k as string) : "thien";
}

export interface DeedEntry { t: string; k: string; d: string; }

/** Nhãn hiển thị của một loại việc. */
export function deedLabel(key: string): string {
  return DEED_KINDS.find((k) => k.key === key)?.label ?? key;
}

/** Tất cả việc đã ghi (cũ → mới). */
export function getDeedLogs(): DeedEntry[] {
  const list = safeGet(DEED_KEY);
  if (!Array.isArray(list)) return [];
  return list
    .filter((e) => e && typeof e.t === "string" && typeof e.d === "string" && e.d.trim())
    .map((e) => ({ t: e.t, k: normKind(e.k), d: e.d.slice(0, 200) }));
}

/** Ghi một việc. `day` dạng yyyy-mm-dd để ghi bù (giờ lấy lúc bấm). */
export function addDeedLog(kind: string, desc: string, day?: string): DeedEntry | null {
  const d = desc.trim().slice(0, 200);
  if (!d) return null;
  let t = new Date();
  if (day && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    const [y, m, dd] = day.split("-").map(Number);
    t = new Date(y, m - 1, dd, t.getHours(), t.getMinutes(), t.getSeconds());
  }
  const entry = { t: t.toISOString(), k: normKind(kind), d };
  const list = getDeedLogs();
  list.push(entry);
  safeSet(DEED_KEY, list);
  return entry;
}

/** Xoá một dòng đã ghi (khi nhập nhầm). */
export function removeDeedLog(t: string) {
  safeSet(DEED_KEY, getDeedLogs().filter((e) => e.t !== t));
}

/** Xuất toàn bộ nhật ký ra file JSON (backup thủ công, kèm bản phản tư). */
export function exportDeedLogs(): string {
  return JSON.stringify({ app: "phucphatphap-deeds", v: 1, logs: getDeedLogs(), reflects: getAllReflects() }, null, 2);
}

/** Nhập sổ từ file JSON đã xuất (gộp, bỏ record hỏng/trùng giờ). Trả về số record nhập được. */
export function importDeedLogs(json: string): number {
  let data: any;
  try { data = JSON.parse(json); } catch { return 0; }
  const incoming = Array.isArray(data) ? data : data.logs;
  if (!Array.isArray(incoming)) return 0;
  const seen = new Set(getDeedLogs().map((e) => e.t));
  let added = 0;
  const list = getDeedLogs();
  for (const e of incoming) {
    if (!e || typeof e.t !== "string" || seen.has(e.t)) continue;
    const d = typeof e.d === "string" ? e.d.trim().slice(0, 200) : "";
    if (!d) continue;
    list.push({ t: e.t, k: normKind(e.k), d });
    seen.add(e.t);
    added += 1;
  }
  if (added) safeSet(DEED_KEY, list);
  // Bản phản tư đi kèm (không bắt buộc, file cũ không có vẫn nhập được)
  const rin = Array.isArray(data) ? [] : data.reflects;
  if (Array.isArray(rin)) {
    const map = safeGet(REFLECT_KEY) || {};
    for (const r of rin) {
      if (!r || typeof r.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.day)) continue;
      map[r.day] = {
        g: Array.isArray(r.g) ? r.g.filter((s: unknown) => typeof s === "string") : [],
        limit: typeof r.limit === "string" ? r.limit.slice(0, 500) : "",
        lesson: typeof r.lesson === "string" ? r.lesson.slice(0, 500) : "",
      };
      added += 1;
    }
    safeSet(REFLECT_KEY, map);
  }
  return added;
}

// --- Phản tư & Biết ơn cuối ngày (mỗi ngày một bản, 5 phút neo giữ) ---

const REFLECT_KEY = "phucphatphap:reflect-log";

export interface ReflectEntry {
  day: string;   // yyyy-mm-dd
  g: string[];   // điều tích cực / biết ơn (mỗi dòng một điều, không giới hạn)
  limit: string; // hôm nay thấy mình còn yếu/dốt cái gì
  lesson: string;// học được điểm tốt gì từ ai / từ trải nghiệm
}

/** Toàn bộ bản phản tư (cũ → mới). */
export function getAllReflects(): ReflectEntry[] {
  const map = safeGet(REFLECT_KEY);
  if (!map || typeof map !== "object") return [];
  return Object.entries(map)
    .filter(([day, e]: [string, any]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && e && typeof e === "object")
    .map(([day, e]: [string, any]) => ({
      day,
      g: Array.isArray(e.g) ? e.g.filter((s: unknown) => typeof s === "string") : [],
      limit: typeof e.limit === "string" ? e.limit.slice(0, 500) : "",
      lesson: typeof e.lesson === "string" ? e.lesson.slice(0, 500) : "",
    }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Bản phản tư của một ngày (null nếu chưa ghi). */
export function getReflect(day: string): ReflectEntry | null {
  const found = getAllReflects().find((r) => r.day === day);
  return found ?? null;
}

/** Ghi/đè bản phản tư của một ngày. Trả về false nếu trống trơn (không có gì để lưu). */
export function saveReflect(e: ReflectEntry): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.day)) return false;
  const g = e.g.map((s) => s.trim().slice(0, 200)).filter(Boolean);
  const limit = e.limit.trim().slice(0, 500);
  const lesson = e.lesson.trim().slice(0, 500);
  if (!g.length && !limit && !lesson) return false;
  const map = safeGet(REFLECT_KEY) || {};
  map[e.day] = { g, limit, lesson };
  safeSet(REFLECT_KEY, map);
  return true;
}
