import type { APIRoute } from "astro";
import { createAuth } from "../../lib/auth";
import { drizzle } from "drizzle-orm/d1";
import { bookmarks } from "../../lib/schema";
import { eq, and } from "drizzle-orm";

export const prerender = false;

async function getUserId(ctx: Parameters<APIRoute>[0]): Promise<string | null> {
  const auth = createAuth(ctx.locals.runtime.env, ctx.request.url);
  const session = await auth.api.getSession({
    headers: ctx.request.headers,
  });
  return session?.user?.id ?? null;
}

// GET /api/bookmarks?type=read-later       → list bookmarks
// GET /api/bookmarks/check?slug=x&type=y   → check if bookmarked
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

  // Check if bookmarked
  const checkSlug = url.searchParams.get("slug");
  const checkType = url.searchParams.get("type");
  if (checkSlug && checkType) {
    const row = await db
      .select()
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, userId),
          eq(bookmarks.slug, checkSlug),
          eq(bookmarks.type, checkType)
        )
      )
      .get();
    return new Response(JSON.stringify({ bookmarked: !!row }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // List bookmarks
  const type = url.searchParams.get("type");
  if (!type) {
    return new Response(JSON.stringify({ error: "type required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rows = await db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.type, type)))
    .all();

  return new Response(JSON.stringify(rows), {
    headers: { "Content-Type": "application/json" },
  });
};

// POST /api/bookmarks   body: { slug, type }
export const POST: APIRoute = async (ctx) => {
  const userId = await getUserId(ctx);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await ctx.request.json();
  const { slug, type } = body;

  if (!slug || !type) {
    return new Response(JSON.stringify({ error: "slug and type required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = drizzle(ctx.locals.runtime.env.phucphatphap_auth);
  const id = `${userId}-${type}-${slug}`;

  // Check if already exists
  const existing = await db
    .select()
    .from(bookmarks)
    .where(
      and(
        eq(bookmarks.userId, userId),
        eq(bookmarks.slug, slug),
        eq(bookmarks.type, type)
      )
    )
    .get();

  if (existing) {
    return new Response(JSON.stringify({ success: true, action: "already_exists" }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  await db.insert(bookmarks).values({
    id,
    userId,
    slug,
    type,
    createdAt: new Date(),
  });

  return new Response(JSON.stringify({ success: true, action: "added" }), {
    headers: { "Content-Type": "application/json" },
  });
};

// DELETE /api/bookmarks   body: { slug, type }
export const DELETE: APIRoute = async (ctx) => {
  const userId = await getUserId(ctx);
  if (!userId) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const body = await ctx.request.json();
  const { slug, type } = body;

  if (!slug || !type) {
    return new Response(JSON.stringify({ error: "slug and type required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const db = drizzle(ctx.locals.runtime.env.phucphatphap_auth);

  await db
    .delete(bookmarks)
    .where(
      and(
        eq(bookmarks.userId, userId),
        eq(bookmarks.slug, slug),
        eq(bookmarks.type, type)
      )
    );

  return new Response(JSON.stringify({ success: true, action: "removed" }), {
    headers: { "Content-Type": "application/json" },
  });
};
