import type { APIRoute } from "astro";
import { createAuth } from "../../../lib/auth";

export const prerender = false;

export const ALL: APIRoute = async (ctx) => {
  const env = ctx.locals.runtime?.env;
  if (!env || !env.phucphatphap_auth) {
    return new Response(
      JSON.stringify({
        error: "Database binding 'phucphatphap_auth' is missing. Please configure it in your Cloudflare Pages dashboard under Settings -> Functions -> D1 database bindings."
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const auth = createAuth(env, ctx.request.url);
    return await auth.handler(ctx.request);
  } catch (err: any) {
    return new Response(
      JSON.stringify({
        error: "Internal Server Error during auth handler initialization",
        message: err?.message || String(err)
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
