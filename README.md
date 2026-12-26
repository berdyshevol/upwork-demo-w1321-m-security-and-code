# RLS Audit Lens

## Live demo

https://upwork-demo-w1321-m-security-and-co.vercel.app


An interactive security-review report for a multi-tenant **Supabase + Next.js** MVP, plus a live RLS policy checker.

## What it demonstrates

- **Seeded audit report** of a sample SaaS codebase ("Ledgerly"): 7 findings (2 Critical / 3 High / 2 Medium) across
  RLS, Auth and AI-endpoint categories, each with `file:line` evidence.
- **Prioritized summary**: counts by severity and the top 3 "fix first" items.
- **Filters by severity and category**, held in the URL query string (`/?severity=Critical&category=RLS`) so a filtered
  view can be shared as a link.
- **Finding detail** (`/finding/[id]`): the vulnerable snippet, how it gets exploited, and the fix as a diff.
- **Check a policy**: paste a `CREATE POLICY` and the `/api/check-policy` Route Handler analyzes it server-side with
  deterministic rules (missing `tenant_id` scoping, `USING` vs `WITH CHECK`, `auth.uid()` misuse, `anon` role exposure,
  `user_metadata` trust), then returns a rewritten policy. Nothing you paste is stored.
- **Optional AI second opinion**:
  - **BYOK**: on `/settings`, choose Anthropic / OpenAI / Google, a model, and paste your key. The key stays in your
    browser's `localStorage` (`byok`), and calls go from the browser straight to the provider through the Vercel AI SDK.
  - **No key**: if the deployer sets `DEMO_LLM_URL` (server-only), the route queues the prompt on the author's shared,
    slow endpoint and the UI polls it, giving up after 3 minutes. If it isn't set, you still get the rule-based analysis
    plus a hint to add your own key.

No real Supabase project, repo or database is involved. All visitor state lives in the URL (filters) or in the browser
(BYOK key). The server keeps nothing in memory.

## Run locally

```bash
pnpm install
pnpm dev            # http://localhost:3000
pnpm build          # production build
```

## Tests

Playwright acceptance tests live in `tests/`. They run with `DEMO_LLM_URL` unset and use a `mock` BYOK provider, so no
real API key or shared endpoint is ever called.

```bash
pnpm exec playwright install --with-deps chromium   # once
pnpm test                                          # DEMO_TEST_PORT=xxxx to change the port
```
