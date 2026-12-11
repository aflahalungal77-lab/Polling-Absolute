(() => {
  "use strict";

  const SUPABASE_URL = "https://kghjfmjesteazykhiglw.supabase.co";
  // Public publishable key only. Never put a service_role key in browser code.
  const SUPABASE_KEY = "sb_publishable_n01zSwKj_t9zixvHsKV2IA_lv6FZ_3I";
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  const $ = (selector) => document.querySelector(selector);
  const pollList = $("#poll-list");
  const pollPanel = $("#poll-panel");
  const notice = $("#notice");
  const errorBox = $("#error");
  const accountArea = $("#account-area");
  let currentUser = null;
  let selectedOptionId = "";
  let currentPoll = null;
  let busy = false;

  $("#year").textContent = new Date().getFullYear();

  function showNotice(message) {
    notice.textContent = message;
    notice.hidden = !message;
    errorBox.hidden = true;
  }
  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = !message;
    notice.hidden = true;
  }
  function clearMessages() {
    notice.hidden = true;
    errorBox.hidden = true;
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function renderAccount() {
    if (!currentUser) {
      accountArea.innerHTML = '<span class="account-email">Not signed in</span>';
      return;
    }
    accountArea.innerHTML = '<span class="account-email" title="' + escapeHtml(currentUser.email || "") + '">' +
      escapeHtml(currentUser.email || "Signed in") +
      '</span><button class="small-button" id="sign-out" type="button">Sign out</button>';
    $("#sign-out").addEventListener("click", signOut);
  }

  async function loadPollCards() {
    pollList.innerHTML = '<div class="loading-card"><span class="spinner"></span><span>Loading available polls…</span></div>';
    const { data, error } = await client.from("polls")
      .select("id,slug,title,description,status,starts_at,ends_at")
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (error) {
      pollList.innerHTML = '<div class="empty-card">We could not load polls. Please refresh and try again.</div>';
      showError(error.message);
      $("#poll-count").textContent = "Unavailable";
      return;
    }

    $("#poll-count").textContent = (data || []).length + ((data || []).length === 1 ? " poll" : " polls");
    if (!data || data.length === 0) {
      pollList.innerHTML = '<div class="empty-card">No polls are open right now. Please check back soon.</div>';
      return;
    }

    pollList.innerHTML = data.map((poll, index) => `
      <button class="poll-card" type="button" data-poll-slug="${escapeHtml(poll.slug)}">
        <span class="poll-number">POLL ${String(index + 1).padStart(2, "0")}</span>
        <h3>${escapeHtml(poll.title)}</h3>
        <span class="poll-open"><span>Open poll</span><span aria-hidden="true">↗</span></span>
      </button>`).join("");

    pollList.querySelectorAll("[data-poll-slug]").forEach((button) => {
      button.addEventListener("click", () => openPoll(button.dataset.pollSlug));
    });
  }

  function closePollPanel() {
    pollPanel.hidden = true;
    pollPanel.innerHTML = "";
    currentPoll = null;
    selectedOptionId = "";
    const url = new URL(window.location.href);
    url.searchParams.delete("poll");
    history.replaceState({}, "", url.pathname + url.search + url.hash);
  }

  async function openPoll(slug) {
    if (!slug) return;
    if (!currentUser) {
      const next = "/?poll=" + encodeURIComponent(slug);
      location.href = "/login?next=" + encodeURIComponent(next);
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("poll", slug);
    history.replaceState({}, "", url.pathname + url.search + url.hash);
    await loadPoll(slug);
  }

  async function loadPoll(slug) {
    clearMessages();
    pollPanel.hidden = false;
    pollPanel.innerHTML = '<div class="loading-card"><span class="spinner"></span><span>Loading this poll…</span></div>';
    pollPanel.scrollIntoView({ behavior: "smooth", block: "start" });

    const { data: poll, error: pollError } = await client.from("polls")
      .select("id,slug,title,description,status,starts_at,ends_at")
      .eq("slug", slug).eq("status", "published").maybeSingle();

    if (pollError) {
      pollPanel.hidden = true;
      showError(pollError.message);
      return;
    }
    if (!poll) {
      pollPanel.hidden = true;
      showNotice("This poll is not published yet. Please check back later.");
      return;
    }

    currentPoll = poll;
    selectedOptionId = "";
    const [{ data: options, error: optionsError }, { data: voted, error: votedError }] = await Promise.all([
      client.from("poll_options").select("id,label,display_order")
        .eq("poll_id", poll.id).order("display_order", { ascending: true }),
      client.rpc("has_user_voted", { p_poll_id: poll.id })
    ]);

    if (optionsError || votedError) {
      showError((optionsError || votedError).message);
      pollPanel.hidden = true;
      return;
    }

    const now = Date.now();
    const notStarted = poll.starts_at && now < new Date(poll.starts_at).getTime();
    const ended = poll.ends_at && now >= new Date(poll.ends_at).getTime();
    const alreadyVoted = Boolean(voted);

    renderPollPanel(poll, options || [], { notStarted, ended, alreadyVoted });
    if (ended || alreadyVoted) await loadResults(poll.id);
  }

  function renderPollPanel(poll, options, state) {
    const description = poll.description ? '<p class="panel-description">' + escapeHtml(poll.description) + '</p>' : "";
    let body = "";

    if (state.notStarted) {
      body = '<p class="panel-message">Voting has not started yet.</p>';
    } else if (state.ended) {
      body = '<p class="panel-message">Voting is closed. Here are the results.</p><div id="results" class="results-box"></div>';
    } else if (state.alreadyVoted) {
      body = '<p class="panel-message">Your vote has already been recorded. Thank you for taking part.</p><div id="results" class="results-box"></div>';
    } else if (!options.length) {
      body = '<p class="panel-message">No options have been added to this poll yet. Please check back later.</p>';
    } else {
      body = '<form id="vote-form"><div class="option-list">' + options.map((option) =>
        '<label class="option-choice"><input type="radio" name="poll-option" value="' + escapeHtml(option.id) + '"><span>' +
        escapeHtml(option.label) + '</span></label>').join("") +
        '</div><button id="submit-vote" class="primary-button" type="submit" disabled>Submit my vote</button></form>';
    }

    pollPanel.innerHTML = '<div class="panel-top"><div><span class="panel-label">SELECTED POLL</span><h2>' +
      escapeHtml(poll.title) + '</h2>' + description + '</div><button class="close-panel" id="close-panel" type="button" aria-label="Close poll">×</button></div>' + body;

    $("#close-panel").addEventListener("click", closePollPanel);
    const form = $("#vote-form");
    if (form) {
      form.querySelectorAll('input[name="poll-option"]').forEach((input) => {
        input.addEventListener("change", () => {
          selectedOptionId = input.value;
          $("#submit-vote").disabled = !selectedOptionId || busy;
        });
      });
      form.addEventListener("submit", submitVote);
    }
  }

  async function submitVote(event) {
    event.preventDefault();
    if (busy || !currentPoll || !selectedOptionId) return;
    busy = true;
    const button = $("#submit-vote");
    button.disabled = true;
    button.textContent = "Submitting…";
    const { error } = await client.rpc("submit_vote", {
      p_poll_id: currentPoll.id,
      p_option_id: selectedOptionId
    });
    busy = false;

    if (error) {
      button.disabled = false;
      button.textContent = "Submit my vote";
      showError(error.message);
      return;
    }

    renderPollPanel(currentPoll, [], { alreadyVoted: true });
    const message = document.createElement("p");
    message.className = "panel-message";
    message.textContent = "Your vote has been recorded successfully.";
    pollPanel.insertBefore(message, $("#results"));
    await loadResults(currentPoll.id);
  }

  async function loadResults(pollId) {
    const target = $("#results");
    if (!target) return;
    target.innerHTML = '<span class="spinner"></span> Loading results…';
    const { data, error } = await client.rpc("get_poll_results", { p_poll_id: pollId });
    if (error) {
      target.textContent = "Results could not be loaded: " + error.message;
      return;
    }
    const rows = data || [];
    if (!rows.length) {
      target.innerHTML = "<h3>Results</h3><p>No votes have been recorded yet.</p>";
      return;
    }
    const total = Number(rows[0].total_votes || 0);
    target.innerHTML = '<h3>Poll results · ' + total + ' vote' + (total === 1 ? "" : "s") + '</h3>' +
      rows.map((row) => {
        const count = Number(row.vote_count || 0);
        const percent = total ? Math.round(count / total * 100) : 0;
        return '<div class="result-row"><span>' + escapeHtml(row.option_label) + '</span><strong>' +
          count + ' · ' + percent + '%</strong><div class="result-track"><div class="result-fill" style="width:' +
          percent + '%"></div></div></div>';
      }).join("");
  }

  async function signOut() {
    const { error } = await client.auth.signOut();
    if (error) {
      showError(error.message);
      return;
    }
    currentUser = null;
    renderAccount();
    closePollPanel();
    showNotice("You have signed out.");
  }

  async function initialise() {
    const { data, error } = await client.auth.getSession();
    if (error) showError(error.message);
    currentUser = data.session ? data.session.user : null;
    renderAccount();
    await loadPollCards();

    const slug = new URLSearchParams(location.search).get("poll");
    if (slug && currentUser) await loadPoll(slug);
    else if (slug && !currentUser) location.href = "/login?next=" + encodeURIComponent("/?poll=" + slug);
  }

  client.auth.onAuthStateChange((_event, session) => {
    currentUser = session ? session.user : null;
    renderAccount();
  });

  initialise().catch((error) => showError(error.message || "Something went wrong."));
})();
