(() => {
  "use strict";
  const SUPABASE_URL = "https://kghjfmjesteazykhiglw.supabase.co";
  const SUPABASE_KEY = "sb_publishable_n01zSwKj_t9zixvHsKV2IA_lv6FZ_3I";
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const button = document.getElementById("google-login");
  const label = document.getElementById("google-label");
  const errorBox = document.getElementById("login-error");

  function safeNext() {
    const value = new URLSearchParams(location.search).get("next") || "/";
    if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
    return value;
  }

  async function initialise() {
    const { data, error } = await client.auth.getSession();
    if (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
    }
    if (data.session) {
      location.replace(safeNext());
      return;
    }
    button.disabled = false;
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    label.textContent = "Connecting to Google…";
    errorBox.hidden = true;
    const redirectTo = new URL(safeNext(), location.origin).toString();
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } }
    });
    if (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
      button.disabled = false;
      label.textContent = "Continue with Google";
    }
  });

  initialise().catch((error) => {
    errorBox.textContent = error.message || "Could not check your sign-in status.";
    errorBox.hidden = false;
  });
})();
