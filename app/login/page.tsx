"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function continueWithGoogle() {
    setLoading(true);
    setError("");
    try {
      const supabase = getSupabase();
      const next = searchParams.get("next");
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      callbackUrl.searchParams.set("next", safeNext);

      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl.toString(), queryParams: { prompt: "select_account" } }
      });

      if (authError) throw authError;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google sign-in could not be started.");
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-mark" aria-hidden="true">P</div>
        <p className="login-eyebrow">POLLING ABSOLUTE</p>
        <h1>One voice.<br /><span>One vote.</span></h1>
        <p className="login-description">
          Sign in securely to take part in polls and make your choice count.
        </p>
        <button className="google-login" type="button" onClick={continueWithGoogle} disabled={loading}>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/>
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.91c-.58 2.96-2.25 5.47-4.73 7.16l7.64 5.93c4.46-4.12 7.16-10.2 7.16-17.56Z"/>
            <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.75-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.89l-7.64-5.93c-2.12 1.42-4.83 2.27-8.27 2.27-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/>
          </svg>
          {loading ? "Connecting to Google…" : "Continue with Google"}
        </button>
        {error && <p className="login-error" role="alert">{error}</p>}
        {searchParams.get("error") === "oauth_callback_failed" && (
          <p className="login-error" role="alert">Sign-in could not be completed. Please try again.</p>
        )}
        <p className="login-footnote">By continuing, you agree to use each poll fairly. One account can vote once per poll.</p>
      </section>
      <footer className="login-footer">A simple, secure space for community opinions.</footer>
    </main>
  );
}
