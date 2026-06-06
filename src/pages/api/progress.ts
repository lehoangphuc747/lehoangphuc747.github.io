import type { APIRoute } from "astro";
import { createAuth } from "../../lib/auth";
import { drizzle } from "drizzle-orm/d1";
import { readingProgress } from "../../lib/schema";
import { eq, and } from "drizzle-orm";

export const prerender = false;

async function getUserId(ctx: Parameters<APIRoute>[0]): Promise<string | null> {
  const auth = createAuth(ctx.locals.runtime.env, ctx.request.url);
  const session = await auth.api.getSession({
    headers: ctx.request.headers,
  });
  return session?.user?.id ?? null;
}

// GET /api/progress?slug=xxx  -> get progress for one article
// GET /api/progress/all       -> get all progress for user
export const GET: APIRoute = async (ctx) => {
  const userId = await getUserId(ctx);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = drizzle(ctx.locals.runtime.env.phucphatphap_auth);

  const url = new URL(ctx.request.url);

  // GET /api/progress?all=true
  if (url.searchParams.get("all") === "true") {
    const rows = await db
      .select()
      .from(readingProgress)
      .where(eq(readingProgress.userId, userId));
    return new Response(JSON.stringify(rows), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // GET /api/progress?slug=xxx
  const slug = url.searchParams.get("slug");
  if (!slug) {
    return new Response(JSON.stringify({ error: "slug required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const row = await db
    .select()
    .from(readingProgress)
    .where(and(eq(readingProgress.userId, userId), eq(readingProgress.slug, slug)))
    .get();

  return new Response(JSON.stringify(row ?? { percent: 0 }), {
    headers: { "Content-Type": "application/json" },
  });
};

// POST /api/progress  body: { slug, percent }
export const POST: APIRoute = async (ctx) => {
  const userId = await getUserId(ctx);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await ctx.request.json();
  const { slug, percent } = body;

  if (!slug || typeof percent !== "number") {
    return new Response(JSON.stringify({ error: "slug and percent required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const clampedPercent = Math.min(100, Math.max(0, Math.round(percent)));
  const now = new Date();
  const id = `${userId}-${slug}`;

  const db = drizzle(ctx.locals.runtime.env.phucphatphap_auth);

  const existing = await db
    .select()
    .from(readingProgress)
    .where(and(eq(readingProgress.userId, userId), eq(readingProgress.slug, slug)))
    .get();

  if (existing) {
    await db
      .update(readingProgress)
      .set({ percent: clampedPercent, updatedAt: now })
      .where(eq(readingProgress.id, id));
  } else {
    await db.insert(readingProgress).values({
      id,
      userId,
      slug,
      percent: clampedPercent,
      updatedAt: now,
    });
  }

  return new Response(JSON.stringify({ success: true, percent: clampedPercent }), {
    headers: { "Content-Type": "application/json" },
  });
};
