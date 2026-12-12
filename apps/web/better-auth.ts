import { betterAuth } from "better-auth";
import { nextAppRouter } from "better-auth/next-app-router";
import { z } from "zod";

export const auth = betterAuth({
  appName: "VeriFeed",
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
  plugins: [nextAppRouter()],
  redirectSignIn: "/",
  redirectSignUp: "/sign-up",
  verification: {
    enabled: false,
  },
  session: {
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
    },
  },
  user: {
    additionalFields: {
      name: { type: "string", required: false },
      image: { type: "string", required: false },
    },
  },
  hooks: {
    async afterSignIn([{ user }]) {
      // Redirect or do things after sign in
    },
    async afterSignUp([{ user }]) {
      // Welcome the user
    },
  },
});

// Export types for use in components
export type {
  Session,
  User,
  BetterAuth,
} from "better-auth";