"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";

type Poll = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "closed";
  starts_at: string | null;
  ends_at: string | null;
};

type PollOption = {
  id: string;
  label: string;
  display_order: number;
};

type Result = {
  option_id: string;
  option_label: string;
  vote_count: number;
  total_votes: number;
};

const POLL_CARDS = [
  { slug: "washington", title: "Poll a Washington" },
  { slug: "ezhuthachan", title: "Poll a Ezhuthachan" }
];

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [selectedPoll, setSelectedPoll] = useState<Poll | null>(null);
  const [options, setOptions] = useState<PollOption[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [selectedOption, setSelectedOption] = useState("");
  const [hasVoted, setHasVoted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const supabase = useMemo(() => {
    try {
      return getSupabase();
    } catch {
      return null;
    }
  }, []);

  const loadResults = useCallback(async (pollId: string) => {
    if (!supabase) return;
    const { data, error: resultError } = await supabase.rpc("get_poll_results", {
      p_poll_id: pollId
    });
    if (resultError) throw resultError;
    setResults((data ?? []) as Result[]);
  }, [supabase]);

  const loadPoll = useCallback(async (slug: string, currentUser: User | null) => {
    if (!supabase) return;
    setLoading(true);
    setError("");
    setMessage("");
    setOptions([]);
    setResults([]);
    setSelectedOption("");
    setHasVoted(false);

    try {
      const { data: poll, error: pollError } = await supabase
        .from("polls")
        .select("id,slug,title,description,status,starts_at,ends_at")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (pollError) throw pollError;
      if (!poll) {
        setSelectedPoll(null);
        setMessage("This poll is not published yet. Please check back later.");
        return;
      }

      setSelectedPoll(poll as Poll);

      const now = Date.now();
      const notStarted = poll.starts_at && now < new Date(poll.starts_at).getTime();
      const ended = poll.ends_at && now >= new Date(poll.ends_at).getTime();

      const { data: optionRows, error: optionsError } = await supabase
        .from("poll_options")
        .select("id,label,display_order")
        .eq("poll_id", poll.id)
        .order("display_order", { ascending: true });

      if (optionsError) throw optionsError;
      setOptions((optionRows ?? []) as PollOption[]);

      let didVote = false;
      if (currentUser) {
        const { data: voted, error: votedError } = await supabase.rpc("has_user_voted", {
          p_poll_id: poll.id
        });
        if (votedError) throw votedError;
        didVote = Boolean(voted);
        setHasVoted(didVote);
      }

      if (Boolean(ended) || didVote) {
        await loadResults(poll.id);
      }

      if (notStarted) setMessage("Voting has not started yet.");
      else if (ended) setMessage("Voting is closed. Here are the results.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load this poll.");
    } finally {
      setLoading(false);
    }
  }, [supabase, loadResults]);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setUser(data.session?.user ?? null);
        setAuthReady(true);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!authReady || !supabase) return;
    const slug = new URLSearchParams(window.location.search).get("poll");
    if (slug && POLL_CARDS.some((card) => card.slug === slug)) {
      void loadPoll(slug, user);
    }
  }, [authReady, supabase, user, loadPoll]);

  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    setSelectedPoll(null);
    setOptions([]);
    setResults([]);
    setHasVoted(false);
    window.history.replaceState({}, "", "/");
  }

  async function openPoll(slug: string) {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const currentUser = data.session?.user ?? null;
    if (!currentUser) {
      window.location.href = `/login?next=${encodeURIComponent(`/?poll=${slug}`)}`;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("poll", slug);
    window.history.replaceState({}, "", url.toString());
    await loadPoll(slug, currentUser);
  }

  async function submitVote() {
    if (!supabase || !selectedPoll || !selectedOption) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const { error: voteError } = await supabase.rpc("submit_vote", {
        p_poll_id: selectedPoll.id,
        p_option_id: selectedOption
      });
      if (voteError) throw voteError;
      setHasVoted(true);
      setMessage("Your vote has been recorded.");
      await loadResults(selectedPoll.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit your vote.");
    } finally {
      setLoading(false);
    }
  }

  const pollIsClosed = Boolean(
    selectedPoll?.ends_at && Date.now() >= new Date(selectedPoll.ends_at).getTime()
  );
  const pollHasStarted = !selectedPoll?.starts_at ||
    Date.now() >= new Date(selectedPoll.starts_at).getTime();

  if (!supabase) {
    return (
      <main>
        <h1>Polling Absolute</h1>
        <p>Supabase setup is missing.</p>
        <p>Copy <code>.env.example</code> to <code>.env.local</code> and add your Supabase project URL and publishable/anon key.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Polling Absolute</h1>
      <p>Choose a poll, sign in with Google, and cast your vote.</p>

      {authReady && user && (
        <section>
          <p>Signed in as {user.email ?? user.id}</p>
          <button type="button" onClick={signOut}>Sign out</button>
        </section>
      )}

      <hr />
      <h2>Available polls</h2>
      <ul>
        {POLL_CARDS.map((card) => (
          <li key={card.slug}>
            <button type="button" onClick={() => void openPoll(card.slug)}>
              {card.title}
            </button>
          </li>
        ))}
      </ul>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">Error: {error}</p>}
      {loading && <p>Loading…</p>}

      {selectedPoll && (
        <section>
          <hr />
          <h2>{selectedPoll.title}</h2>
          {selectedPoll.description && <p>{selectedPoll.description}</p>}

          {!user && <p>Sign in with Google to vote.</p>}
          {user && !hasVoted && !pollIsClosed && pollHasStarted && (
            <>
              <h3>Select one option</h3>
              {options.length === 0 ? (
                <p>No options have been added to this poll yet.</p>
              ) : (
                <fieldset>
                  <legend>Your vote</legend>
                  {options.map((option) => (
                    <label key={option.id}>
                      <input
                        type="radio"
                        name="poll-option"
                        value={option.id}
                        checked={selectedOption === option.id}
                        onChange={() => setSelectedOption(option.id)}
                      />
                      {option.label}
                    </label>
                  ))}
                </fieldset>
              )}
              <button
                type="button"
                disabled={!selectedOption || loading}
                onClick={() => void submitVote()}
              >
                Submit vote
              </button>
            </>
          )}

          {user && hasVoted && <p>You have already voted in this poll.</p>}

          {(hasVoted || pollIsClosed) && results.length > 0 && (
            <section>
              <h3>Results</h3>
              <p>Total votes: {results[0]?.total_votes ?? 0}</p>
              <ul>
                {results.map((result) => {
                  const total = Number(result.total_votes);
                  const count = Number(result.vote_count);
                  const percent = total ? Math.round((count / total) * 100) : 0;
                  return (
                    <li key={result.option_id}>
                      {result.option_label}: {count} vote(s) ({percent}%)
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </section>
      )}
    </main>
  );
}  async function signOut() {
    if (!supabase) return;
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    setSelectedPoll(null);
    setOptions([]);
    setResults([]);
    setHasVoted(false);
    window.history.replaceState({}, "", "/");
  }

  async function openPoll(slug: string) {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const currentUser = data.session?.user ?? null;
    if (!currentUser) {
      window.location.href = `/login?poll=${encodeURIComponent(slug)}`;
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.set("poll", slug);
    window.history.replaceState({}, "", url.toString());
    await loadPoll(slug, currentUser);
  }

  async function submitVote() {
    if (!supabase || !selectedPoll || !selectedOption) return;
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const { error: voteError } = await supabase.rpc("submit_vote", {
        p_poll_id: selectedPoll.id,
        p_option_id: selectedOption
      });
      if (voteError) throw voteError;
      setHasVoted(true);
      setMessage("Your vote has been recorded.");
      await loadResults(selectedPoll.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit your vote.");
    } finally {
      setLoading(false);
    }
  }

  const pollIsClosed = Boolean(
    selectedPoll?.ends_at && Date.now() >= new Date(selectedPoll.ends_at).getTime()
  );
  const pollHasStarted = !selectedPoll?.starts_at ||
    Date.now() >= new Date(selectedPoll.starts_at).getTime();

  if (!supabase) {
    return (
      <main>
        <h1>Polling Absolute</h1>
        <p>Supabase setup is missing.</p>
        <p>Copy <code>.env.example</code> to <code>.env.local</code> and add your Supabase project URL and publishable/anon key.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Polling Absolute</h1>
      <p>Choose a poll, sign in with Google, and cast your vote.</p>

      {authReady && user && (
        <section>
          <p>Signed in as {user.email ?? user.id}</p>
          <button type="button" onClick={signOut}>Sign out</button>
        </section>
      )}

      <hr />
      <h2>Available polls</h2>
      <ul>
        {POLL_CARDS.map((card) => (
          <li key={card.slug}>
            <button type="button" onClick={() => void openPoll(card.slug)}>
              {card.title}
            </button>
          </li>
        ))}
      </ul>

      {message && <p role="status">{message}</p>}
      {error && <p role="alert">Error: {error}</p>}
      {loading && <p>Loading…</p>}

      {selectedPoll && (
        <section>
          <hr />
          <h2>{selectedPoll.title}</h2>
          {selectedPoll.description && <p>{selectedPoll.description}</p>}

          {!user && <p>Sign in with Google to vote.</p>}
          {user && !hasVoted && !pollIsClosed && pollHasStarted && (
            <>
              <h3>Select one option</h3>
              {options.length === 0 ? (
                <p>No options have been added to this poll yet.</p>
              ) : (
                <fieldset>
                  <legend>Your vote</legend>
                  {options.map((option) => (
                    <label key={option.id}>
                      <input
                        type="radio"
                        name="poll-option"
                        value={option.id}
                        checked={selectedOption === option.id}
                        onChange={() => setSelectedOption(option.id)}
                      />
                      {option.label}
                    </label>
                  ))}
                </fieldset>
              )}
              <button
                type="button"
                disabled={!selectedOption || loading}
                onClick={() => void submitVote()}
              >
                Submit vote
              </button>
            </>
          )}

          {user && hasVoted && <p>You have already voted in this poll.</p>}

          {(hasVoted || pollIsClosed) && results.length > 0 && (
            <section>
              <h3>Results</h3>
              <p>Total votes: {results[0]?.total_votes ?? 0}</p>
              <ul>
                {results.map((result) => {
                  const total = Number(result.total_votes);
                  const count = Number(result.vote_count);
                  const percent = total ? Math.round((count / total) * 100) : 0;
                  return (
                    <li key={result.option_id}>
                      {result.option_label}: {count} vote(s) ({percent}%)
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </section>
      )}
    </main>
  );
}
