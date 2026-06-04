import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function createAuth(env: Env, requestUrl?: string) {
  const db = drizzle(env.phucphatphap_auth, { schema });

  let baseURL = env.BETTER_AUTH_URL;
  let origin = "";

  if (requestUrl) {
    try {
      const parsedUrl = new URL(requestUrl);
      origin = parsedUrl.origin;
      if (!baseURL) {
        baseURL = `${origin}/api/auth`;
      }
    } catch (e) {
      // Ignore parse error
    }
  }

  if (!baseURL) {
    baseURL = "http://localhost:4321/api/auth";
  }

  const trustedOrigins = [
    "http://localhost:4321",
    "http://localhost:4323",
    "https://phucphatphap.pages.dev"
  ];

  if (origin && !trustedOrigins.includes(origin)) {
    trustedOrigins.push(origin);
  }

  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema,
    }),
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // 1 day
    },
    emailAndPassword: {
      enabled: true,
      autoVerify: true,
      password: {
        minLength: 6,
      },
    },
    socialProviders: {
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
      },
    },
    baseURL,
    trustedOrigins,
    secret: env.BETTER_AUTH_SECRET,
  });
}

export type Auth = ReturnType<typeof createAuth>;
