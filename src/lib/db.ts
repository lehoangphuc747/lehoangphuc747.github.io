// SQLite chung cho mọi cổng dev (một nhà, mở cửa nào cũng thấy).
// ponytail: node:sqlite chỉ chạy ở dev/local một máy. Deploy Cloudflare thì đổi sang D1.
// ponytail: read-modify-write — 2 tab ghi cùng lúc thì tab sau đè tab trước, một người dùng nên chấp nhận.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

mkdirSync(join(process.cwd(), "data"), { recursive: true });
const db = new DatabaseSync(join(process.cwd(), "data", "phucphatphap.db"));
db.exec("CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)");

export function kvGetAll(): Record<string, string> {
  const rows = db.prepare("SELECT key, value FROM kv").all() as { key: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function kvSet(key: string, value: string): void {
  db
    .prepare("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value);
}
