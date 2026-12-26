import Link from "next/link";
import { FINDINGS, SEVERITIES, sortByPriority } from "@/lib/findings";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export function Summary() {
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, FINDINGS.filter((f) => f.severity === s).length]));
  const top = sortByPriority(FINDINGS).slice(0, 3);
  return (
    <section className="grid gap-4 md:grid-cols-[1fr_1.4fr]" aria-label="Prioritized summary">
      <Card>
        <CardHeader>
          <CardTitle>Findings by severity</CardTitle>
          <CardDescription>{FINDINGS.length} issues across RLS, auth and AI endpoints</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          {SEVERITIES.map((s) => (
            <div key={s} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-center">
              <div data-testid={`count-${s}`} className="text-3xl font-bold text-slate-100">{counts[s]}</div>
              <Badge tone={s} className="mt-1">{s}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Fix first</CardTitle>
          <CardDescription>Top 3 by exploitability: each is reachable with only the public anon key or a free signup.</CardDescription>
        </CardHeader>
        <CardContent>
          <ol data-testid="top-priority" className="space-y-2">
            {top.map((f, i) => (
              <li key={f.id} className="flex items-start gap-3">
                <span className="mt-0.5 text-sm font-semibold text-slate-500">{i + 1}.</span>
                <div className="min-w-0">
                  <Link href={`/finding/${f.id}`} className="text-sm font-medium text-slate-100 hover:text-emerald-300">
                    {f.title}
                  </Link>
                  <div className="mt-0.5 flex items-center gap-2">
                    <Badge tone={f.severity}>{f.severity}</Badge>
                    <code className="truncate text-xs text-slate-400">{f.file}:{f.line}</code>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </section>
  );
}
