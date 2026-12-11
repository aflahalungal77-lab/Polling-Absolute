"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";

function getSafeNext() {
  const value = new URLSearchParams(window.location.search).get("next");
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export default function LoginPage() {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const supabase = useMemo(() => {
    try { return getSupabase(); } catch { return null; }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setReady(true);
      setError("Supabase is not configured. Please contact the site administrator.");
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      if (data.session) window.location.replace(getSafeNext());
      setReady(true);
    });
    return () => { active = false; };
  }, [supabase]);

  async function continueWithGoogle() {
    if (!supabase || loading) return;
    setLoading(true);
    setError("");
    const redirectTo = new URL(getSafeNext(), window.location.origin).toString();
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } }
    });
    if (authError) {
      setError(authError.message);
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
          Sign in securely with Google to continue to your selected poll and cast your vote.
        </p>
        <button className="google-login" type="button"
          disabled={!ready || loading || !supabase}
          onClick={() => void continueWithGoogle()}>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.93c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.4 37.98 46.98 31.94 46.98 24.55z"/>
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.14 1.45-4.89 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19z"/>
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
          </svg>
          {loading ? "Connecting to Google…" : "Continue with Google"}
        </button>
        {!ready && <p className="login-footnote">Checking your sign-in status…</p>}
        {error && <p className="login-error" role="alert">{error}</p>}
        <p className="login-footnote">
          Your account protects polls from duplicate votes. Individual votes are never shown publicly.
        </p>
      </section>
      <a className="login-footer" href="/">← Back to all polls</a>
    </main>
  );
}
