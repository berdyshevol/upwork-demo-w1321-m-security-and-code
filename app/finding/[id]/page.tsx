import Link from "next/link";
import { notFound } from "next/navigation";
import { getFinding, parseFilters } from "@/lib/findings";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CodeBlock } from "@/components/CodeBlock";
import { DiffView } from "@/components/DiffView";

export const dynamic = "force-dynamic";

export default async function FindingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ severity?: string; category?: string }>;
}) {
  const { id } = await params;
  const f = getFinding(id);
  if (!f) notFound();
  const filters = parseFilters(await searchParams);
  const back = new URLSearchParams();
  if (filters.severity.length) back.set("severity", filters.severity.join(","));
  if (filters.category.length) back.set("category", filters.category.join(","));
  const backHref = back.size ? `/?${back.toString()}` : "/";

  return (
    <article className="space-y-6">
      <Link href={backHref} data-testid="back-to-report" className="text-sm text-emerald-300 hover:underline">
        ← Back to report
      </Link>
      <header className="space-y-2">
        <div className="flex items-center gap-2">
          <Badge tone={f.severity}>{f.severity}</Badge>
          <Badge>{f.category}</Badge>
          <span className="text-xs text-slate-500">{f.id}</span>
        </div>
        <h1 className="text-2xl font-bold text-slate-50">{f.title}</h1>
        <code className="block text-sm text-emerald-300">{f.file}:{f.line}</code>
      </header>

      <Card>
        <CardHeader><CardTitle>Vulnerable code</CardTitle></CardHeader>
        <CardContent><CodeBlock code={f.snippet} startLine={f.line} testId="snippet" /></CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Why it matters</CardTitle></CardHeader>
        <CardContent>
          <p data-testid="explanation" className="text-sm leading-6 text-slate-300">{f.explanation}</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Suggested fix</CardTitle></CardHeader>
        <CardContent><DiffView diff={f.fixDiff} /></CardContent>
      </Card>
    </article>
  );
}
