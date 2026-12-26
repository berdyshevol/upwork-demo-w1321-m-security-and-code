export function CodeBlock({ code, startLine, testId }: { code: string; startLine: number; testId?: string }) {
  return (
    <pre data-testid={testId} className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 py-3 text-xs leading-5 text-slate-200">
      {code.split("\n").map((line, i) => (
        <div key={i} className="flex px-4">
          <span className="mr-4 w-8 shrink-0 select-none text-right text-slate-600">{startLine + i}</span>
          <span>{line || " "}</span>
        </div>
      ))}
    </pre>
  );
}
