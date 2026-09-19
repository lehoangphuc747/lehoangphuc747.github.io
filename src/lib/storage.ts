// Client-side storage helpers (localStorage).
// Dùng cho bookmark (favorite/read-later/bookmark) và reading progress.
// Chỉ chạy được trong browser — import từ <script> client của Astro.

const BM_PREFIX = "phucphatphap:bookmark:";
const PROGRESS_KEY = "phucphatphap:progress";

function safeGet(key: string): any {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeSet(key: string, value: any) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota/serialization error — bỏ qua, không làm chết trang
  }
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