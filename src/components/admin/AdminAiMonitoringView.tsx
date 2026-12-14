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
  prompt_preview: string;
  ok: boolean;
}

interface AiConfigPayload {
  provider: "auto" | "ollama" | "gemini" | "huggingface";
  ollama: { base_url: string; model: string };
  gemini: { api_key: string; model: string; base_url: string; has_api_key?: boolean };
  huggingface: { api_key: string; model: string; base_url: string; has_api_key?: boolean };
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
  const [hfKey, setHfKey] = useState("");
  const [hfModel, setHfModel] = useState("Qwen/Qwen2.5-72B-Instruct");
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
          }),
        },
        token
      );
      onNotify(`Saved ROVANTA AI settings (provider: ${targetProvider})`);
      await loadMonitoring();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "Failed to save AI config");
    } finally {
      setSaving(false);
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
            prompt: "Summarize ROVANTA Tanzania in one short sentence.",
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
            {data?.stats.success_rate ?? 100}% LLM success rate
          </p>
        </div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
          <p className="text-[11px] text-neutral-500">Average Response Latency</p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {data?.stats.avg_latency_ms ? `${(data.stats.avg_latency_ms / 1000).toFixed(1)}s` : "—"}
          </p>
          <p className="mt-0.5 text-[10px] text-neutral-400">Direct async HTTP (zero MCP)</p>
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
            Choose which AI engine powers ROVANTA AI right now:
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
                  {Array.from(
                    new Set([
                      "gemini-3.5-flash-lite",
                      "gemini-3.5-flash",
                      "gemini-2.5-flash",
                      "gemini-2.5-pro",
                      geminiModel,
                    ])
                  )
                    .filter(Boolean)
                    .map((gName) => (
                      <option key={gName} value={gName}>
                        {gName}
                      </option>
                    ))}
                </select>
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
          <Activity className="h-4 w-4" /> Recent ROVANTA AI Requests
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 text-[10px] uppercase text-neutral-500 dark:border-zinc-800">
              <tr>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">User</th>
                <th className="py-2 pr-3">Provider / Model</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2">Prompt Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800/70">
              {!data?.recent_logs.length ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-neutral-400">
                    No AI chat requests recorded yet in this session.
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
                    <td className="py-2 max-w-xs truncate text-neutral-600 dark:text-zinc-400">
                      {l.prompt_preview}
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
