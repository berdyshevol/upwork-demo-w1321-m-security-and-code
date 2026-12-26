"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PolicyCheckResult } from "@/lib/policyCheck";
import { buildPolicyPrompt } from "@/lib/policyCheck";
import { askWithByok, readByok, type Byok } from "@/lib/llm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const BYOK_HINT = "Choose a provider and paste your API key in Settings to enable live AI.";
const SHARED_MSG = "Answering on the author's shared key, this takes a while. Add your own key in Settings for instant replies.";
const POLL_MS = 2000;
const POLL_LIMIT_MS = 3 * 60 * 1000;

const EXAMPLE = `create policy "members can update documents"
  on public.documents
  for update
  using (auth.uid() is not null);`;

type Ai =
  | { state: "idle" }
  | { state: "byok-running" }
  | { state: "shared-running"; startedAt: number }
  | { state: "done"; text: string; via: string }
  | { state: "hint"; note?: string }
  | { state: "error"; error: string };

type ApiResult = PolicyCheckResult & {
  source: "rules";
  shared: { status: "off" | "rate-limited" } | { status: "queued"; id: string } | { status: "error"; error: string };
};

export function PolicyChecker() {
  const [policy, setPolicy] = useState(EXAMPLE);
  const [result, setResult] = useState<PolicyCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ai, setAi] = useState<Ai>({ state: "idle" });
  const [elapsed, setElapsed] = useState(0);
  const [byok, setByok] = useState<Byok | null>(null);
  const run = useRef(0);

  useEffect(() => setByok(readByok()), []);
  useEffect(() => {
    if (ai.state !== "shared-running") return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - ai.startedAt) / 1000)), 1000);
    return () => clearInterval(t);
  }, [ai]);

  async function pollShared(id: string, runId: number) {
    const startedAt = Date.now();
    setAi({ state: "shared-running", startedAt });
    setElapsed(0);
    while (run.current === runId) {
      if (Date.now() - startedAt > POLL_LIMIT_MS) {
        setAi({ state: "error", error: "The shared AI queue did not answer within 3 minutes. The rule-based analysis above is complete; add your own key in Settings for an instant AI review." });
        return;
      }
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (run.current !== runId) return;
      try {
        const res = await fetch(`/api/check-policy?id=${encodeURIComponent(id)}`, { cache: "no-store" });
        const job = (await res.json()) as { status: string; response?: string; error?: string };
        if (job.status === "running") continue;
        if (job.status === "done") setAi({ state: "done", text: job.response ?? "", via: "author's shared key" });
        else setAi({ state: "error", error: job.error ?? "Shared AI job failed." });
        return;
      } catch {
        /* transient network error: keep polling until the time limit */
      }
    }
  }

  async function onCheck() {
    const runId = ++run.current;
    setError(null);
    setResult(null);
    setAi({ state: "idle" });
    const text = policy.trim();
    if (!text) {
      setError("Paste a CREATE POLICY statement first.");
      return;
    }
    const cfg = readByok();
    setByok(cfg);
    setLoading(true);
    let data: ApiResult;
    try {
      const res = await fetch("/api/check-policy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ policy: text, shared: !cfg }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Analysis failed.");
        return;
      }
      data = json as ApiResult;
    } catch {
      setError("Could not reach the analyzer. Check your connection and try again.");
      return;
    } finally {
      if (run.current === runId) setLoading(false);
    }
    if (run.current !== runId) return;
    setResult(data);
    if (!data.parsed) return;

    if (cfg) {
      setAi({ state: "byok-running" });
      try {
        const out = await askWithByok(cfg, buildPolicyPrompt(text));
        if (run.current === runId) setAi({ state: "done", text: out, via: `your ${cfg.provider} key · ${cfg.model}` });
      } catch (e) {
        if (run.current === runId)
          setAi({ state: "error", error: `Your provider rejected the call: ${(e as Error).message.slice(0, 200)}. The rule-based analysis above still applies.` });
      }
      return;
    }
    const s = data.shared;
    if (s.status === "queued") void pollShared(s.id, runId);
    else if (s.status === "rate-limited")
      setAi({ state: "hint", note: "The shared AI queue is busy (rate-limited). Retry in a minute, or add your own key." });
    else if (s.status === "error") setAi({ state: "hint", note: s.error });
    else setAi({ state: "hint" });
  }

  return (
    <Card id="checker" className="scroll-mt-6">
      <CardHeader>
        <CardTitle>Check a policy</CardTitle>
        <CardDescription>
          Paste a Supabase <code>CREATE POLICY</code>. It is analyzed server-side for missing <code>tenant_id</code> scoping,
          <code> USING</code> vs <code>WITH CHECK</code>, and <code>auth.uid()</code> misuse. Nothing you paste is stored.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <textarea
          data-testid="policy-input"
          aria-label="RLS policy SQL"
          value={policy}
          onChange={(e) => setPolicy(e.target.value)}
          rows={7}
          spellCheck={false}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button data-testid="check-policy" onClick={onCheck} disabled={loading}>
            {loading ? "Analyzing…" : "Analyze policy"}
          </Button>
          <span className="text-xs text-slate-500">
            {byok ? `Live AI review uses your ${byok.provider} key (browser → provider).` : "No key saved: rule-based analysis + shared AI queue when available."}
          </span>
        </div>
        {error && <p data-testid="policy-error" className="text-sm text-red-300">{error}</p>}

        {result && (
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-100">Flagged issues ({result.issues.length})</h3>
                <span data-testid="analysis-source" className="text-xs text-slate-500">deterministic server-side rules</span>
              </div>
              <ul data-testid="policy-issues" className="space-y-2">
                {result.issues.length === 0 && <li className="text-sm text-emerald-300">No rule violations found.</li>}
                {result.issues.map((i) => (
                  <li key={i.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                    <div className="flex items-center gap-2">
                      <Badge tone={i.severity}>{i.severity}</Badge>
                      <span className="text-sm font-medium text-slate-100">{i.title}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{i.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
            {result.rewrittenPolicy && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100">Rewritten policy</h3>
                  <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(result.rewrittenPolicy!)}>Copy</Button>
                </div>
                <pre data-testid="rewritten-policy" className="overflow-x-auto rounded-lg border border-emerald-900/60 bg-slate-950 p-3 text-xs text-emerald-100">
                  {result.rewrittenPolicy}
                </pre>
              </div>
            )}
            <AiPanel ai={ai} elapsed={elapsed} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AiPanel({ ai, elapsed }: { ai: Ai; elapsed: number }) {
  if (ai.state === "idle") return null;
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <h3 className="mb-1 text-sm font-semibold text-slate-100">AI second opinion</h3>
      {ai.state === "byok-running" && <p className="text-xs text-slate-400">Asking your provider…</p>}
      {ai.state === "shared-running" && (
        <p data-testid="shared-progress" className="flex items-center gap-2 text-xs text-amber-200">
          <span className="h-2 w-2 animate-pulse rounded-full bg-amber-300" />
          {SHARED_MSG} ({elapsed}s)
        </p>
      )}
      {ai.state === "done" && (
        <>
          <pre data-testid="ai-review" className="whitespace-pre-wrap text-xs text-slate-200">{ai.text}</pre>
          <p className="mt-2 text-[11px] text-slate-500">via {ai.via}</p>
        </>
      )}
      {ai.state === "error" && <p className="text-xs text-red-300">{ai.error}</p>}
      {ai.state === "hint" && (
        <div className="space-y-1 text-xs text-slate-400">
          {ai.note && <p>{ai.note}</p>}
          <p>
            <Link href="/settings" className="text-emerald-300 underline">{BYOK_HINT}</Link>
          </p>
        </div>
      )}
    </div>
  );
}
