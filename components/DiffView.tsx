export function DiffView({ diff }: { diff: string }) {
  return (
    <pre data-testid="fix-diff" className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 py-3 text-xs leading-5">
      {diff.split("\n").map((line, i) => {
        const kind = line.startsWith("+") ? "add" : line.startsWith("-") ? "del" : "ctx";
        const cls =
          kind === "add" ? "bg-emerald-500/10 text-emerald-200" : kind === "del" ? "bg-red-500/10 text-red-300" : "text-slate-400";
        return (
          <div key={i} data-kind={kind} className={`px-4 ${cls}`}>
            {line || " "}
          </div>
        );
      })}
    </pre>
  );
}
