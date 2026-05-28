/// <reference types="astro/client" />

interface Env {
  phucphatphap_auth: D1Database;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL?: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

declare namespace App {
  interface Locals {
    runtime: { env: Env };
    session: import("better-auth").Session | null;
  }
}
