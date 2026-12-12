"use client";

import { useEffect } from "react";

export function GoogleSignInButton() {
  useEffect(() => {
    // Check if better-auth is initialized and Google provider is available
    const checkGoogleAuth = () => {
      // This will be handled by Better Auth's nextAppRouter plugin
      // The actual sign-in happens via the auth provider
      const googleBtn = document.getElementById("google-signin-btn");
      if (googleBtn) {
        googleBtn.addEventListener("click", (e: Event) => {
          e.preventDefault();
          // Better Auth handles the OAuth flow via /auth/sign-in
          // This button triggers the Better Auth sign-in route
          window.location.href = "/auth/sign-in";
        });
      }
    };

    checkGoogleAuth();

    // Also set up Google Identity Services if needed
    const setupGoogleIdentity = () => {
      if (typeof window !== "undefined" && "gapi" in window) {
        // Google Identity API is already loaded
        return;
      }

      // Load Google Identity script
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);

      script.onload = () => {
        (window as any).gapi.load("identity2", () => {
          (window as any).gapi.identity.initialize({
            client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
            callback: (resp: any) => {
              if (resp) {
                (window as any).gapi.identity.getAuthResponse();
              }
            },
          });
        });
      };
    };

    setupGoogleIdentity();
  }, []);

  return (
    <button
      id="google-signin-btn"
      style={{
        padding: "10px 20px",
        background: "#4285f4",
        color: "white",
        border: "none",
        borderRadius: "4px",
        cursor: "pointer",
        fontSize: "14px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      Sign in with Google
    </button>
  );
}