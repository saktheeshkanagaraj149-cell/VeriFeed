import { betterAuth, type BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { IS_BUILD_PHASE, requireEnv } from "@/lib/config";
import { getPoolIfConfigured } from "@/lib/db";

function authSecret(): string {
  // During `next build` route modules are imported without runtime secrets.
  if (IS_BUILD_PHASE && !process.env.BETTER_AUTH_SECRET) return "build-phase-placeholder-not-used-at-runtime";
  return requireEnv("BETTER_AUTH_SECRET");
}

const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const authOptions = {
  appName: "VeriFeed",
  secret: authSecret(),
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  trustedOrigins: ["http://localhost:3000", "https://veri-feed.vercel.app"],
  database: getPoolIfConfigured(),
  // Own table names so the shared database's existing `users` table is never touched.
  user: { modelName: "vf_user" },
  session: {
    modelName: "vf_session",
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  account: { modelName: "vf_account" },
  verification: { modelName: "vf_verification" },
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 10,
  },
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID as string,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        },
      }
    : {},
  plugins: [nextCookies()],
} satisfies BetterAuthOptions;

export const auth = betterAuth(authOptions);

const globalForAuth = globalThis as unknown as { __vfAuthReady?: Promise<void> | null };

/** Creates Better Auth's tables (vf_user, vf_session, ...) on first use. */
export async function ensureAuthReady(): Promise<void> {
  if (!globalForAuth.__vfAuthReady) {
    globalForAuth.__vfAuthReady = (async () => {
      const { getMigrations } = await import("better-auth/db/migration");
      const { runMigrations } = await getMigrations(authOptions);
      await runMigrations();
    })().catch((err) => {
      globalForAuth.__vfAuthReady = null;
      throw err;
    });
  }
  await globalForAuth.__vfAuthReady;
}

export async function getSessionUser(headers: Headers) {
  await ensureAuthReady();
  const session = await auth.api.getSession({ headers });
  return session?.user ?? null;
}

export type { Session, User } from "better-auth";
