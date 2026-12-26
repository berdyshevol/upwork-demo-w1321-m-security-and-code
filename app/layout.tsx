import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "RLS Audit Lens — Supabase + Next.js security review",
  description: "Interactive audit report of a multi-tenant Supabase MVP: RLS, auth and AI-endpoint findings with file:line evidence and fixes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-slate-800 bg-slate-950/80">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-100">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-emerald-500 text-xs font-bold text-slate-950">RLS</span>
              RLS Audit Lens
            </Link>
            <nav className="flex gap-4 text-sm text-slate-400">
              <Link href="/" className="hover:text-slate-100">Report</Link>
              <Link href="/#checker" className="hover:text-slate-100">Check a policy</Link>
              <Link href="/settings" className="hover:text-slate-100">Settings</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-10 text-xs text-slate-500">
          Sample audit of a fictional codebase (&ldquo;Ledgerly&rdquo;). Nothing here connects to a real Supabase project.
        </footer>
      </body>
    </html>
  );
}
