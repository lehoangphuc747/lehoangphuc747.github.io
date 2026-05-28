import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function createAuth(env: Env) {
  const db = drizzle(env.phucphatphap_auth, { schema });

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
    baseURL: env.BETTER_AUTH_URL || "http://localhost:4323",
    trustedOrigins: ["http://localhost:4323"],
    secret: env.BETTER_AUTH_SECRET,
  });
}

export type Auth = ReturnType<typeof createAuth>;
