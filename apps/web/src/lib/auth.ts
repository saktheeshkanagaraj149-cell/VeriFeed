import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";

export const auth = betterAuth({
  appName: "VeriFeed",
  secret:
    process.env.BETTER_AUTH_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    "verifeed-dev-only-secret-change-in-production",
  baseURL: process.env.BETTER_AUTH_URL || {
    allowedHosts: ["localhost:3000", "veri-feed.vercel.app", "*.vercel.app"],
    fallback: "http://localhost:3000",
    protocol: "auto",
  },
  trustedOrigins: [
    "http://localhost:3000",
    "https://veri-feed.vercel.app",
    "https://*.vercel.app",
  ],
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60 * 24 * 7,
      strategy: "jwe",
      refreshCache: true,
    },
  },
  account: {
    storeStateStrategy: "cookie",
    storeAccountCookie: true,
  },
  user: {
    additionalFields: {
      name: { type: "string", required: false },
      image: { type: "string", required: false },
    },
  },
  plugins: [nextCookies()],
});

export type { Session, User } from "better-auth";
