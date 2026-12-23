"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Bot,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Sliders,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

interface LocalOllamaModel {
  name: string;
  size_gb: number;
  parameter_size?: string;
  quantization?: string;
  family?: string;
  is_loaded: boolean;
  is_active: boolean;
}

interface AiUsageLog {
  at: string;
  user_name: string;
  user_role: string;
  provider: string;
  model: string;
  latency_ms: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  ok: boolean;
}

interface GeminiModel {
  id: string;
  display_name: string;
  description: string;
  input_token_limit: number;
  output_token_limit: number;
  version: string;
  tier: string;
}

interface AiLimits {
  max_tokens_per_reply: number;
  temperature: number;
  rate_limit_rpm_per_user: number;
  guest_rpm_limit: number;
  daily_token_limit_per_user: number;
  monthly_token_limit_per_user: number;
}

interface AiConfigPayload {
  provider: "auto" | "ollama" | "gemini" | "huggingface";
  ollama: { base_url: string; model: string };
  gemini: { api_key: string; model: string; base_url: string; has_api_key?: boolean };
  huggingface: { api_key: string; model: string; base_url: string; has_api_key?: boolean };
  limits: AiLimits;
}

interface AiMonitoringResponse {
  config: AiConfigPayload;
  ollama: {
    reachable: boolean;
    url: string | null;
    models: LocalOllamaModel[];
  };
  stats: {
    total_requests: number;
    avg_latency_ms: number;
    success_rate: number;
    provider_counts: Record<string, number>;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    provider_tokens: Record<string, number>;
    period_days: number;
  };
  recent_logs: AiUsageLog[];
}

interface BenchmarkRes {
  ok: boolean;
  model: string;
  duration_seconds: number;
  tokens_generated: number;
  tokens_per_second: number;
  reply: string;
}

export function AdminAiMonitoringView({
  token,
  onNotify,
}: {
  token: string;
  onNotify: (msg: string) => void;
}) {
  const [data, setData] = useState<AiMonitoringResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testReply, setTestReply] = useState<{
    ok: boolean;
    provider?: string;
    model?: string;
    latency_ms?: number;
    reply?: string;
    error?: string;
  } | null>(null);

  const [provider, setProvider] = useState<"auto" | "ollama" | "gemini" | "huggingface">("auto");
  const [ollamaUrl, setOllamaUrl] = useState("http://host.docker.internal:11434");
  const [ollamaModel, setOllamaModel] = useState("qwen2.5:7b");
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-3.5-flash-lite");
  const [geminiModels, setGeminiModels] = useState<GeminiModel[]>([]);
  const [discoveringGeminiModels, setDiscoveringGeminiModels] = useState(false);
  const [hfKey, setHfKey] = useState("");
  const [hfModel, setHfModel] = useState("Qwen/Qwen2.5-72B-Instruct");
  const [limits, setLimits] = useState<AiLimits>({
    max_tokens_per_reply: 1024,
    temperature: 0.3,
    rate_limit_rpm_per_user: 12,
    guest_rpm_limit: 6,
    daily_token_limit_per_user: 60000,
    monthly_token_limit_per_user: 600000,
  });
  const [showKeys, setShowKeys] = useState(false);

  const [benchmarkingModel, setBenchmarkingModel] = useState<string | null>(null);
  const [benchmarks, setBenchmarks] = useState<Record<string, BenchmarkRes>>({});

  const loadMonitoring = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AiMonitoringResponse>("/api/ai/admin/monitoring", {}, token);
      setData(res);
      setProvider(res.config.provider || "auto");
      setOllamaUrl(res.config.ollama?.base_url || "http://host.docker.internal:11434");
      setOllamaModel(res.config.ollama?.model || "qwen2.5:7b");
      setGeminiModel(res.config.gemini?.model || "gemini-3.5-flash-lite");
      setGeminiKey(res.config.gemini?.api_key || "");
      setHfModel(res.config.huggingface?.model || "Qwen/Qwen2.5-72B-Instruct");
      setHfKey(res.config.huggingface?.api_key || "");
      setLimits(res.config.limits);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Failed to load AI monitoring");
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  const handleSaveConfig = async (overrides?: Partial<{ provider: AiConfigPayload["provider"]; ollamaModel: string }>) => {
    setSaving(true);
    try {
      const targetProvider = overrides?.provider ?? provider;
      const targetOllamaModel = overrides?.ollamaModel ?? ollamaModel;
      await apiFetch(
        "/api/ai/admin/config",
        {
          method: "PUT",
          body: JSON.stringify({
            provider: targetProvider,
            ollama: { base_url: ollamaUrl.trim(), model: targetOllamaModel.trim() },
            gemini: { api_key: geminiKey.trim(), model: geminiModel.trim() },
            huggingface: { api_key: hfKey.trim(), model: hfModel.trim() },
            limits,
          }),
        },
        token
      );
      onNotify(`Saved MyRydeLink AI settings (provider: ${targetProvider})`);
      await loadMonitoring();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Failed to save AI config");
    } finally {
      setSaving(false);
    }
  };

  const handleDiscoverGeminiModels = async () => {
    setDiscoveringGeminiModels(true);
    try {
      const res = await apiFetch<{ ok: boolean; models: GeminiModel[] }>(
        "/api/ai/admin/gemini/models",
        {},
        token
      );
      setGeminiModels(res.models);
      onNotify(`Loaded ${res.models.length} Gemini models available to this API key`);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Could not load Gemini models");
    } finally {
      setDiscoveringGeminiModels(false);
    }
  };

  const handleTestLive = async () => {
    setTesting(true);
    setTestReply(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        provider: string;
        model: string;
        latency_ms: number;
        reply: string;
      }>("/api/ai/admin/test", { method: "POST" }, token);
      setTestReply(res);
      await loadMonitoring();
    } catch (e) {
      setTestReply({ ok: false, error: e instanceof Error ? e.message : "AI test failed" });
    } finally {
      setTesting(false);
    }
  };

  const handleBenchmark = async (modelName: string) => {
    setBenchmarkingModel(modelName);
    try {
      const res = await apiFetch<BenchmarkRes>(
        "/api/ai/admin/benchmark",
        {
          method: "POST",
          body: JSON.stringify({
            model: modelName,
            endpoint: ollamaUrl,
            prompt: "Summarize MyRydeLink Tanzania in one short sentence.",
          }),
        },
        token
      );
      setBenchmarks((prev) => ({ ...prev, [modelName]: res }));
      onNotify(`${modelName}: ${res.duration_seconds}s (${res.tokens_per_second} tok/s)`);
      await loadMonitoring();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : `Benchmark failed for ${modelName}`);
    } finally {
      setBenchmarkingModel(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-neutral-200 bg-white py-16 text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading AI Monitoring &amp; Local Models...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Executive Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              AI Monitoring &amp; Provider Control Center
            </h2>
            <p className="text-xs text-neutral-500 dark:text-zinc-400">
              Manage Local Ollama models, Google Gemini, and Hugging Face — direct live context with zero MCP overhead.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadMonitoring}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold hover:bg-neutral-100 dark:border-zinc-700 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={handleTestLive}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
            Test Active AI
          </button>
        </div>
      </div>

      {/* Live Test Banner */}
      {testReply && (
        <div
          className={`rounded-2xl border p-4 text-xs ${
            testReply.ok
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-900 dark:text-rose-200"
          }`}
        >
          {testReply.ok ? (
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Connected via {testReply.provider} ({testReply.model}) in {testReply.latency_ms}ms
              </p>
              <p className="opacity-90">&ldquo;{testReply.reply}&rdquo;</p>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 font-semibold">
              <XCircle className="h-4 w-4 text-rose-600" />
              {testReply.error}
            </p>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <p className="text-[11px] text-neutral-500">Active Routing Mode</p>
          <p className="mt-1 font-display text-lg font-bold uppercase">{data?.config.provider || "auto"}</p>
          <p className="mt-0.5 text-[10px] text-neutral-400">Auto: Ollama → Gemini → HF</p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <p className="text-[11px] text-neutral-500">Local Ollama Status</p>
          <p
            className={`mt-1 flex items-center gap-1.5 font-display text-lg font-bold ${
              data?.ollama.reachable ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"
            }`}
          >
            <Server className="h-4 w-4" />
            {data?.ollama.reachable ? `Online (${data.ollama.models.length} models)` : "Offline"}
          </p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-neutral-400">
            {data?.ollama.url || ollamaUrl}
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <p className="text-[11px] text-neutral-500">AI Chat Turns (Session)</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">{data?.stats.total_requests || 0}</p>
          <p className="mt-0.5 text-[10px] text-emerald-600 dark:text-emerald-400">
            requests in the last {data?.stats.period_days || 30} days
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <p className="text-[11px] text-neutral-500">App-Measured Tokens</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {(data?.stats.total_tokens || 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-400">
            {data?.stats.success_rate ?? 100}% successful · Google project totals are in AI Studio
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
        <h3 className="font-display text-sm font-bold">Provider usage in this app (last 30 days)</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(data?.stats.provider_counts || {}).length ? (
            Object.entries(data?.stats.provider_counts || {}).map(([name, count]) => (
              <div key={name} className="rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                <p className="text-[10px] font-semibold uppercase text-neutral-500">{name}</p>
                <p className="mt-1 font-mono text-sm font-bold">{count.toLocaleString()} requests</p>
                <p className="mt-0.5 text-[10px] text-neutral-500">
                  {(data?.stats.provider_tokens[name] || 0).toLocaleString()} tokens
                </p>
              </div>
            ))
          ) : (
            <p className="col-span-full text-xs text-neutral-500">No provider usage recorded yet.</p>
          )}
        </div>
      </div>

      {/* Main 2-Column Grid: Provider Config + Local Ollama Models */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Provider & API Key Configuration */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold">
              <Sliders className="h-4 w-4" /> Provider &amp; API Key Configuration
            </h3>
            <button
              type="button"
              onClick={() => setShowKeys((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
            >
              {showKeys ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showKeys ? "Hide keys" : "Show keys"}
            </button>
          </div>

          {/* Mode Selector */}
          <p className="mt-3 text-[11px] text-neutral-500 dark:text-zinc-400">
            Choose which AI engine powers MyRydeLink AI right now:
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-xl bg-neutral-100 p-1 sm:grid-cols-4 dark:bg-zinc-900">
            {(
              [
                { id: "ollama", label: "Local Model" },
                { id: "gemini", label: "Google Gemini" },
                { id: "huggingface", label: "Hugging Face" },
                { id: "auto", label: "Auto Fallback" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProvider(p.id)}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  provider === p.id
                    ? "bg-[#0A0A0A] text-white shadow-sm dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-3.5 text-xs">
            {/* Local Ollama */}
            <div className="rounded-xl border border-neutral-200/80 p-3 dark:border-zinc-800">
              <p className="flex items-center gap-1.5 font-semibold">
                <Cpu className="h-3.5 w-3.5 text-emerald-600" /> Local Ollama
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={ollamaUrl}
                  onChange={(e) => setOllamaUrl(e.target.value)}
                  placeholder="http://host.docker.internal:11434"
                  className="h-9 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                />
                <select
                  value={ollamaModel}
                  onChange={(e) => setOllamaModel(e.target.value)}
                  className="h-9 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {Array.from(
                    new Set([
                      ollamaModel,
                      ...(data?.ollama.models.map((m) => m.name) || []),
                    ])
                  )
                    .filter(Boolean)
                    .map((mName) => (
                      <option key={mName} value={mName}>
                        {mName}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Google Gemini */}
            <div className="rounded-xl border border-neutral-200/80 p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 font-semibold">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Google Gemini
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    data?.config.gemini.has_api_key
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-neutral-200 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {data?.config.gemini.has_api_key ? "Key Saved" : "No Key"}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type={showKeys ? "text" : "password"}
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIzaSy... (paste Gemini API key)"
                  className="h-9 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                />
                <select
                  value={geminiModel}
                  onChange={(e) => setGeminiModel(e.target.value)}
                  className="h-9 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {Array.from(new Set([geminiModel, ...geminiModels.map((model) => model.id)])).filter(Boolean).map((gName) => (
                    <option key={gName} value={gName}>
                      {gName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] text-neutral-500">
                  {geminiModels.find((model) => model.id === geminiModel)
                    ? `Context ${geminiModels.find((model) => model.id === geminiModel)?.input_token_limit.toLocaleString()} in / ${geminiModels.find((model) => model.id === geminiModel)?.output_token_limit.toLocaleString()} out`
                    : "Refresh the list to load models and Google-reported token context limits."}
                </p>
                <button
                  type="button"
                  disabled={discoveringGeminiModels || !data?.config.gemini.has_api_key}
                  onClick={handleDiscoverGeminiModels}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-[10px] font-semibold disabled:opacity-50 dark:border-zinc-700 cursor-pointer"
                >
                  {discoveringGeminiModels ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  Load models from Google
                </button>
              </div>
            </div>

            {/* Hugging Face */}
            <div className="rounded-xl border border-neutral-200/80 p-3 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 font-semibold">
                  <Globe className="h-3.5 w-3.5 text-sky-500" /> Hugging Face Router
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    data?.config.huggingface.has_api_key
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-neutral-200 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {data?.config.huggingface.has_api_key ? "Token Saved" : "No Token"}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type={showKeys ? "text" : "password"}
                  value={hfKey}
                  onChange={(e) => setHfKey(e.target.value)}
                  placeholder="hf_... (Inference Providers token)"
                  className="h-9 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                />
                <input
                  value={hfModel}
                  onChange={(e) => setHfModel(e.target.value)}
                  placeholder="Qwen/Qwen2.5-72B-Instruct"
                  className="h-9 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                />
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200/80 p-3 dark:border-zinc-800">
              <p className="flex items-center gap-1.5 font-semibold">
                <Sliders className="h-3.5 w-3.5" /> Per-user AI limits
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(
                  [
                    ["rate_limit_rpm_per_user", "Signed-in requests / min"],
                    ["guest_rpm_limit", "Guest requests / min"],
                    ["max_tokens_per_reply", "Max reply tokens"],
                    ["daily_token_limit_per_user", "Daily tokens / user"],
                    ["monthly_token_limit_per_user", "Monthly tokens / user"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1 text-[10px] text-neutral-500">
                    {label}
                    <input
                      type="number"
                      min={1}
                      value={limits[key]}
                      onChange={(event) =>
                        setLimits((current) => ({ ...current, [key]: Number(event.target.value) }))
                      }
                      className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] text-neutral-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                ))}
                <label className="space-y-1 text-[10px] text-neutral-500">
                  Temperature
                  <input
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={limits.temperature}
                    onChange={(event) =>
                      setLimits((current) => ({ ...current, temperature: Number(event.target.value) }))
                    }
                    className="h-9 w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 font-mono text-[11px] text-neutral-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                  />
                </label>
              </div>
              <p className="mt-2 text-[10px] text-neutral-500">
                Token limits are enforced by this app using provider-reported usage. Gemini model context limits are separate from Google project quotas.
              </p>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveConfig()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-bold text-white hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {saving ? "Saving Configuration..." : "Save AI Provider Configuration"}
            </button>
          </div>
        </div>

        {/* Local Ollama Models Discovery & Benchmarking */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold">
              <HardDrive className="h-4 w-4" /> Discovered Local Ollama Models
            </h3>
            <span className="text-[11px] text-neutral-500">
              {data?.ollama.models.length || 0} installed
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {!data?.ollama.reachable ? (
              <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-xs text-neutral-500 dark:border-zinc-700">
                Local Ollama is not reachable right now. Start Ollama on your machine or switch to Gemini / Hugging Face.
              </div>
            ) : data.ollama.models.length === 0 ? (
              <div className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-xs text-neutral-500 dark:border-zinc-700">
                No local Ollama models found. Pull one with <code className="font-mono">ollama pull qwen2.5:7b</code>.
              </div>
            ) : (
              data.ollama.models.map((m) => {
                const bench = benchmarks[m.name];
                const isBenchBusy = benchmarkingModel === m.name;
                return (
                  <div
                    key={m.name}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      m.is_active
                        ? "border-[#0A0A0A] bg-neutral-50 dark:border-white dark:bg-zinc-900"
                        : "border-neutral-200 dark:border-zinc-800"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold">{m.name}</span>
                          {m.is_active && (
                            <span className="rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[9px] font-bold uppercase text-white dark:bg-white dark:text-[#0A0A0A]">
                              Active
                            </span>
                          )}
                          {m.is_loaded && (
                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                              Warm in RAM
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-neutral-500">
                          {m.size_gb} GB · {m.parameter_size || "LLM"} {m.quantization ? `· ${m.quantization}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBenchBusy}
                          onClick={() => handleBenchmark(m.name)}
                          className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-neutral-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
                        >
                          {isBenchBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                          Benchmark
                        </button>
                        {!m.is_active && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              setOllamaModel(m.name);
                              handleSaveConfig({ provider: "ollama", ollamaModel: m.name });
                            }}
                            className="rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                          >
                            Use Model
                          </button>
                        )}
                      </div>
                    </div>

                    {bench && (
                      <div className="mt-2.5 rounded-lg bg-white p-2.5 text-[11px] border border-neutral-200 dark:border-zinc-800 dark:bg-zinc-950">
                        <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {bench.duration_seconds}s · {bench.tokens_generated} tokens ({bench.tokens_per_second} tok/s)
                        </p>
                        <p className="mt-1 text-neutral-600 dark:text-zinc-400">{bench.reply}</p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Recent AI Activity Log */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold">
          <Activity className="h-4 w-4" /> Recent MyRydeLink AI Usage
        </h3>
        <p className="mt-1 text-[10px] text-neutral-500">
          App-recorded requests and tokens only. Check Google AI Studio for project-wide quotas, billing, and usage from other clients.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 text-[10px] uppercase text-neutral-500 dark:border-zinc-800">
              <tr>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Provider / Model</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Tokens in / out</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/70">
              {!data?.recent_logs.length ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-neutral-400">
                    No AI usage has been recorded yet.
                  </td>
                </tr>
              ) : (
                data.recent_logs.map((l, idx) => (
                  <tr key={`${l.at}-${idx}`}>
                    <td className="py-2 pr-3 font-mono text-[10px] text-neutral-500 whitespace-nowrap">
                      {new Date(l.at).toLocaleTimeString()}
                    </td>
                    <td className="py-2 pr-3 font-medium whitespace-nowrap">
                      {l.user_name}{" "}
                      <span className="text-[10px] text-neutral-400">({l.user_role})</span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] whitespace-nowrap">
                      {l.provider} · {l.model}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {(l.latency_ms / 1000).toFixed(1)}s
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] tabular-nums whitespace-nowrap">
                      {l.prompt_tokens.toLocaleString()} / {l.completion_tokens.toLocaleString()} ({l.total_tokens.toLocaleString()} total)
                    </td>
                    <td className={`py-2 font-semibold ${l.ok ? "text-emerald-600" : "text-rose-600"}`}>
                      {l.ok ? "OK" : "Failed"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
