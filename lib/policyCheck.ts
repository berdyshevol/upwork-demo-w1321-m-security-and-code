/**
 * Deterministic, rule-based review of a Supabase RLS policy.
 * Pure function: runs per request on the server, stores nothing.
 */
export type IssueSeverity = "Critical" | "High" | "Medium";

export interface PolicyIssue {
  id: string;
  severity: IssueSeverity;
  title: string;
  detail: string;
}

export interface PolicyCheckResult {
  issues: PolicyIssue[];
  rewrittenPolicy: string | null;
  parsed: null | { name: string; table: string; command: string; roles: string };
}

export const MAX_POLICY_CHARS = 6000;

const TENANT_SCOPE =
  "tenant_id in (\n      select m.tenant_id from public.memberships m\n      where m.user_id = (select auth.uid())\n    )";

/** Read a balanced parenthesised expression starting at s[openIdx] === "(" */
function readParens(s: string, openIdx: number): string | null {
  let depth = 0;
  for (let i = openIdx; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'") {
      const close = s.indexOf("'", i + 1);
      if (close === -1) return null;
      i = close;
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth === 0) return s.slice(openIdx + 1, i).trim();
    }
  }
  return null;
}

function clauseExpr(sql: string, keyword: RegExp): string | null {
  const m = keyword.exec(sql);
  if (!m) return null;
  const open = sql.indexOf("(", m.index + m[0].length - 1);
  if (open === -1) return null;
  return readParens(sql, open);
}

const norm = (e: string) => e.replace(/\s+/g, " ").trim().toLowerCase();

function wrapUid(expr: string): string {
  // auth.uid() -> (select auth.uid()) unless already wrapped
  return expr.replace(/(\(\s*select\s+)?auth\.uid\(\)/gi, (full, pre) => (pre ? full : "(select auth.uid())"));
}

function isTrivial(expr: string | null): boolean {
  if (!expr) return true;
  const e = norm(expr);
  return (
    e === "true" ||
    /^\(?\s*(select\s+)?auth\.uid\(\)\s*\)?\s+is\s+not\s+null$/.test(e) ||
    /^auth\.role\(\)\s*=\s*'authenticated'$/.test(e)
  );
}

function scoped(expr: string | null): string {
  if (isTrivial(expr)) return TENANT_SCOPE;
  const e = expr as string;
  if (/tenant_id\s*=\s*\(?\s*(select\s+)?auth\.uid\(\)/i.test(e)) return TENANT_SCOPE;
  if (/tenant_id/i.test(e)) return wrapUid(e);
  return `(${wrapUid(e)})\n    and ${TENANT_SCOPE}`;
}

export function checkPolicy(input: string): PolicyCheckResult {
  const sql = input.replace(/--[^\n]*/g, "").trim();
  const head = /create\s+policy\s+("([^"]+)"|([\w.]+))\s+on\s+([\w."]+)/i.exec(sql);
  if (!head) {
    return {
      parsed: null,
      rewrittenPolicy: null,
      issues: [
        {
          id: "no-policy",
          severity: "Medium",
          title: "No CREATE POLICY statement found",
          detail:
            'Paste a full statement, e.g. create policy "name" on public.table for select to authenticated using (...);',
        },
      ],
    };
  }

  const name = head[2] ?? head[3];
  const table = head[4].replace(/"/g, "");
  const rest = sql.slice(head.index + head[0].length);
  const cmdMatch = /\bfor\s+(all|select|insert|update|delete)\b/i.exec(rest);
  const command = (cmdMatch?.[1] ?? "all").toUpperCase();
  const rolesMatch = /\bto\s+([\w\s,]+?)(?=\s+using\b|\s+with\s+check\b|\s*;|\s*$)/i.exec(rest);
  const roles = rolesMatch ? rolesMatch[1].trim().toLowerCase() : "public";
  const using = clauseExpr(rest, /\busing\s*\(/i);
  const withCheck = clauseExpr(rest, /\bwith\s+check\s*\(/i);
  const exprs = [using, withCheck].filter(Boolean).join(" ");
  const issues: PolicyIssue[] = [];

  if ((using && norm(using) === "true") || (withCheck && norm(withCheck) === "true")) {
    issues.push({
      id: "always-true",
      severity: "Critical",
      title: "Expression is (true): every row in every tenant matches",
      detail:
        "RLS is enabled but this policy lets any role it applies to read or write all rows. With the anon key in the browser, that is a cross-tenant data leak.",
    });
  }

  if (!/tenant_id/i.test(exprs)) {
    issues.push({
      id: "no-tenant",
      severity: "Critical",
      title: "Missing tenant_id scoping",
      detail:
        "Nothing in USING / WITH CHECK ties the row to the caller's tenant. Scope it through a membership lookup: tenant_id in (select tenant_id from memberships where user_id = (select auth.uid())).",
    });
  } else if (/tenant_id\s*=\s*\(?\s*(select\s+)?auth\.uid\(\)/i.test(exprs)) {
    issues.push({
      id: "tenant-eq-uid",
      severity: "High",
      title: "tenant_id compared to auth.uid()",
      detail:
        "auth.uid() is a user id, not a tenant id. This only works for the user whose id happens to equal the tenant id; invited members are locked out and teams then loosen the policy. Look the tenant up via memberships.",
    });
  }

  if (/auth\.uid\(\)\s*\)?\s*is\s+not\s+null/i.test(exprs)) {
    issues.push({
      id: "uid-not-null",
      severity: "High",
      title: "auth.uid() is not null only proves the caller is signed in",
      detail:
        "Any account — including a free signup in another tenant — passes this check. It is authentication, not authorization.",
    });
  }

  if (/user_metadata/i.test(exprs)) {
    issues.push({
      id: "user-metadata",
      severity: "High",
      title: "Policy trusts user_metadata from the JWT",
      detail:
        "user_metadata is editable by the user via supabase.auth.updateUser(). Use app_metadata or a memberships table for tenant / role claims.",
    });
  }

  const writes = command === "UPDATE" || command === "ALL";
  if (writes && !withCheck) {
    issues.push({
      id: "no-with-check",
      severity: "High",
      title: `${command} policy has USING but no WITH CHECK`,
      detail:
        "USING filters which existing rows can be touched; WITH CHECK constrains what the row may become. Without it Postgres reuses USING for the new row, so any column it does not mention (e.g. tenant_id) can be changed to move data into another tenant. Add an explicit WITH CHECK.",
    });
  }
  if (command === "INSERT") {
    if (using) {
      issues.push({
        id: "insert-using",
        severity: "High",
        title: "USING is not applied to INSERT; WITH CHECK is required",
        detail: "Postgres rejects USING on INSERT policies. Move the tenant rule into WITH CHECK.",
      });
    }
    if (!withCheck) {
      issues.push({
        id: "insert-no-check",
        severity: "Critical",
        title: "INSERT policy has no WITH CHECK",
        detail: "Without WITH CHECK the policy does not restrict which tenant_id a new row is written with.",
      });
    }
  }
  if ((command === "SELECT" || command === "DELETE") && withCheck) {
    issues.push({
      id: "check-ignored",
      severity: "Medium",
      title: `WITH CHECK has no effect on ${command}`,
      detail: "Only USING is evaluated for SELECT and DELETE. Put the rule in USING or it is not enforced.",
    });
  }

  if (/auth\.uid\(\)/i.test(exprs.replace(/\(\s*select\s+auth\.uid\(\)\s*\)/gi, ""))) {
    issues.push({
      id: "uid-per-row",
      severity: "Medium",
      title: "auth.uid() called per row",
      detail: "Wrap it as (select auth.uid()) so Postgres evaluates it once per statement (initPlan) instead of once per row.",
    });
  }

  if (roles === "public" || /\banon\b/.test(roles)) {
    issues.push({
      id: "role-public",
      severity: "Medium",
      title: roles === "public" ? "No TO clause: policy applies to anon as well" : "Policy grants the anon role",
      detail: "Add `to authenticated` so unauthenticated requests with the public anon key never match.",
    });
  }

  const lines = [`create policy "${name}"`, `  on ${table}`, `  for ${command.toLowerCase()}`, `  to authenticated`];
  if (command !== "INSERT") lines.push(`  using (\n    ${scoped(using)}\n  )`);
  if (command === "INSERT" || writes) lines.push(`  with check (\n    ${scoped(withCheck ?? using)}\n  )`);
  const rewrittenPolicy = lines.join("\n") + ";";

  return { issues, rewrittenPolicy, parsed: { name, table, command, roles } };
}

/** Compact prompt for an LLM second opinion. Kept small: the shared gateway caps body size. */
export function buildPolicyPrompt(policy: string): string {
  return [
    "You are a Supabase/Postgres security reviewer for a multi-tenant SaaS (tables carry tenant_id; public.memberships(user_id, tenant_id, role)).",
    "Review this RLS policy. List concrete issues (missing tenant_id scoping, USING vs WITH CHECK, auth.uid() misuse, roles), then give one rewritten policy in a ```sql block. Be concise: under 200 words.",
    "",
    policy.slice(0, MAX_POLICY_CHARS),
  ].join("\n");
}
