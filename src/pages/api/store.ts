import type { APIRoute } from "astro";
import { kvGetAll, kvSet } from "../../lib/db";

export const prerender = false;

// Chỉ nhận key của site; value JSON ≤ 2MB.
function bad(msg: string): Response {
  return Response.json({ ok: false, error: msg }, { status: 400 });
}

export const GET: APIRoute = () => Response.json(kvGetAll());

export const PUT: APIRoute = async ({ request }) => {
  let b: any;
  try {
    b = await request.json();
  } catch {
    return bad("json?");
  }
  if (!b || typeof b.key !== "string" || !b.key.startsWith("phucphatphap:") || b.key.length > 80) {
    return bad("key?");
  }
  if (typeof b.value !== "string" || b.value.length > 2_000_000) return bad("value?");
  try {
    JSON.parse(b.value);
  } catch {
    return bad("value-json?");
  }
  kvSet(b.key, b.value);
  return Response.json({ ok: true });
};

export const POST: APIRoute = async ({ request }) => {
  let b: any;
  try {
    b = await request.json();
  } catch {
    return bad("json?");
  }
  if (!b || typeof b.key !== "string" || !b.key.startsWith("phucphatphap:") || b.key.length > 80) {
    return bad("key?");
  }
  const cur = kvGetAll()[b.key];
  let list: any[] = [];
  if (cur !== undefined) {
    try {
      const p = JSON.parse(cur);
      if (Array.isArray(p)) list = p;
    } catch {
      return bad("server-value?");
    }
  }
  if (b.op === "append") {
    if (!b.entry || typeof b.entry !== "object") return bad("entry?");
    list.push(b.entry);
    if (typeof b.cap === "number" && b.cap > 0) list = list.slice(-Math.floor(b.cap));
  } else if (b.op === "remove") {
    if (typeof b.t !== "string") return bad("t?");
    list = list.filter((e) => !e || e.t !== b.t);
  } else if (b.op === "clear") {
    list = [];
  } else if (b.op === "merge") {
    // Gộp dữ liệu cũ từ localStorage (chạy mỗi lần tải trang, dedupe nên gọi lại vô hại).
    if (!Array.isArray(b.entries)) return bad("entries?");
    const seen = new Set(list.map((e) => JSON.stringify(e)));
    for (const e of b.entries) {
      const s = JSON.stringify(e);
      if (!seen.has(s)) {
        seen.add(s);
        list.push(e);
      }
    }
  } else {
    return bad("op?");
  }
  const out = JSON.stringify(list);
  if (out.length > 2_000_000) return bad("day?");
  kvSet(b.key, out);
  return Response.json({ ok: true, n: list.length });
};
