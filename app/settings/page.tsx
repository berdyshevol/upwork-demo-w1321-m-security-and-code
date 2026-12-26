"use client";
import { useEffect, useState } from "react";
import { BYOK_KEY, PROVIDERS, readByok, type Provider } from "@/lib/llm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  const [provider, setProvider] = useState<Provider>("anthropic");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(PROVIDERS[0].models[0]);
  const [status, setStatus] = useState<string | null>(null);
  const meta = PROVIDERS.find((p) => p.id === provider)!;

  useEffect(() => {
    const saved = readByok();
    if (saved && saved.provider !== "mock") {
      setProvider(saved.provider);
      setApiKey(saved.apiKey);
      setModel(saved.model);
    }
  }, []);

  function changeProvider(p: Provider) {
    setProvider(p);
    setModel(PROVIDERS.find((x) => x.id === p)!.models[0]);
  }
  function save() {
    if (!apiKey.trim()) return setStatus("Paste an API key first.");
    localStorage.setItem(BYOK_KEY, JSON.stringify({ provider, apiKey: apiKey.trim(), model }));
    setStatus("Saved in this browser only. AI reviews now go straight from your browser to the provider.");
  }
  function clear() {
    localStorage.removeItem(BYOK_KEY);
    setApiKey("");
    setStatus("Key removed from this browser.");
  }

  const field = "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500";
  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader>
        <h1 className="text-xl font-bold text-slate-50">AI settings (bring your own key)</h1>
        <CardDescription>
          Your key is stored only in this browser&apos;s localStorage and sent directly to the provider — never to this app&apos;s
          server. Without a key, the policy checker uses the author&apos;s shared AI queue when available, which is slow (it
          queues, seconds to minutes). Your own key is the fast path.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="block space-y-1">
          <span className="text-sm text-slate-300">Provider</span>
          <select data-testid="provider-select" className={field} value={provider} onChange={(e) => changeProvider(e.target.value as Provider)}>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-sm text-slate-300">{meta.label} API key</span>
          <input data-testid="api-key-input" type="password" autoComplete="off" className={field} value={apiKey}
            onChange={(e) => setApiKey(e.target.value)} placeholder={provider === "anthropic" ? "sk-ant-…" : provider === "openai" ? "sk-…" : "AIza…"} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm text-slate-300">Model</span>
          <select data-testid="model-select" className={field} value={model} onChange={(e) => setModel(e.target.value)}>
            {meta.models.map((m, i) => <option key={m} value={m}>{m}{i === 0 ? " (default)" : ""}</option>)}
          </select>
        </label>
        <div className="flex gap-2">
          <Button data-testid="save-settings" onClick={save}>Save</Button>
          <Button data-testid="clear-settings" variant="outline" onClick={clear}>Clear</Button>
        </div>
        {status && <p className="text-sm text-slate-400" role="status">{status}</p>}
        <CardTitle className="sr-only">Settings</CardTitle>
      </CardContent>
    </Card>
  );
}
