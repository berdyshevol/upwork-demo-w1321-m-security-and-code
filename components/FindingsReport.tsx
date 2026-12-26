"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import {
  applyFilters, CATEGORIES, FINDINGS, parseFilters, SEVERITIES, sortByPriority,
  type Category, type Severity,
} from "@/lib/findings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function FindingsReport() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = useMemo(
    () => parseFilters({ severity: params.get("severity") ?? undefined, category: params.get("category") ?? undefined }),
    [params]
  );
  const visible = useMemo(() => sortByPriority(applyFilters(FINDINGS, filters)), [filters]);
  const qs = params.toString();

  function setFilters(next: { severity: Severity[]; category: Category[] }) {
    const sp = new URLSearchParams();
    if (next.severity.length) sp.set("severity", SEVERITIES.filter((s) => next.severity.includes(s)).join(","));
    if (next.category.length) sp.set("category", CATEGORIES.filter((c) => next.category.includes(c)).join(","));
    const q = sp.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  }
  function toggle<T extends string>(list: T[], v: T): T[] {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  return (
    <section aria-label="Findings" className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by severity">
          <span className="text-xs uppercase tracking-wide text-slate-500">Severity</span>
          {SEVERITIES.map((s) => (
            <Button key={s} size="sm" variant="toggle" data-testid={`filter-severity-${s}`}
              aria-pressed={filters.severity.includes(s)}
              onClick={() => setFilters({ ...filters, severity: toggle(filters.severity, s) })}>
              {s}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
          <span className="text-xs uppercase tracking-wide text-slate-500">Category</span>
          {CATEGORIES.map((c) => (
            <Button key={c} size="sm" variant="toggle" data-testid={`filter-category-${c}`}
              aria-pressed={filters.category.includes(c)}
              onClick={() => setFilters({ ...filters, category: toggle(filters.category, c) })}>
              {c}
            </Button>
          ))}
        </div>
        {(filters.severity.length > 0 || filters.category.length > 0) && (
          <Button size="sm" variant="ghost" data-testid="clear-filters" onClick={() => setFilters({ severity: [], category: [] })}>
            Clear filters
          </Button>
        )}
        <span className="ml-auto text-xs text-slate-500" data-testid="result-count">
          Showing {visible.length} of {FINDINGS.length} · filters live in the URL, share it as-is
        </span>
      </div>

      {visible.length === 0 ? (
        <Card data-testid="empty-state" className="p-8 text-center text-sm text-slate-400">
          No findings match this severity + category combination.
        </Card>
      ) : (
        <ul data-testid="findings-list" className="space-y-2">
          {visible.map((f) => (
            <li key={f.id} data-testid="finding-row">
              <Link href={`/finding/${f.id}${qs ? `?${qs}` : ""}`}
                className="block rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition-colors hover:border-emerald-600/60 hover:bg-slate-900">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={f.severity}>{f.severity}</Badge>
                  <Badge data-testid="finding-category">{f.category}</Badge>
                  <span className="font-medium text-slate-100">{f.title}</span>
                </div>
                <code className="mt-2 block text-xs text-emerald-300/80">{f.file}:{f.line}</code>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
