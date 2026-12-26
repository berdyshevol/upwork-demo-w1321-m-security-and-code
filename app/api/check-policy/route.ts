import { NextResponse } from "next/server";
import { buildPolicyPrompt, checkPolicy, MAX_POLICY_CHARS } from "@/lib/policyCheck";

export const dynamic = "force-dynamic";

/**
 * POST { policy, shared?: boolean }
 *  -> deterministic rule analysis, computed per request and never stored,
 *     plus (optionally) a job id on the author's shared LLM queue.
 * GET ?id=123 -> polls that job once. The client drives the polling loop so
 *     no single function invocation waits minutes.
 */
export async function POST(req: Request) {
  let body: { policy?: unknown; shared?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON: { policy: string }" }, { status: 400 });
  }
  const policy = typeof body.policy === "string" ? body.policy.trim() : "";
  if (!policy) return NextResponse.json({ error: "Paste a CREATE POLICY statement first." }, { status: 400 });
  if (policy.length > MAX_POLICY_CHARS) {
    return NextResponse.json({ error: `Policy is too long (max ${MAX_POLICY_CHARS} characters).` }, { status: 413 });
  }

  const result = checkPolicy(policy);
  const base = process.env.DEMO_LLM_URL;
  let shared: { status: "off" } | { status: "queued"; id: string } | { status: "rate-limited" } | { status: "error"; error: string } =
    { status: "off" };

  if (body.shared !== false && base && result.parsed) {
    try {
      const created = await fetch(base, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: buildPolicyPrompt(policy), profile: "simple" }),
        signal: AbortSignal.timeout(15_000),
      });
      if (created.status === 429) shared = { status: "rate-limited" };
      else if (!created.ok) shared = { status: "error", error: `Shared AI queue returned ${created.status}.` };
      else {
        const { id } = (await created.json()) as { id?: number | string };
        shared = id != null ? { status: "queued", id: String(id) } : { status: "error", error: "Shared AI queue gave no job id." };
      }
    } catch {
      shared = { status: "error", error: "Shared AI queue is unreachable right now." };
    }
  }

  return NextResponse.json({ ...result, source: "rules", shared });
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const base = process.env.DEMO_LLM_URL;
  if (!base) return NextResponse.json({ status: "error", error: "Shared AI is not configured." });
  if (!/^\d{1,12}$/.test(id)) return NextResponse.json({ status: "error", error: "Bad job id." }, { status: 400 });
  try {
    const res = await fetch(`${base}/${id}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (res.status === 429) return NextResponse.json({ status: "running" });
    const job = (await res.json()) as { status?: string; response?: string; error?: string };
    if (job.status === "running") return NextResponse.json({ status: "running" });
    if (job.status === "done") return NextResponse.json({ status: "done", response: job.response ?? "" });
    return NextResponse.json({ status: "error", error: job.error ?? "Shared AI job failed." });
  } catch {
    return NextResponse.json({ status: "error", error: "Could not reach the shared AI queue." });
  }
}
