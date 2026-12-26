import { Suspense } from "react";
import { Summary } from "@/components/Summary";
import { FindingsReport } from "@/components/FindingsReport";
import { PolicyChecker } from "@/components/PolicyChecker";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-widest text-emerald-400">Security review · sample report</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-50">Ledgerly — multi-tenant Supabase + Next.js MVP</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          Audit of RLS policies, Route Handlers, Server Actions and AI endpoints. Every finding cites the exact
          <code className="mx-1 text-emerald-300">file:line</code>, explains how it is exploited with only the public anon key or a
          free signup, and ships a fix as a diff.
        </p>
      </div>
      <Summary />
      <Suspense fallback={<p className="text-sm text-slate-500">Loading findings…</p>}>
        <FindingsReport />
      </Suspense>
      <PolicyChecker />
    </div>
  );
}
