// server.ts
import "dotenv/config";
import express from "express";
import path2 from "path";
import { fileURLToPath } from "url";

// server/scriptwriterRoutes.ts
import { Router } from "express";
import { Type } from "@google/genai";

// server/modelRouter.ts
import fs from "fs";
import path from "path";

// src/utils/routerLogic.ts
var MODEL_SLOT_COUNT = 12;
var PROVIDER_CATALOG = [
  {
    id: "gemini",
    name: "Google Gemini",
    envVarName: "GEMINI_API_KEY",
    docsUrl: "https://ai.google.dev/gemini-api/docs/models",
    defaultModelId: "gemini-4-hydrogen",
    models: [
      {
        id: "gemini-4-hydrogen",
        label: "Gemini 4 Hydrogen",
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.6,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "gemini-3.1-flash-lite",
        label: "Gemini 3.1 Flash Lite",
        inputCostPer1M: 0.075,
        outputCostPer1M: 0.3,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "gemini-4-neon",
        label: "Gemini 4 Neon (Paid Key)",
        inputCostPer1M: 1.25,
        outputCostPer1M: 10,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "gemini-4-argon",
        label: "Gemini 4 Argon (Paid Key)",
        inputCostPer1M: 0.5,
        outputCostPer1M: 3,
        supportsVision: true,
        supportsTools: true
      }
    ]
  },
  {
    id: "openai",
    name: "OpenAI",
    envVarName: "OPENAI_API_KEY",
    docsUrl: "https://platform.openai.com/docs/models",
    defaultModelId: "gpt-6-sol",
    models: [
      {
        id: "gpt-6-sol",
        label: "GPT-6 Sol",
        inputCostPer1M: 2,
        outputCostPer1M: 10,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "gpt-6-luna",
        label: "GPT-6 Luna",
        inputCostPer1M: 0.1,
        outputCostPer1M: 0.5,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "gpt-6.1-terra",
        label: "GPT-6.1 Terra",
        inputCostPer1M: 1,
        outputCostPer1M: 5,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "gpt-6.2-astra",
        label: "GPT-6.2 Astra",
        inputCostPer1M: 8,
        outputCostPer1M: 40,
        supportsVision: true,
        supportsTools: true
      }
    ]
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    envVarName: "ANTHROPIC_API_KEY",
    docsUrl: "https://docs.anthropic.com/en/docs/about-claude/models",
    defaultModelId: "claude-sonnet-5-5",
    models: [
      {
        id: "claude-sonnet-5-5",
        label: "Claude Sonnet 5.5",
        inputCostPer1M: 3,
        outputCostPer1M: 15,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "claude-haiku-5-5",
        label: "Claude Haiku 5.5",
        inputCostPer1M: 0.8,
        outputCostPer1M: 4,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "claude-opus-5-5",
        label: "Claude Opus 5.5",
        inputCostPer1M: 15,
        outputCostPer1M: 75,
        supportsVision: true,
        supportsTools: true
      }
    ]
  },
  {
    id: "groq",
    name: "Groq",
    envVarName: "GROQ_API_KEY",
    docsUrl: "https://console.groq.com/docs/models",
    defaultModelId: "llama-3.3-70b-versatile",
    models: [
      {
        id: "llama-3.3-70b-versatile",
        label: "Llama 3.3 70B Versatile",
        inputCostPer1M: 0.59,
        outputCostPer1M: 0.79,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "llama-3.1-8b-instant",
        label: "Llama 3.1 8B Instant",
        inputCostPer1M: 0.05,
        outputCostPer1M: 0.08,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "openai/gpt-oss-120b",
        label: "GPT-OSS 120B (Groq)",
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.75,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "mistral",
    name: "Mistral AI",
    envVarName: "MISTRAL_API_KEY",
    docsUrl: "https://docs.mistral.ai/getting-started/models/models_overview/",
    defaultModelId: "mistral-large-4",
    models: [
      {
        id: "mistral-large-4",
        label: "Mistral Large 4",
        inputCostPer1M: 2,
        outputCostPer1M: 6,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "mistral-small-4",
        label: "Mistral Small 4",
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.45,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "codestral-latest",
        label: "Codestral Latest",
        inputCostPer1M: 0.3,
        outputCostPer1M: 0.9,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    envVarName: "DEEPSEEK_API_KEY",
    docsUrl: "https://api-docs.deepseek.com/",
    defaultModelId: "deepseek-flash",
    models: [
      {
        id: "deepseek-flash",
        label: "DeepSeek Flash",
        inputCostPer1M: 0.14,
        outputCostPer1M: 0.28,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "deepseek-v4-pro",
        label: "DeepSeek V4 Pro",
        inputCostPer1M: 0.55,
        outputCostPer1M: 2.19,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "xai",
    name: "xAI (Grok)",
    envVarName: "XAI_API_KEY",
    docsUrl: "https://docs.x.ai/docs/models",
    defaultModelId: "grok-4.7",
    models: [
      {
        id: "grok-4.7",
        label: "Grok 4.7",
        inputCostPer1M: 3,
        outputCostPer1M: 15,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "grok-4-latest",
        label: "Grok 4 Latest",
        inputCostPer1M: 2,
        outputCostPer1M: 10,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "grok-420-reasoning",
        label: "Grok 420 Reasoning",
        inputCostPer1M: 3,
        outputCostPer1M: 15,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "cohere",
    name: "Cohere",
    envVarName: "COHERE_API_KEY",
    docsUrl: "https://docs.cohere.com/docs/models",
    defaultModelId: "command-a-03-2025",
    models: [
      {
        id: "command-a-03-2025",
        label: "Command A (03-2025)",
        inputCostPer1M: 2.5,
        outputCostPer1M: 10,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "command-a-plus-05-2026",
        label: "Command A Plus (05-2026)",
        inputCostPer1M: 3,
        outputCostPer1M: 12,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    envVarName: "OPENROUTER_API_KEY",
    docsUrl: "https://openrouter.ai/models",
    defaultModelId: "openrouter/free",
    models: [
      {
        id: "openrouter/free",
        label: "OpenRouter Free Auto",
        inputCostPer1M: 0,
        outputCostPer1M: 0,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "openai/gpt-6-sol",
        label: "GPT-6 Sol via OpenRouter",
        inputCostPer1M: 2,
        outputCostPer1M: 10,
        supportsVision: true,
        supportsTools: true
      },
      {
        id: "anthropic/claude-sonnet-5-5",
        label: "Claude Sonnet 5.5 via OpenRouter",
        inputCostPer1M: 3,
        outputCostPer1M: 15,
        supportsVision: true,
        supportsTools: true
      }
    ]
  },
  {
    id: "together",
    name: "Together AI",
    envVarName: "TOGETHER_API_KEY",
    docsUrl: "https://docs.together.ai/docs/serverless-models",
    defaultModelId: "deepseek-ai/DeepSeek-V4.1-Flash",
    models: [
      {
        id: "deepseek-ai/DeepSeek-V4.1-Flash",
        label: "DeepSeek V4.1 Flash (Together)",
        inputCostPer1M: 0.2,
        outputCostPer1M: 0.6,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "moonshotai/Kimi-K3.1-Pro",
        label: "Kimi K3.1 Pro (Together)",
        inputCostPer1M: 0.9,
        outputCostPer1M: 2.7,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "fireworks",
    name: "Fireworks AI",
    envVarName: "FIREWORKS_API_KEY",
    docsUrl: "https://fireworks.ai/models",
    defaultModelId: "accounts/fireworks/models/deepseek-v4p1-flash",
    models: [
      {
        id: "accounts/fireworks/models/deepseek-v4p1-flash",
        label: "DeepSeek V4.1 Flash (Fireworks)",
        inputCostPer1M: 0.2,
        outputCostPer1M: 0.6,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "accounts/fireworks/models/qwen4-max",
        label: "Qwen 4 Max (Fireworks)",
        inputCostPer1M: 0.9,
        outputCostPer1M: 2.5,
        supportsVision: false,
        supportsTools: true
      }
    ]
  },
  {
    id: "cerebras",
    name: "Cerebras",
    envVarName: "CEREBRAS_API_KEY",
    docsUrl: "https://inference-docs.cerebras.ai/",
    defaultModelId: "gpt-oss-120b",
    models: [
      {
        id: "gpt-oss-120b",
        label: "GPT-OSS 120B (Cerebras)",
        inputCostPer1M: 0.25,
        outputCostPer1M: 0.69,
        supportsVision: false,
        supportsTools: true
      },
      {
        id: "qwen-3.8-27b",
        label: "Qwen 3.8 27B (Cerebras)",
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.45,
        supportsVision: false,
        supportsTools: true
      }
    ]
  }
];
function getProviderMeta(providerId) {
  return PROVIDER_CATALOG.find((p) => p.id === providerId) ?? PROVIDER_CATALOG[0];
}
function createDefault12Slots() {
  const presets = [
    { slotNumber: 1, label: "Slot 01 \xB7 Gemini Primary", provider: "gemini", modelId: "gemini-4-hydrogen" },
    { slotNumber: 2, label: "Slot 02 \xB7 Gemini Fast", provider: "gemini", modelId: "gemini-3.1-flash-lite" },
    { slotNumber: 3, label: "Slot 03 \xB7 OpenAI", provider: "openai", modelId: "gpt-6-sol" },
    { slotNumber: 4, label: "Slot 04 \xB7 Anthropic", provider: "anthropic", modelId: "claude-sonnet-5-5" },
    { slotNumber: 5, label: "Slot 05 \xB7 Groq LPU", provider: "groq", modelId: "llama-3.3-70b-versatile" },
    { slotNumber: 6, label: "Slot 06 \xB7 Mistral", provider: "mistral", modelId: "mistral-large-4" },
    { slotNumber: 7, label: "Slot 07 \xB7 DeepSeek", provider: "deepseek", modelId: "deepseek-flash" },
    { slotNumber: 8, label: "Slot 08 \xB7 xAI Grok", provider: "xai", modelId: "grok-4.7" },
    { slotNumber: 9, label: "Slot 09 \xB7 Cohere", provider: "cohere", modelId: "command-a-03-2025" },
    { slotNumber: 10, label: "Slot 10 \xB7 OpenRouter Free", provider: "openrouter", modelId: "openrouter/free" },
    { slotNumber: 11, label: "Slot 11 \xB7 Together AI", provider: "together", modelId: "deepseek-ai/DeepSeek-V4.1-Flash" },
    { slotNumber: 12, label: "Slot 12 \xB7 Fireworks AI", provider: "fireworks", modelId: "accounts/fireworks/models/deepseek-v4p1-flash" }
  ];
  return presets.map((p) => {
    const prov = getProviderMeta(p.provider);
    const modelMeta = prov.models.find((m) => m.id === p.modelId) ?? prov.models[0];
    return {
      id: `slot-${p.slotNumber}`,
      slotNumber: p.slotNumber,
      label: p.label,
      provider: p.provider,
      modelId: p.modelId,
      enabled: true,
      priority: p.slotNumber,
      inputCostPer1M: modelMeta.inputCostPer1M,
      outputCostPer1M: modelMeta.outputCostPer1M,
      supportsStreaming: true,
      supportsVision: modelMeta.supportsVision,
      supportsTools: modelMeta.supportsTools
    };
  });
}
function createDefaultSpendingLimits() {
  return {
    dailyLimitUsd: 5,
    monthlyLimitUsd: 50,
    hardStopOnLimit: true
  };
}
function getResetKeys(nowMs = Date.now()) {
  const iso = new Date(nowMs).toISOString();
  return {
    dailyKey: iso.slice(0, 10),
    monthlyKey: iso.slice(0, 7)
  };
}
function createEmptyUsageLedger(nowMs = Date.now()) {
  const { dailyKey, monthlyKey } = getResetKeys(nowMs);
  return {
    totalRequests: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
    dailyCostUsd: 0,
    monthlyCostUsd: 0,
    dailyResetKey: dailyKey,
    monthlyResetKey: monthlyKey,
    bySlot: {}
  };
}
function rollUsagePeriodIfNeeded(usage, nowMs = Date.now()) {
  const { dailyKey, monthlyKey } = getResetKeys(nowMs);
  if (usage.dailyResetKey === dailyKey && usage.monthlyResetKey === monthlyKey) {
    return usage;
  }
  return {
    ...usage,
    dailyCostUsd: usage.dailyResetKey === dailyKey ? usage.dailyCostUsd : 0,
    monthlyCostUsd: usage.monthlyResetKey === monthlyKey ? usage.monthlyCostUsd : 0,
    dailyResetKey: dailyKey,
    monthlyResetKey: monthlyKey
  };
}
function calculateUsageCostUsd(inputTokens, outputTokens, slot) {
  const inCost = Math.max(0, inputTokens) / 1e6 * Math.max(0, slot.inputCostPer1M);
  const outCost = Math.max(0, outputTokens) / 1e6 * Math.max(0, slot.outputCostPer1M);
  return Number((inCost + outCost).toFixed(6));
}
function checkSpendingLimit(usage, limits, nowMs = Date.now()) {
  const currentUsage = rollUsagePeriodIfNeeded(usage, nowMs);
  if (!limits.hardStopOnLimit) {
    return { allowed: true, currentUsage };
  }
  if (limits.dailyLimitUsd > 0 && currentUsage.dailyCostUsd >= limits.dailyLimitUsd) {
    return {
      allowed: false,
      currentUsage,
      reason: `Daily spending limit of $${limits.dailyLimitUsd.toFixed(2)} reached ($${currentUsage.dailyCostUsd.toFixed(4)} used today). Adjust limits in the Model Dashboard to continue.`
    };
  }
  if (limits.monthlyLimitUsd > 0 && currentUsage.monthlyCostUsd >= limits.monthlyLimitUsd) {
    return {
      allowed: false,
      currentUsage,
      reason: `Monthly spending limit of $${limits.monthlyLimitUsd.toFixed(2)} reached ($${currentUsage.monthlyCostUsd.toFixed(4)} used this month). Adjust limits in the Model Dashboard to continue.`
    };
  }
  return { allowed: true, currentUsage };
}
function parseRetryAfterMs(headerValue, nowMs = Date.now()) {
  if (!headerValue) return void 0;
  const trimmed = headerValue.trim();
  if (!trimmed) return void 0;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(Math.round(seconds * 1e3), 12e4);
    }
  }
  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    const delta = parsedDate - nowMs;
    if (delta > 0) {
      return Math.min(delta, 12e4);
    }
  }
  return void 0;
}
function classifyProviderError(statusCode, rawMessage, retryAfterHeader, nowMs = Date.now()) {
  const msg = String(rawMessage || "").trim();
  const lower = msg.toLowerCase();
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader, nowMs);
  if (statusCode === 401 || statusCode === 403 || lower.includes("api_key_invalid") || lower.includes("invalid_api_key") || lower.includes("incorrect api key") || lower.includes("authentication_error") || lower.includes("permission_denied") || lower.includes("unauthorized") || lower.includes("invalid x-api-key")) {
    return {
      category: "non_retryable_auth",
      retryable: false,
      switchProvider: false,
      statusCode,
      userMessage: "Authentication failed for this provider. Verify the API key configured on the server (Settings > Secrets)."
    };
  }
  if (statusCode === 400 || statusCode === 422 || lower.includes("invalid_request_error") || lower.includes("malformed")) {
    return {
      category: "non_retryable_bad_request",
      retryable: false,
      switchProvider: false,
      statusCode,
      userMessage: "The provider rejected the request format or parameters. Verify the model ID and request payload."
    };
  }
  if (statusCode === 429 || lower.includes("resource_exhausted") || lower.includes("rate_limit") || lower.includes("rate limit") || lower.includes("too many requests") || lower.includes("quota") || lower.includes("insufficient_quota")) {
    return {
      category: "retryable_rate_limit",
      retryable: true,
      switchProvider: true,
      statusCode,
      retryAfterMs,
      userMessage: "Provider rate limit or quota reached."
    };
  }
  if (statusCode === 500 || statusCode === 502 || statusCode === 503 || statusCode === 504 || statusCode === 529 || lower.includes("unavailable") || lower.includes("service unavailable") || lower.includes("high demand") || lower.includes("overloaded") || lower.includes("temporarily") || lower.includes("bad gateway") || lower.includes("gateway timeout")) {
    return {
      category: "retryable_availability",
      retryable: true,
      switchProvider: true,
      statusCode,
      retryAfterMs,
      userMessage: "Provider model is temporarily unavailable."
    };
  }
  if (lower.includes("econnreset") || lower.includes("etimedout") || lower.includes("econnrefused") || lower.includes("fetch failed") || lower.includes("network") || lower.includes("socket hang up") || lower.includes("timed out")) {
    return {
      category: "retryable_network",
      retryable: true,
      switchProvider: true,
      statusCode,
      retryAfterMs,
      userMessage: "Temporary network interruption while contacting the provider."
    };
  }
  return {
    category: "non_retryable_unknown",
    retryable: false,
    switchProvider: false,
    statusCode,
    userMessage: msg || "Provider request failed."
  };
}
function computeExponentialBackoffMs(attemptIndex, retryAfterMs, jitterFactor = 0.2, maxInlineWaitMs = 1500) {
  if (typeof retryAfterMs === "number" && retryAfterMs > 0) {
    return Math.min(retryAfterMs, maxInlineWaitMs);
  }
  const baseMs = 250 * Math.pow(2, Math.max(0, attemptIndex));
  const jitter = Math.round(baseMs * Math.max(0, Math.min(0.5, jitterFactor)));
  return Math.min(baseMs + jitter, maxInlineWaitMs);
}
function selectCandidateSlots(slots, statuses, mode, manualSlotId, nowMs = Date.now()) {
  if (mode === "manual") {
    const manual = slots.find((s) => s.id === manualSlotId);
    if (!manual) return [];
    if (!manual.enabled) return [];
    const st = statuses[manual.id];
    if (st && !st.credentialConfigured) return [];
    return [manual];
  }
  const configuredEnabled = [...slots].filter((s) => {
    if (!s.enabled) return false;
    const st = statuses[s.id];
    if (!st) return false;
    if (!st.credentialConfigured) return false;
    if (st.status === "invalid_key") return false;
    return true;
  }).sort((a, b) => a.priority - b.priority || a.slotNumber - b.slotNumber);
  const readyNow = configuredEnabled.filter((s) => {
    const st = statuses[s.id];
    return !st?.cooldownUntil || st.cooldownUntil <= nowMs;
  });
  if (readyNow.length > 0) {
    return readyNow;
  }
  return [...configuredEnabled].sort((a, b) => {
    const aCd = statuses[a.id]?.cooldownUntil ?? 0;
    const bCd = statuses[b.id]?.cooldownUntil ?? 0;
    return aCd - bCd || a.priority - b.priority;
  });
}
function validateSlotsPayload(incoming) {
  if (!Array.isArray(incoming) || incoming.length !== MODEL_SLOT_COUNT) {
    return {
      valid: false,
      error: `Configuration must contain exactly ${MODEL_SLOT_COUNT} model slots.`
    };
  }
  const seenIds = /* @__PURE__ */ new Set();
  const normalized = [];
  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i];
    if (!item || typeof item !== "object") {
      return { valid: false, error: `Invalid slot object at index ${i}.` };
    }
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : `slot-${i + 1}`;
    if (seenIds.has(id)) {
      return { valid: false, error: `Duplicate slot ID "${id}".` };
    }
    seenIds.add(id);
    const provider = item.provider;
    if (!PROVIDER_CATALOG.some((p) => p.id === provider)) {
      return { valid: false, error: `Unsupported provider "${String(item.provider)}" in ${id}.` };
    }
    const modelId = typeof item.modelId === "string" ? item.modelId.trim() : "";
    if (!modelId || modelId.length > 140) {
      return { valid: false, error: `Invalid model ID in ${id}.` };
    }
    const priority = Math.max(1, Math.min(MODEL_SLOT_COUNT, Math.round(Number(item.priority) || i + 1)));
    const inputCost = Math.max(0, Number(item.inputCostPer1M) || 0);
    const outputCost = Math.max(0, Number(item.outputCostPer1M) || 0);
    normalized.push({
      id,
      slotNumber: i + 1,
      label: typeof item.label === "string" && item.label.trim() ? item.label.trim().slice(0, 60) : `Slot ${i + 1}`,
      provider,
      modelId,
      enabled: Boolean(item.enabled),
      priority,
      inputCostPer1M: inputCost,
      outputCostPer1M: outputCost,
      supportsStreaming: item.supportsStreaming !== false,
      supportsVision: Boolean(item.supportsVision),
      supportsTools: item.supportsTools !== false
    });
  }
  return { valid: true, slots: normalized };
}

// server/providers/geminiAdapter.ts
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// server/providers/types.ts
var ProviderHttpError = class extends Error {
  constructor(message, statusCode, retryAfterHeader) {
    super(message);
    this.name = "ProviderHttpError";
    this.statusCode = statusCode;
    this.retryAfterHeader = retryAfterHeader;
  }
};
function estimateTokensRough(text) {
  return Math.max(1, Math.ceil(text.length / 4));
}
function formatAttachmentsAsContext(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) return "";
  const notes = [];
  for (const att of attachments.slice(0, 5)) {
    if (!att || typeof att.name !== "string") continue;
    if (att.kind === "text" && typeof att.data === "string") {
      notes.push(
        `--- Attached file: ${att.name} ---
${att.data.slice(0, 12e4)}
--- End of ${att.name} ---`
      );
    } else if (att.kind === "pdf") {
      notes.push(`[Attached PDF document: ${att.name} (${att.size} bytes)]`);
    } else if (att.kind === "image") {
      notes.push(`[Attached image: ${att.name}]`);
    }
  }
  return notes.join("\n\n");
}

// server/providers/geminiAdapter.ts
var MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
var ALLOWED_BINARY_MIMES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf"
]);
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ProviderHttpError("GEMINI_API_KEY is not configured on the server.", 401);
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function buildGeminiContents(messages) {
  const contents = [];
  for (const msg of messages) {
    const parts = [];
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments.slice(0, 5)) {
        if (!att || typeof att.data !== "string" || typeof att.name !== "string") continue;
        if (typeof att.size === "number" && att.size > MAX_ATTACHMENT_BYTES) {
          throw new ProviderHttpError(`Attachment "${att.name}" exceeds the 10 MB size limit.`, 400);
        }
        if (att.kind === "image" || att.kind === "pdf") {
          const mime = (att.mimeType || "").toLowerCase();
          if (!ALLOWED_BINARY_MIMES.has(mime)) {
            throw new ProviderHttpError(`Unsupported binary attachment type: ${att.mimeType}`, 400);
          }
          parts.push({
            inlineData: {
              mimeType: mime === "image/jpg" ? "image/jpeg" : mime,
              data: att.data
            }
          });
        } else if (att.kind === "text") {
          parts.push({
            text: `--- Attached file: ${att.name} ---
${att.data.slice(0, 25e4)}
--- End of ${att.name} ---`
          });
        }
      }
    }
    if (typeof msg.content === "string" && msg.content.trim().length > 0) {
      parts.push({ text: msg.content });
    } else if (parts.length === 0) {
      parts.push({ text: "Please analyze the attached content." });
    }
    contents.push({
      role: msg.role === "assistant" ? "model" : "user",
      parts
    });
  }
  return contents;
}
function extractGeminiStatusCode(err) {
  const anyErr = err;
  if (typeof anyErr?.status === "number") return anyErr.status;
  if (typeof anyErr?.code === "number") return anyErr.code;
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) return 429;
  if (raw.includes("503") || raw.includes("UNAVAILABLE")) return 503;
  if (raw.includes("502")) return 502;
  if (raw.includes("504")) return 504;
  if (raw.includes("401") || raw.includes("API_KEY_INVALID")) return 401;
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED")) return 403;
  if (raw.includes("400")) return 400;
  return void 0;
}
function supportsThinkingLevel(modelId) {
  return modelId.startsWith("gemini-4-") && !modelId.includes("image") && !modelId.includes("tts");
}
var geminiAdapter = {
  id: "gemini",
  name: "Google Gemini",
  envVarName: "GEMINI_API_KEY",
  isConfigured: () => Boolean(process.env.GEMINI_API_KEY?.trim()),
  async streamChat(req) {
    const ai = getGeminiClient();
    const contents = buildGeminiContents(req.messages);
    const config = {
      systemInstruction: req.systemInstruction
    };
    if (supportsThinkingLevel(req.modelId)) {
      const level = req.thinkingDepth === "low" ? ThinkingLevel.LOW : req.thinkingDepth === "high" ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;
      config.thinkingConfig = { thinkingLevel: level };
    }
    if (req.webSearch) {
      config.tools = [{ googleSearch: {} }];
    }
    const seenUris = /* @__PURE__ */ new Set();
    const collectedSources = [];
    const collectedQueries = /* @__PURE__ */ new Set();
    let emittedText = "";
    let inputTokens = 0;
    let outputTokens = 0;
    try {
      const stream = await ai.models.generateContentStream({
        model: req.modelId,
        contents,
        config
      });
      for await (const chunk of stream) {
        if (req.signal?.aborted) break;
        if (chunk.text) {
          emittedText += chunk.text;
          req.onChunk(chunk.text);
        }
        const usageMeta = chunk.usageMetadata;
        if (usageMeta) {
          if (typeof usageMeta.promptTokenCount === "number") {
            inputTokens = usageMeta.promptTokenCount;
          }
          if (typeof usageMeta.candidatesTokenCount === "number") {
            outputTokens = usageMeta.candidatesTokenCount;
          }
        }
        const meta = chunk.candidates?.[0]?.groundingMetadata;
        if (meta && req.onGrounding) {
          if (Array.isArray(meta.webSearchQueries)) {
            for (const q of meta.webSearchQueries) {
              if (typeof q === "string" && q.trim()) collectedQueries.add(q.trim());
            }
          }
          if (Array.isArray(meta.groundingChunks)) {
            for (const gc of meta.groundingChunks) {
              const uri = gc?.web?.uri;
              const title = gc?.web?.title;
              if (typeof uri === "string" && /^https?:\/\//i.test(uri) && !seenUris.has(uri)) {
                seenUris.add(uri);
                collectedSources.push({
                  uri,
                  title: typeof title === "string" && title.trim() ? title.trim() : uri
                });
              }
            }
          }
        }
      }
      if ((collectedSources.length > 0 || collectedQueries.size > 0) && req.onGrounding) {
        req.onGrounding(collectedSources, Array.from(collectedQueries));
      }
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      throw new ProviderHttpError(msg, extractGeminiStatusCode(err));
    }
    if (inputTokens === 0) {
      inputTokens = estimateTokensRough(
        req.systemInstruction + req.messages.map((m) => m.content).join("\n")
      );
    }
    if (outputTokens === 0 && emittedText) {
      outputTokens = estimateTokensRough(emittedText);
    }
    return { inputTokens, outputTokens };
  },
  async generateText(req) {
    const ai = getGeminiClient();
    const config = {};
    if (req.systemInstruction) config.systemInstruction = req.systemInstruction;
    if (req.thinkingLow && supportsThinkingLevel(req.modelId)) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    if (req.jsonSchema) {
      config.responseMimeType = "application/json";
      config.responseSchema = req.jsonSchema;
    }
    try {
      const response = await ai.models.generateContent({
        model: req.modelId,
        contents: req.prompt,
        config
      });
      const text = response.text ?? "";
      const inputTokens = typeof response.usageMetadata?.promptTokenCount === "number" ? response.usageMetadata.promptTokenCount : estimateTokensRough((req.systemInstruction || "") + req.prompt);
      const outputTokens = typeof response.usageMetadata?.candidatesTokenCount === "number" ? response.usageMetadata.candidatesTokenCount : estimateTokensRough(text);
      return { text, usage: { inputTokens, outputTokens } };
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      throw new ProviderHttpError(msg, extractGeminiStatusCode(err));
    }
  },
  async probe(modelId) {
    const started = Date.now();
    if (!process.env.GEMINI_API_KEY?.trim()) {
      return {
        ok: false,
        latencyMs: 0,
        statusCode: 401,
        error: "GEMINI_API_KEY is not configured on the server."
      };
    }
    try {
      const ai = getGeminiClient();
      const config = {};
      if (supportsThinkingLevel(modelId)) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      await ai.models.generateContent({
        model: modelId,
        contents: "Reply with OK",
        config
      });
      return { ok: true, latencyMs: Date.now() - started, statusCode: 200 };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        statusCode: extractGeminiStatusCode(err),
        error: err instanceof Error ? err.message : String(err)
      };
    }
  }
};

// server/providers/openaiCompatible.ts
function buildOpenAIMessages(systemInstruction, messages, supportsVision) {
  const out = [];
  if (systemInstruction.trim()) {
    out.push({ role: "system", content: systemInstruction });
  }
  for (const msg of messages) {
    const role = msg.role === "assistant" ? "assistant" : "user";
    const textAttachments = (msg.attachments ?? []).filter((a) => a.kind === "text");
    const imageAttachments = supportsVision ? (msg.attachments ?? []).filter((a) => a.kind === "image" && a.data) : [];
    const pdfAttachments = (msg.attachments ?? []).filter((a) => a.kind === "pdf");
    let combinedText = msg.content || "";
    const extraNotes = formatAttachmentsAsContext(
      supportsVision ? [...textAttachments, ...pdfAttachments] : msg.attachments
    );
    if (extraNotes) {
      combinedText = combinedText ? `${extraNotes}

${combinedText}` : extraNotes;
    }
    if (role === "user" && imageAttachments.length > 0) {
      const parts = [];
      for (const img of imageAttachments.slice(0, 4)) {
        const mime = img.mimeType === "image/jpg" ? "image/jpeg" : img.mimeType || "image/png";
        parts.push({
          type: "image_url",
          image_url: { url: `data:${mime};base64,${img.data}` }
        });
      }
      parts.push({ type: "text", text: combinedText || "Please analyze the attached image." });
      out.push({ role: "user", content: parts });
    } else {
      out.push({
        role,
        content: combinedText || "Please analyze the attached content."
      });
    }
  }
  return out;
}
function extractErrorDetail(rawText, status) {
  try {
    const parsed = JSON.parse(rawText);
    const msg = parsed?.error?.message || parsed?.message || parsed?.detail || rawText;
    return typeof msg === "string" ? msg : JSON.stringify(msg);
  } catch {
    return rawText || `HTTP ${status}`;
  }
}
function createOpenAICompatibleAdapter(opts) {
  const getApiKey = () => {
    const val = process.env[opts.envVarName];
    if (!val || !val.trim()) {
      throw new ProviderHttpError(
        `${opts.envVarName} is not configured on the server.`,
        401
      );
    }
    return val.trim();
  };
  return {
    id: opts.id,
    name: opts.name,
    envVarName: opts.envVarName,
    isConfigured: () => Boolean(process.env[opts.envVarName]?.trim()),
    async streamChat(req) {
      const apiKey = getApiKey();
      const messages = buildOpenAIMessages(
        req.systemInstruction,
        req.messages,
        Boolean(req.supportsVision)
      );
      const payload = {
        model: req.modelId,
        messages,
        stream: true
      };
      if (opts.supportsStreamUsage !== false) {
        payload.stream_options = { include_usage: true };
      }
      const response = await fetch(opts.endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...opts.extraHeaders ?? {}
        },
        body: JSON.stringify(payload),
        signal: req.signal
      });
      if (!response.ok) {
        const rawErr = await response.text().catch(() => "");
        throw new ProviderHttpError(
          extractErrorDetail(rawErr, response.status),
          response.status,
          response.headers.get("retry-after")
        );
      }
      const reader = response.body?.getReader();
      if (!reader) {
        throw new ProviderHttpError("Streaming body unavailable from provider.", 502);
      }
      const decoder = new TextDecoder();
      let buffer = "";
      let emittedText = "";
      let inputTokens = 0;
      let outputTokens = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const dataStr = line.slice(5).trim();
          if (!dataStr || dataStr === "[DONE]") continue;
          try {
            const parsed = JSON.parse(dataStr);
            const deltaText = parsed?.choices?.[0]?.delta?.content;
            if (typeof deltaText === "string" && deltaText.length > 0) {
              emittedText += deltaText;
              req.onChunk(deltaText);
            }
            if (parsed?.usage) {
              if (typeof parsed.usage.prompt_tokens === "number") {
                inputTokens = parsed.usage.prompt_tokens;
              }
              if (typeof parsed.usage.completion_tokens === "number") {
                outputTokens = parsed.usage.completion_tokens;
              }
            }
          } catch {
          }
        }
      }
      if (inputTokens === 0) {
        inputTokens = estimateTokensRough(
          req.systemInstruction + req.messages.map((m) => m.content).join("\n")
        );
      }
      if (outputTokens === 0 && emittedText) {
        outputTokens = estimateTokensRough(emittedText);
      }
      return { inputTokens, outputTokens };
    },
    async generateText(req) {
      const apiKey = getApiKey();
      const messages = [];
      let systemText = req.systemInstruction || "";
      if (req.jsonSchema) {
        systemText = `${systemText}
Return valid raw JSON only matching the requested schema, with no markdown fences.`.trim();
      }
      if (systemText) {
        messages.push({ role: "system", content: systemText });
      }
      messages.push({ role: "user", content: req.prompt });
      const payload = {
        model: req.modelId,
        messages,
        stream: false
      };
      if (req.jsonSchema) {
        payload.response_format = { type: "json_object" };
      }
      const response = await fetch(opts.endpointUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          ...opts.extraHeaders ?? {}
        },
        body: JSON.stringify(payload),
        signal: req.signal
      });
      if (!response.ok) {
        const rawErr = await response.text().catch(() => "");
        throw new ProviderHttpError(
          extractErrorDetail(rawErr, response.status),
          response.status,
          response.headers.get("retry-after")
        );
      }
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content ?? "";
      const inputTokens = typeof data?.usage?.prompt_tokens === "number" ? data.usage.prompt_tokens : estimateTokensRough(systemText + req.prompt);
      const outputTokens = typeof data?.usage?.completion_tokens === "number" ? data.usage.completion_tokens : estimateTokensRough(text);
      return { text, usage: { inputTokens, outputTokens } };
    },
    async probe(modelId) {
      const started = Date.now();
      if (!process.env[opts.envVarName]?.trim()) {
        return {
          ok: false,
          latencyMs: 0,
          statusCode: 401,
          error: `${opts.envVarName} is not configured on the server.`
        };
      }
      try {
        const apiKey = getApiKey();
        const body = {
          model: modelId,
          messages: [{ role: "user", content: "Reply with OK" }],
          stream: false
        };
        if (opts.useMaxCompletionTokens) {
          body.max_completion_tokens = 8;
        } else {
          body.max_tokens = 8;
        }
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12e3);
        try {
          const response = await fetch(opts.endpointUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
              ...opts.extraHeaders ?? {}
            },
            body: JSON.stringify(body),
            signal: controller.signal
          });
          const latencyMs = Date.now() - started;
          if (!response.ok) {
            const rawErr = await response.text().catch(() => "");
            return {
              ok: false,
              latencyMs,
              statusCode: response.status,
              error: extractErrorDetail(rawErr, response.status),
              retryAfterHeader: response.headers.get("retry-after")
            };
          }
          return { ok: true, latencyMs, statusCode: response.status };
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        return {
          ok: false,
          latencyMs: Date.now() - started,
          error: err instanceof Error ? err.message : String(err)
        };
      }
    }
  };
}

// server/providers/openaiAdapter.ts
var openaiAdapter = createOpenAICompatibleAdapter({
  id: "openai",
  name: "OpenAI",
  envVarName: "OPENAI_API_KEY",
  endpointUrl: "https://api.openai.com/v1/chat/completions",
  useMaxCompletionTokens: true
});

// server/providers/anthropicAdapter.ts
var ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
var ANTHROPIC_VERSION = "2023-06-01";
function buildAnthropicMessages(messages) {
  const out = [];
  for (const msg of messages) {
    const role = msg.role === "assistant" ? "assistant" : "user";
    const textAttachments = (msg.attachments ?? []).filter((a) => a.kind === "text");
    const pdfAttachments = (msg.attachments ?? []).filter((a) => a.kind === "pdf");
    const imageAttachments = (msg.attachments ?? []).filter((a) => a.kind === "image" && a.data);
    let textBody = msg.content || "";
    const extraContext = formatAttachmentsAsContext([...textAttachments, ...pdfAttachments]);
    if (extraContext) {
      textBody = textBody ? `${extraContext}

${textBody}` : extraContext;
    }
    if (role === "user" && imageAttachments.length > 0) {
      const blocks = [];
      for (const img of imageAttachments.slice(0, 4)) {
        const mediaType = img.mimeType === "image/jpg" ? "image/jpeg" : img.mimeType || "image/png";
        blocks.push({
          type: "image",
          source: {
            type: "base64",
            media_type: mediaType,
            data: img.data
          }
        });
      }
      blocks.push({ type: "text", text: textBody || "Please analyze the attached image." });
      out.push({ role: "user", content: blocks });
    } else {
      out.push({ role, content: textBody || "Please analyze the attached content." });
    }
  }
  return out;
}
function parseAnthropicError(raw, status) {
  try {
    const j = JSON.parse(raw);
    return j?.error?.message || j?.message || raw || `HTTP ${status}`;
  } catch {
    return raw || `HTTP ${status}`;
  }
}
var anthropicAdapter = {
  id: "anthropic",
  name: "Anthropic Claude",
  envVarName: "ANTHROPIC_API_KEY",
  isConfigured: () => Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
  async streamChat(req) {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError("ANTHROPIC_API_KEY is not configured on the server.", 401);
    }
    const response = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION
      },
      body: JSON.stringify({
        model: req.modelId,
        max_tokens: 4096,
        system: req.systemInstruction,
        messages: buildAnthropicMessages(req.messages),
        stream: true
      }),
      signal: req.signal
    });
    if (!response.ok) {
      const raw = await response.text().catch(() => "");
      throw new ProviderHttpError(
        parseAnthropicError(raw, response.status),
        response.status,
        response.headers.get("retry-after")
      );
    }
    const reader = response.body?.getReader();
    if (!reader) {
      throw new ProviderHttpError("Streaming body unavailable from Anthropic.", 502);
    }
    const decoder = new TextDecoder();
    let buffer = "";
    let emitted = "";
    let inputTokens = 0;
    let outputTokens = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const jsonPart = line.slice(5).trim();
        if (!jsonPart) continue;
        try {
          const evt = JSON.parse(jsonPart);
          if (evt.type === "message_start" && typeof evt.message?.usage?.input_tokens === "number") {
            inputTokens = evt.message.usage.input_tokens;
          } else if (evt.type === "content_block_delta" && evt.delta?.type === "text_delta" && typeof evt.delta.text === "string") {
            emitted += evt.delta.text;
            req.onChunk(evt.delta.text);
          } else if (evt.type === "message_delta" && typeof evt.usage?.output_tokens === "number") {
            outputTokens = evt.usage.output_tokens;
          }
        } catch {
        }
      }
    }
    if (inputTokens === 0) {
      inputTokens = estimateTokensRough(
        req.systemInstruction + req.messages.map((m) => m.content).join("\n")
      );
    }
    if (outputTokens === 0 && emitted) {
      outputTokens = estimateTokensRough(emitted);
    }
    return { inputTokens, outputTokens };
  },
  async generateText(req) {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError("ANTHROPIC_API_KEY is not configured on the server.", 401);
    }
    const systemText = req.jsonSchema ? `${req.systemInstruction || ""}
Return valid raw JSON only matching the requested structure, with no markdown fences.`.trim() : req.systemInstruction || "";
    const response = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION
      },
      body: JSON.stringify({
        model: req.modelId,
        max_tokens: 4096,
        ...systemText ? { system: systemText } : {},
        messages: [{ role: "user", content: req.prompt }]
      }),
      signal: req.signal
    });
    if (!response.ok) {
      const raw = await response.text().catch(() => "");
      throw new ProviderHttpError(
        parseAnthropicError(raw, response.status),
        response.status,
        response.headers.get("retry-after")
      );
    }
    const data = await response.json();
    const text = Array.isArray(data?.content) ? data.content.filter((b) => b.type === "text").map((b) => b.text || "").join("") : "";
    return {
      text,
      usage: {
        inputTokens: data?.usage?.input_tokens ?? estimateTokensRough(systemText + req.prompt),
        outputTokens: data?.usage?.output_tokens ?? estimateTokensRough(text)
      }
    };
  },
  async probe(modelId) {
    const started = Date.now();
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        latencyMs: 0,
        statusCode: 401,
        error: "ANTHROPIC_API_KEY is not configured on the server."
      };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12e3);
    try {
      const response = await fetch(ANTHROPIC_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": ANTHROPIC_VERSION
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 8,
          messages: [{ role: "user", content: "Reply with OK" }]
        }),
        signal: controller.signal
      });
      const latencyMs = Date.now() - started;
      if (!response.ok) {
        const raw = await response.text().catch(() => "");
        return {
          ok: false,
          latencyMs,
          statusCode: response.status,
          error: parseAnthropicError(raw, response.status),
          retryAfterHeader: response.headers.get("retry-after")
        };
      }
      return { ok: true, latencyMs, statusCode: response.status };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : String(err)
      };
    } finally {
      clearTimeout(timer);
    }
  }
};

// server/providers/groqAdapter.ts
var groqAdapter = createOpenAICompatibleAdapter({
  id: "groq",
  name: "Groq",
  envVarName: "GROQ_API_KEY",
  endpointUrl: "https://api.groq.com/openai/v1/chat/completions"
});

// server/providers/mistralAdapter.ts
var mistralAdapter = createOpenAICompatibleAdapter({
  id: "mistral",
  name: "Mistral AI",
  envVarName: "MISTRAL_API_KEY",
  endpointUrl: "https://api.mistral.ai/v1/chat/completions",
  supportsStreamUsage: false
});

// server/providers/deepseekAdapter.ts
var deepseekAdapter = createOpenAICompatibleAdapter({
  id: "deepseek",
  name: "DeepSeek",
  envVarName: "DEEPSEEK_API_KEY",
  endpointUrl: "https://api.deepseek.com/chat/completions"
});

// server/providers/xaiAdapter.ts
var xaiAdapter = createOpenAICompatibleAdapter({
  id: "xai",
  name: "xAI (Grok)",
  envVarName: "XAI_API_KEY",
  endpointUrl: "https://api.x.ai/v1/chat/completions"
});

// server/providers/cohereAdapter.ts
var COHERE_V2_URL = "https://api.cohere.com/v2/chat";
function buildCohereMessages(systemInstruction, messages) {
  const out = [];
  if (systemInstruction.trim()) {
    out.push({ role: "system", content: systemInstruction });
  }
  for (const msg of messages) {
    const role = msg.role === "assistant" ? "assistant" : "user";
    const extra = formatAttachmentsAsContext(msg.attachments);
    const content = extra ? `${extra}

${msg.content || ""}`.trim() : msg.content || "";
    out.push({ role, content: content || "Please respond." });
  }
  return out;
}
function parseCohereError(raw, status) {
  try {
    const j = JSON.parse(raw);
    return j?.message || j?.error?.message || raw || `HTTP ${status}`;
  } catch {
    return raw || `HTTP ${status}`;
  }
}
var cohereAdapter = {
  id: "cohere",
  name: "Cohere",
  envVarName: "COHERE_API_KEY",
  isConfigured: () => Boolean(process.env.COHERE_API_KEY?.trim()),
  async streamChat(req) {
    const apiKey = process.env.COHERE_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError("COHERE_API_KEY is not configured on the server.", 401);
    }
    const response = await fetch(COHERE_V2_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: req.modelId,
        messages: buildCohereMessages(req.systemInstruction, req.messages),
        stream: true
      }),
      signal: req.signal
    });
    if (!response.ok) {
      const raw = await response.text().catch(() => "");
      throw new ProviderHttpError(
        parseCohereError(raw, response.status),
        response.status,
        response.headers.get("retry-after")
      );
    }
    const reader = response.body?.getReader();
    if (!reader) {
      throw new ProviderHttpError("Streaming body unavailable from Cohere.", 502);
    }
    const decoder = new TextDecoder();
    let buffer = "";
    let emitted = "";
    let inputTokens = 0;
    let outputTokens = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const jsonPart = line.slice(5).trim();
        if (!jsonPart || jsonPart === "[DONE]") continue;
        try {
          const evt = JSON.parse(jsonPart);
          if (evt.type === "content-delta") {
            const deltaText = evt?.delta?.message?.content?.text;
            if (typeof deltaText === "string" && deltaText.length > 0) {
              emitted += deltaText;
              req.onChunk(deltaText);
            }
          } else if (evt.type === "message-end") {
            const billed = evt?.delta?.usage?.billed_units || evt?.delta?.usage?.tokens;
            if (typeof billed?.input_tokens === "number") inputTokens = billed.input_tokens;
            if (typeof billed?.output_tokens === "number") outputTokens = billed.output_tokens;
          }
        } catch {
        }
      }
    }
    if (inputTokens === 0) {
      inputTokens = estimateTokensRough(
        req.systemInstruction + req.messages.map((m) => m.content).join("\n")
      );
    }
    if (outputTokens === 0 && emitted) {
      outputTokens = estimateTokensRough(emitted);
    }
    return { inputTokens, outputTokens };
  },
  async generateText(req) {
    const apiKey = process.env.COHERE_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError("COHERE_API_KEY is not configured on the server.", 401);
    }
    const sys = req.jsonSchema ? `${req.systemInstruction || ""}
Return valid raw JSON only matching the requested schema, with no markdown fences.`.trim() : req.systemInstruction || "";
    const messages = [];
    if (sys) messages.push({ role: "system", content: sys });
    messages.push({ role: "user", content: req.prompt });
    const response = await fetch(COHERE_V2_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: req.modelId,
        messages,
        stream: false
      }),
      signal: req.signal
    });
    if (!response.ok) {
      const raw = await response.text().catch(() => "");
      throw new ProviderHttpError(
        parseCohereError(raw, response.status),
        response.status,
        response.headers.get("retry-after")
      );
    }
    const data = await response.json();
    const text = Array.isArray(data?.message?.content) ? data.message.content.map((c) => c.text || "").join("") : "";
    const tokens = data?.usage?.tokens || data?.usage?.billed_units;
    return {
      text,
      usage: {
        inputTokens: tokens?.input_tokens ?? estimateTokensRough(sys + req.prompt),
        outputTokens: tokens?.output_tokens ?? estimateTokensRough(text)
      }
    };
  },
  async probe(modelId) {
    const started = Date.now();
    const apiKey = process.env.COHERE_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        latencyMs: 0,
        statusCode: 401,
        error: "COHERE_API_KEY is not configured on the server."
      };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12e3);
    try {
      const response = await fetch(COHERE_V2_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: "user", content: "Reply with OK" }],
          max_tokens: 8,
          stream: false
        }),
        signal: controller.signal
      });
      const latencyMs = Date.now() - started;
      if (!response.ok) {
        const raw = await response.text().catch(() => "");
        return {
          ok: false,
          latencyMs,
          statusCode: response.status,
          error: parseCohereError(raw, response.status),
          retryAfterHeader: response.headers.get("retry-after")
        };
      }
      return { ok: true, latencyMs, statusCode: response.status };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : String(err)
      };
    } finally {
      clearTimeout(timer);
    }
  }
};

// server/providers/openrouterAdapter.ts
var openrouterAdapter = createOpenAICompatibleAdapter({
  id: "openrouter",
  name: "OpenRouter",
  envVarName: "OPENROUTER_API_KEY",
  endpointUrl: "https://openrouter.ai/api/v1/chat/completions",
  extraHeaders: {
    "X-Title": "My AI"
  }
});

// server/providers/togetherAdapter.ts
var togetherAdapter = createOpenAICompatibleAdapter({
  id: "together",
  name: "Together AI",
  envVarName: "TOGETHER_API_KEY",
  endpointUrl: "https://api.together.xyz/v1/chat/completions"
});

// server/providers/fireworksAdapter.ts
var fireworksAdapter = createOpenAICompatibleAdapter({
  id: "fireworks",
  name: "Fireworks AI",
  envVarName: "FIREWORKS_API_KEY",
  endpointUrl: "https://api.fireworks.ai/inference/v1/chat/completions"
});

// server/providers/cerebrasAdapter.ts
var cerebrasAdapter = createOpenAICompatibleAdapter({
  id: "cerebras",
  name: "Cerebras",
  envVarName: "CEREBRAS_API_KEY",
  endpointUrl: "https://api.cerebras.ai/v1/chat/completions"
});

// server/providers/index.ts
var ADAPTER_REGISTRY = {
  gemini: geminiAdapter,
  openai: openaiAdapter,
  anthropic: anthropicAdapter,
  groq: groqAdapter,
  mistral: mistralAdapter,
  deepseek: deepseekAdapter,
  xai: xaiAdapter,
  cohere: cohereAdapter,
  openrouter: openrouterAdapter,
  together: togetherAdapter,
  fireworks: fireworksAdapter,
  cerebras: cerebrasAdapter
};
function getProviderAdapter(providerId) {
  const adapter = ADAPTER_REGISTRY[providerId];
  if (!adapter) {
    throw new Error(`Unsupported provider "${providerId}".`);
  }
  return adapter;
}

// server/modelRouter.ts
var STATE_FILE_PATH = path.resolve(process.cwd(), ".my-ai-router-state.json");
function sleep(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
function buildInitialState() {
  const slots = createDefault12Slots();
  const statuses = {};
  for (const slot of slots) {
    const adapter = getProviderAdapter(slot.provider);
    const configured = adapter.isConfigured();
    statuses[slot.id] = {
      slotId: slot.id,
      status: configured ? "untested" : "missing_key",
      credentialConfigured: configured,
      envVarName: adapter.envVarName,
      lastTestedAt: null,
      lastUsedAt: null,
      lastLatencyMs: null,
      lastError: configured ? null : `${adapter.envVarName} is not configured on the server.`,
      cooldownUntil: null
    };
  }
  return {
    slots,
    statuses,
    routingMode: "auto",
    manualSlotId: "slot-1",
    spendingLimits: createDefaultSpendingLimits(),
    usage: createEmptyUsageLedger()
  };
}
var ModelRouterService = class {
  constructor() {
    this.state = this.loadState();
    this.reconcileRuntimeCredentials();
  }
  loadState() {
    const fallback = buildInitialState();
    try {
      if (!fs.existsSync(STATE_FILE_PATH)) {
        return fallback;
      }
      const raw = fs.readFileSync(STATE_FILE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      const slotsCheck = validateSlotsPayload(parsed.slots);
      const slots = slotsCheck.valid ? slotsCheck.slots : fallback.slots;
      const statuses = { ...fallback.statuses };
      if (parsed.statuses && typeof parsed.statuses === "object") {
        for (const slot of slots) {
          const prev = parsed.statuses[slot.id];
          if (prev && typeof prev === "object") {
            statuses[slot.id] = {
              slotId: slot.id,
              status: prev.status || "untested",
              credentialConfigured: false,
              envVarName: getProviderMeta(slot.provider).envVarName,
              lastTestedAt: typeof prev.lastTestedAt === "number" ? prev.lastTestedAt : null,
              lastUsedAt: typeof prev.lastUsedAt === "number" ? prev.lastUsedAt : null,
              lastLatencyMs: typeof prev.lastLatencyMs === "number" ? prev.lastLatencyMs : null,
              lastError: typeof prev.lastError === "string" ? prev.lastError : null,
              cooldownUntil: typeof prev.cooldownUntil === "number" ? prev.cooldownUntil : null
            };
          }
        }
      }
      const limits = parsed.spendingLimits;
      const spendingLimits = limits && typeof limits === "object" ? {
        dailyLimitUsd: Math.max(0, Number(limits.dailyLimitUsd) || 0),
        monthlyLimitUsd: Math.max(0, Number(limits.monthlyLimitUsd) || 0),
        hardStopOnLimit: limits.hardStopOnLimit !== false
      } : fallback.spendingLimits;
      const usage = parsed.usage && typeof parsed.usage === "object" ? rollUsagePeriodIfNeeded({
        ...createEmptyUsageLedger(),
        ...parsed.usage,
        bySlot: parsed.usage.bySlot && typeof parsed.usage.bySlot === "object" ? parsed.usage.bySlot : {}
      }) : fallback.usage;
      const manualSlotId = typeof parsed.manualSlotId === "string" && slots.some((s) => s.id === parsed.manualSlotId) ? parsed.manualSlotId : "slot-1";
      return {
        slots,
        statuses,
        routingMode: parsed.routingMode === "manual" ? "manual" : "auto",
        manualSlotId,
        spendingLimits,
        usage
      };
    } catch {
      return fallback;
    }
  }
  saveState() {
    try {
      const tmp = `${STATE_FILE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), "utf8");
      fs.renameSync(tmp, STATE_FILE_PATH);
    } catch (err) {
      console.error("Failed to persist model router state:", err);
    }
  }
  /**
   * Synchronizes credential availability from server env vars.
   * Never marks a slot 'connected' unless a live API test/call actually succeeded.
   */
  reconcileRuntimeCredentials(nowMs = Date.now()) {
    this.state.usage = rollUsagePeriodIfNeeded(this.state.usage, nowMs);
    for (const slot of this.state.slots) {
      const adapter = getProviderAdapter(slot.provider);
      const configured = adapter.isConfigured();
      const existing = this.state.statuses[slot.id] ?? {
        slotId: slot.id,
        status: "untested",
        credentialConfigured: configured,
        envVarName: adapter.envVarName,
        lastTestedAt: null,
        lastUsedAt: null,
        lastLatencyMs: null,
        lastError: null,
        cooldownUntil: null
      };
      let nextStatus = existing.status;
      let nextCooldown = existing.cooldownUntil;
      let nextError = existing.lastError;
      if (nextCooldown && nextCooldown <= nowMs) {
        nextCooldown = null;
        if (nextStatus === "rate_limited") {
          nextStatus = existing.lastTestedAt ? "connected" : "untested";
          nextError = null;
        }
      }
      if (!slot.enabled) {
        nextStatus = "disabled";
      } else if (!configured) {
        nextStatus = "missing_key";
        nextError = `${adapter.envVarName} is not configured on the server.`;
        nextCooldown = null;
      } else if (nextStatus === "missing_key" || nextStatus === "disabled") {
        nextStatus = "untested";
        nextError = null;
      }
      if (nextStatus === "connected" && !existing.lastTestedAt && !existing.lastUsedAt) {
        nextStatus = "untested";
      }
      this.state.statuses[slot.id] = {
        ...existing,
        slotId: slot.id,
        credentialConfigured: configured,
        envVarName: adapter.envVarName,
        status: nextStatus,
        lastError: nextError,
        cooldownUntil: nextCooldown
      };
    }
  }
  getPublicState() {
    this.reconcileRuntimeCredentials();
    return {
      slots: this.state.slots.map((s) => ({ ...s })),
      statuses: { ...this.state.statuses },
      providers: PROVIDER_CATALOG,
      routingMode: this.state.routingMode,
      manualSlotId: this.state.manualSlotId,
      spendingLimits: { ...this.state.spendingLimits },
      usage: {
        ...this.state.usage,
        bySlot: { ...this.state.usage.bySlot }
      }
    };
  }
  updateConfig(payload) {
    if (payload.slots !== void 0) {
      const check = validateSlotsPayload(payload.slots);
      if (!check.valid) {
        throw new Error(check.error);
      }
      const prevById = new Map(this.state.slots.map((s) => [s.id, s]));
      this.state.slots = check.slots;
      for (const nextSlot of check.slots) {
        const prevSlot = prevById.get(nextSlot.id);
        const changedTarget = !prevSlot || prevSlot.provider !== nextSlot.provider || prevSlot.modelId !== nextSlot.modelId;
        if (changedTarget) {
          const adapter = getProviderAdapter(nextSlot.provider);
          const configured = adapter.isConfigured();
          this.state.statuses[nextSlot.id] = {
            slotId: nextSlot.id,
            status: !nextSlot.enabled ? "disabled" : configured ? "untested" : "missing_key",
            credentialConfigured: configured,
            envVarName: adapter.envVarName,
            lastTestedAt: null,
            lastUsedAt: null,
            lastLatencyMs: null,
            lastError: configured ? null : `${adapter.envVarName} is not configured on the server.`,
            cooldownUntil: null
          };
        }
      }
    }
    if (payload.routingMode === "auto" || payload.routingMode === "manual") {
      this.state.routingMode = payload.routingMode;
    }
    if (typeof payload.manualSlotId === "string" && this.state.slots.some((s) => s.id === payload.manualSlotId)) {
      this.state.manualSlotId = payload.manualSlotId;
    }
    if (payload.spendingLimits && typeof payload.spendingLimits === "object") {
      const l = payload.spendingLimits;
      this.state.spendingLimits = {
        dailyLimitUsd: l.dailyLimitUsd !== void 0 ? Math.max(0, Number(l.dailyLimitUsd) || 0) : this.state.spendingLimits.dailyLimitUsd,
        monthlyLimitUsd: l.monthlyLimitUsd !== void 0 ? Math.max(0, Number(l.monthlyLimitUsd) || 0) : this.state.spendingLimits.monthlyLimitUsd,
        hardStopOnLimit: l.hardStopOnLimit !== void 0 ? Boolean(l.hardStopOnLimit) : this.state.spendingLimits.hardStopOnLimit
      };
    }
    this.reconcileRuntimeCredentials();
    this.saveState();
    return this.getPublicState();
  }
  resetUsage() {
    this.state.usage = createEmptyUsageLedger();
    this.saveState();
    return this.getPublicState();
  }
  async testSlot(slotId) {
    this.reconcileRuntimeCredentials();
    const slot = this.state.slots.find((s) => s.id === slotId);
    if (!slot) {
      throw new Error(`Unknown model slot "${slotId}".`);
    }
    const adapter = getProviderAdapter(slot.provider);
    const result = await adapter.probe(slot.modelId);
    const now = Date.now();
    const prev = this.state.statuses[slot.id];
    let nextStatus = "error";
    let cooldownUntil = null;
    if (!adapter.isConfigured()) {
      nextStatus = "missing_key";
    } else if (result.ok) {
      nextStatus = slot.enabled ? "connected" : "disabled";
    } else {
      const classified = classifyProviderError(
        result.statusCode,
        result.error || "",
        result.retryAfterHeader,
        now
      );
      if (classified.category === "non_retryable_auth") {
        nextStatus = "invalid_key";
      } else if (classified.category === "retryable_rate_limit") {
        nextStatus = "rate_limited";
        cooldownUntil = now + (classified.retryAfterMs ?? 3e4);
      } else {
        nextStatus = "error";
      }
    }
    const updatedStatus = {
      ...prev,
      slotId: slot.id,
      status: nextStatus,
      credentialConfigured: adapter.isConfigured(),
      envVarName: adapter.envVarName,
      lastTestedAt: now,
      lastLatencyMs: result.latencyMs,
      lastError: result.ok ? null : result.error || "Probe failed.",
      cooldownUntil
    };
    this.state.statuses[slot.id] = updatedStatus;
    this.saveState();
    return { slotId: slot.id, result, status: updatedStatus };
  }
  async testAllConfigured() {
    this.reconcileRuntimeCredentials();
    const results = [];
    for (const slot of this.state.slots) {
      const st = this.state.statuses[slot.id];
      if (!slot.enabled || !st?.credentialConfigured) {
        continue;
      }
      results.push(await this.testSlot(slot.id));
    }
    return results;
  }
  recordSuccessUsage(slot, usage, latencyMs) {
    const now = Date.now();
    this.state.usage = rollUsagePeriodIfNeeded(this.state.usage, now);
    const costUsd = calculateUsageCostUsd(usage.inputTokens, usage.outputTokens, slot);
    const prevSlotUsage = this.state.usage.bySlot[slot.id] ?? {
      requests: 0,
      failures: 0,
      fallbacksFrom: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0
    };
    this.state.usage = {
      ...this.state.usage,
      totalRequests: this.state.usage.totalRequests + 1,
      totalInputTokens: this.state.usage.totalInputTokens + usage.inputTokens,
      totalOutputTokens: this.state.usage.totalOutputTokens + usage.outputTokens,
      totalCostUsd: Number((this.state.usage.totalCostUsd + costUsd).toFixed(6)),
      dailyCostUsd: Number((this.state.usage.dailyCostUsd + costUsd).toFixed(6)),
      monthlyCostUsd: Number((this.state.usage.monthlyCostUsd + costUsd).toFixed(6)),
      bySlot: {
        ...this.state.usage.bySlot,
        [slot.id]: {
          ...prevSlotUsage,
          requests: prevSlotUsage.requests + 1,
          inputTokens: prevSlotUsage.inputTokens + usage.inputTokens,
          outputTokens: prevSlotUsage.outputTokens + usage.outputTokens,
          costUsd: Number((prevSlotUsage.costUsd + costUsd).toFixed(6))
        }
      }
    };
    const st = this.state.statuses[slot.id];
    if (st) {
      this.state.statuses[slot.id] = {
        ...st,
        status: slot.enabled ? "connected" : "disabled",
        lastTestedAt: st.lastTestedAt ?? now,
        lastUsedAt: now,
        lastLatencyMs: latencyMs,
        lastError: null,
        cooldownUntil: null
      };
    }
    this.saveState();
    return costUsd;
  }
  recordFailure(slot, statusCode, rawError, retryAfterHeader, willFallback) {
    const now = Date.now();
    const classified = classifyProviderError(statusCode, rawError, retryAfterHeader, now);
    const prevSlotUsage = this.state.usage.bySlot[slot.id] ?? {
      requests: 0,
      failures: 0,
      fallbacksFrom: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0
    };
    this.state.usage = {
      ...this.state.usage,
      bySlot: {
        ...this.state.usage.bySlot,
        [slot.id]: {
          ...prevSlotUsage,
          failures: prevSlotUsage.failures + 1,
          fallbacksFrom: prevSlotUsage.fallbacksFrom + (willFallback ? 1 : 0)
        }
      }
    };
    const st = this.state.statuses[slot.id];
    if (st) {
      let nextStatus = st.status;
      let cooldownUntil = st.cooldownUntil;
      if (classified.category === "non_retryable_auth") {
        nextStatus = "invalid_key";
      } else if (classified.category === "retryable_rate_limit") {
        nextStatus = "rate_limited";
        cooldownUntil = now + (classified.retryAfterMs ?? 3e4);
      } else if (classified.category === "retryable_availability") {
        nextStatus = "error";
        cooldownUntil = now + (classified.retryAfterMs ?? 1e4);
      } else {
        nextStatus = "error";
      }
      this.state.statuses[slot.id] = {
        ...st,
        status: nextStatus,
        lastError: rawError || classified.userMessage,
        cooldownUntil
      };
    }
    this.saveState();
    return classified;
  }
  resolveCandidates(opts) {
    this.reconcileRuntimeCredentials();
    const mode = opts.routingMode === "manual" || opts.routingMode === "auto" ? opts.routingMode : this.state.routingMode;
    let manualSlotId = opts.manualSlotId || this.state.manualSlotId;
    if (!opts.manualSlotId && opts.legacyModel && mode === "manual") {
      const matched = this.state.slots.find((s) => s.modelId === opts.legacyModel);
      if (matched) manualSlotId = matched.id;
    }
    let candidates = selectCandidateSlots(
      this.state.slots,
      this.state.statuses,
      mode,
      manualSlotId
    );
    if (mode === "auto" && !opts.manualSlotId && opts.legacyModel && candidates.length > 1) {
      const idx = candidates.findIndex((c) => c.modelId === opts.legacyModel);
      if (idx > 0) {
        const preferred = candidates[idx];
        candidates = [preferred, ...candidates.slice(0, idx), ...candidates.slice(idx + 1)];
      }
    }
    return { mode, candidates };
  }
  async streamChat(params) {
    this.reconcileRuntimeCredentials();
    const limitCheck = checkSpendingLimit(this.state.usage, this.state.spendingLimits);
    if (!limitCheck.allowed) {
      throw new ProviderHttpError(limitCheck.reason || "Spending limit reached.", 429);
    }
    const { mode, candidates } = this.resolveCandidates({
      routingMode: params.routingMode,
      manualSlotId: params.manualSlotId,
      legacyModel: params.legacyModel
    });
    if (candidates.length === 0) {
      const manualSlot = this.state.slots.find(
        (s) => s.id === (params.manualSlotId || this.state.manualSlotId)
      );
      if (mode === "manual" && manualSlot) {
        const meta = getProviderMeta(manualSlot.provider);
        throw new ProviderHttpError(
          !manualSlot.enabled ? `Slot ${manualSlot.slotNumber} (${manualSlot.modelId}) is disabled. Enable it or switch to Auto mode.` : `${meta.name} (${meta.envVarName}) is not configured on the server. Add the secret or switch to Auto mode.`,
          401
        );
      }
      throw new ProviderHttpError(
        "No enabled AI provider slots have configured server credentials. Check the Model Status Dashboard.",
        401
      );
    }
    const attemptedSlotIds = /* @__PURE__ */ new Set();
    const attempts = [];
    let firstFailedSlot;
    let lastErrorMessage = "All configured AI provider slots failed.";
    let attemptCounter = 0;
    for (let i = 0; i < candidates.length && attemptCounter < MODEL_SLOT_COUNT + 4; i++) {
      const slot = candidates[i];
      if (attemptedSlotIds.has(slot.id)) continue;
      attemptedSlotIds.add(slot.id);
      attemptCounter++;
      const adapter = getProviderAdapter(slot.provider);
      const startedAt = Date.now();
      let emittedAnyChunk = false;
      let providerNotified = false;
      const buildMeta = (usage, costUsd) => ({
        slotId: slot.id,
        slotNumber: slot.slotNumber,
        provider: slot.provider,
        providerName: adapter.name,
        modelId: slot.modelId,
        routingMode: mode,
        fallbackUsed: Boolean(firstFailedSlot && firstFailedSlot.id !== slot.id),
        fallbackFromSlotId: firstFailedSlot?.id,
        fallbackFromModelId: firstFailedSlot?.modelId,
        attemptsCount: attempts.length + 1,
        inputTokens: usage?.inputTokens,
        outputTokens: usage?.outputTokens,
        estimatedCostUsd: costUsd
      });
      try {
        const usage = await adapter.streamChat({
          modelId: slot.modelId,
          systemInstruction: params.systemInstruction,
          messages: params.messages,
          webSearch: params.webSearch,
          thinkingDepth: params.thinkingDepth,
          supportsVision: slot.supportsVision,
          signal: params.signal,
          onChunk: (text) => {
            if (!text) return;
            emittedAnyChunk = true;
            if (!providerNotified) {
              providerNotified = true;
              params.onProviderSelected(buildMeta());
            }
            params.onChunk(text);
          },
          onGrounding: params.onGrounding
        });
        const latencyMs = Date.now() - startedAt;
        const costUsd = this.recordSuccessUsage(slot, usage, latencyMs);
        const finalMeta = buildMeta(usage, costUsd);
        if (!emittedAnyChunk) {
          throw new ProviderHttpError("Model returned an empty response.", 502);
        }
        params.onProviderSelected(finalMeta);
        return finalMeta;
      } catch (err) {
        if (params.signal?.aborted) {
          throw err;
        }
        const httpErr = err instanceof ProviderHttpError ? err : void 0;
        const rawMsg = err instanceof Error ? err.message : String(err);
        const hasNextSlot = i < candidates.length - 1;
        const classified = classifyProviderError(
          httpErr?.statusCode,
          rawMsg,
          httpErr?.retryAfterHeader
        );
        const canSwitch = mode === "auto" && !emittedAnyChunk && classified.switchProvider && hasNextSlot;
        this.recordFailure(
          slot,
          httpErr?.statusCode,
          rawMsg,
          httpErr?.retryAfterHeader,
          canSwitch
        );
        attempts.push({
          slotId: slot.id,
          slotNumber: slot.slotNumber,
          provider: slot.provider,
          providerName: adapter.name,
          modelId: slot.modelId,
          outcome: classified.switchProvider ? "retryable_error" : "non_retryable_error",
          statusCode: httpErr?.statusCode,
          errorCategory: classified.category,
          retryAfterMs: classified.retryAfterMs,
          latencyMs: Date.now() - startedAt,
          message: rawMsg
        });
        if (!firstFailedSlot) {
          firstFailedSlot = slot;
        }
        lastErrorMessage = classified.category === "non_retryable_auth" || classified.category === "non_retryable_bad_request" ? `${adapter.name} (${slot.modelId}): ${classified.userMessage}` : rawMsg || classified.userMessage;
        if (emittedAnyChunk || !classified.switchProvider || mode === "manual") {
          throw new ProviderHttpError(lastErrorMessage, httpErr?.statusCode);
        }
        if (hasNextSlot) {
          const waitMs = computeExponentialBackoffMs(
            i,
            classified.retryAfterMs,
            0.2,
            800
          );
          await sleep(waitMs, params.signal);
        }
      }
    }
    throw new ProviderHttpError(lastErrorMessage, 503);
  }
  async generateText(params) {
    this.reconcileRuntimeCredentials();
    const limitCheck = checkSpendingLimit(this.state.usage, this.state.spendingLimits);
    if (!limitCheck.allowed) {
      throw new ProviderHttpError(limitCheck.reason || "Spending limit reached.", 429);
    }
    const { mode, candidates } = this.resolveCandidates({
      routingMode: params.routingMode,
      manualSlotId: params.manualSlotId,
      legacyModel: params.legacyModel
    });
    if (candidates.length === 0) {
      throw new ProviderHttpError(
        "No enabled AI provider slots have configured server credentials. Check the Model Status Dashboard.",
        401
      );
    }
    const attemptedSlotIds = /* @__PURE__ */ new Set();
    let firstFailedSlot;
    let lastErrorMessage = "All configured AI provider slots failed.";
    for (let i = 0; i < candidates.length; i++) {
      const slot = candidates[i];
      if (attemptedSlotIds.has(slot.id)) continue;
      attemptedSlotIds.add(slot.id);
      const adapter = getProviderAdapter(slot.provider);
      const startedAt = Date.now();
      try {
        const result = await adapter.generateText({
          modelId: slot.modelId,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          jsonSchema: params.jsonSchema,
          thinkingLow: params.thinkingLow,
          signal: params.signal
        });
        const latencyMs = Date.now() - startedAt;
        const costUsd = this.recordSuccessUsage(slot, result.usage, latencyMs);
        const meta = {
          slotId: slot.id,
          slotNumber: slot.slotNumber,
          provider: slot.provider,
          providerName: adapter.name,
          modelId: slot.modelId,
          routingMode: mode,
          fallbackUsed: Boolean(firstFailedSlot && firstFailedSlot.id !== slot.id),
          fallbackFromSlotId: firstFailedSlot?.id,
          fallbackFromModelId: firstFailedSlot?.modelId,
          attemptsCount: i + 1,
          inputTokens: result.usage.inputTokens,
          outputTokens: result.usage.outputTokens,
          estimatedCostUsd: costUsd
        };
        return { text: result.text, meta };
      } catch (err) {
        if (params.signal?.aborted) throw err;
        const httpErr = err instanceof ProviderHttpError ? err : void 0;
        const rawMsg = err instanceof Error ? err.message : String(err);
        const hasNextSlot = i < candidates.length - 1;
        const classified = classifyProviderError(
          httpErr?.statusCode,
          rawMsg,
          httpErr?.retryAfterHeader
        );
        const canSwitch = mode === "auto" && classified.switchProvider && hasNextSlot;
        this.recordFailure(
          slot,
          httpErr?.statusCode,
          rawMsg,
          httpErr?.retryAfterHeader,
          canSwitch
        );
        if (!firstFailedSlot) {
          firstFailedSlot = slot;
        }
        lastErrorMessage = classified.category === "non_retryable_auth" || classified.category === "non_retryable_bad_request" ? `${adapter.name} (${slot.modelId}): ${classified.userMessage}` : rawMsg || classified.userMessage;
        if (!classified.switchProvider || mode === "manual") {
          throw new ProviderHttpError(lastErrorMessage, httpErr?.statusCode);
        }
        if (hasNextSlot) {
          const waitMs = computeExponentialBackoffMs(
            i,
            classified.retryAfterMs,
            0.2,
            800
          );
          await sleep(waitMs, params.signal);
        }
      }
    }
    throw new ProviderHttpError(lastErrorMessage, 503);
  }
};
var modelRouter = new ModelRouterService();

// server/scriptwriterRoutes.ts
function getWordTargetGuidance(durationMinutes) {
  const mins = Math.max(1, Math.min(60, Number(durationMinutes) || 10));
  return {
    min: Math.round(mins * 120),
    target: Math.round(mins * 135),
    max: Math.round(mins * 150)
  };
}
function buildCategoryGuidelines(inputs) {
  const { min, target, max } = getWordTargetGuidance(inputs.durationMinutes);
  const shared = `Target length: ~${target} words (acceptable range ${min}-${max} words for a ${inputs.durationMinutes}-minute video at natural narration pacing).
Write clean spoken narration paragraphs ready for voiceover recording.
Do NOT include meta-notes, bracketed stage directions like [B-ROLL] or [SFX], or preambles like "Here is your script:". Output ONLY the narration script itself.
Do NOT artificially pad or repeat information just to hit a word count. Every paragraph must move the story or insight forward.
Never promise viral views or claim superiority over any other tool.`;
  switch (inputs.category) {
    case "what-if":
      return `${shared}
WHAT IF STORYTELLING ENGINE RULES:
- Target audience: ${inputs.targetCountry}, ages ${inputs.audienceAge}.
- Language: ${inputs.language}. Use natural, clear American English (if English) with natural expressions and zero forced slang.
- Strong first 30-second hook: drop the viewer DIRECTLY inside the opening moment of the scenario. No greetings, no "Welcome back", no "In this video".
- Make the viewer the main character ("you") unless the chosen format explicitly specifies otherwise.
- Build curiosity continuously using escalating stakes, concrete sensory details, unexpected developments, and meaningful twists.
- Avoid repetitive sentence openers and predictable storytelling beats.
- Deliver an emotionally satisfying, memorable ending.`;
    case "historical":
      return `${shared}
HISTORICAL DOCUMENTARY MODE RULES:
- Research-based historical storytelling with clear chronological progression.
- Strong, cinematic documentary opening that establishes time, place, and stakes immediately.
- Use accurate dates, locations, names, and historical context.
- Explicitly distinguish verified historical facts from uncertain theories or scholarly debates.
- NEVER invent historical facts, fake quotes, or unverified dates. If a detail is uncertain, frame it honestly as disputed or unknown.
- End with a resonant reflection that leaves viewers thinking.`;
    case "horror":
    case "mystery":
      return `${shared}
HORROR & MYSTERY MODE RULES:
- Immediate suspenseful opening with zero warm-up fluff.
- Gradually reveal clues and layer atmosphere naturally without rushing or giving away the twist too early.
- Build tension steadily through concrete details, pacing shifts, and escalating consequences.
- Include meaningful twists that recontextualize earlier clues.
- Avoid repetitive phrasing; end with a sharp, memorable reveal.`;
    case "finance-edu":
      return `${shared}
FINANCE & EDUCATIONAL MODE RULES:
- Open with a compelling real-world paradox, cost, or misconception within the first 30 seconds.
- Use clear, accessible language tailored to ${inputs.targetCountry} viewers ages ${inputs.audienceAge}.
- Structure explanations logically with concrete numbers, relatable scenarios, and smooth transitions.
- Avoid generic filler or hype; prioritize clarity, retention, and practical insight.`;
    default:
      return `${shared}
YOUTUBE STORYTELLING RULES:
- Open directly with an engaging hook in the first 30 seconds (no greetings or channel intros).
- Maintain momentum with clear beats, natural spoken rhythm, and strong transitions.
- Tailor tone, examples, and vocabulary to ${inputs.targetCountry} viewers ages ${inputs.audienceAge}.`;
  }
}
function setupSse(res) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
  let clientClosed = false;
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      clientClosed = true;
      controller.abort();
    }
  });
  return {
    isClosed: () => clientClosed,
    signal: controller.signal,
    send: (payload) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}

`);
      }
    },
    close: () => {
      if (!res.writableEnded) {
        res.end();
      }
    }
  };
}
function parseJsonResponse(raw) {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  return JSON.parse(cleaned || "{}");
}
function extractRoutingArgs(body) {
  const routingMode = body.routingMode === "manual" || body.routingMode === "auto" ? body.routingMode : void 0;
  const manualSlotId = typeof body.manualSlotId === "string" ? body.manualSlotId : void 0;
  const legacyModel = typeof body.model === "string" ? body.model : void 0;
  return { routingMode, manualSlotId, legacyModel };
}
function createScriptwriterRouter() {
  const router = Router();
  router.post("/generate", async (req, res) => {
    const body = req.body ?? {};
    const inputs = body.inputs;
    const routing = extractRoutingArgs(body);
    if (!inputs || typeof inputs.topic !== "string" || inputs.topic.trim().length < 3) {
      res.status(400).json({ error: "Please provide a valid video topic (at least 3 characters)." });
      return;
    }
    const sse = setupSse(res);
    try {
      const systemInstruction = `You are a senior YouTube narrative strategist and professional scriptwriter.

${buildCategoryGuidelines(inputs)}`;
      const userPrompt = `Write a complete YouTube narration script with these specifications:
- Video Topic: ${inputs.topic.trim()}
- Category: ${inputs.category}
- Target Duration: ${inputs.durationMinutes} minutes
- Target Country: ${inputs.targetCountry}
- Target Audience Age: ${inputs.audienceAge}
- Script Language: ${inputs.language}
- Story Format: ${inputs.storyFormat}
- Writing Style: ${inputs.writingStyle}
${inputs.additionalInstructions?.trim() ? `- Additional Instructions: ${inputs.additionalInstructions.trim()}` : ""}

Output ONLY the narration script text, ready to read aloud.`;
      let receivedText = false;
      const finalMeta = await modelRouter.streamChat({
        messages: [{ role: "user", content: userPrompt }],
        systemInstruction,
        thinkingDepth: "low",
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        signal: sse.signal,
        onProviderSelected: (meta) => {
          sse.send({ type: "provider", meta });
        },
        onChunk: (text) => {
          receivedText = true;
          sse.send({ type: "chunk", text });
        }
      });
      if (!sse.isClosed()) {
        if (!receivedText) {
          sse.send({ type: "error", error: "No script text was generated. Please retry." });
        } else {
          sse.send({ type: "provider", meta: finalMeta });
          sse.send({ type: "done" });
        }
      }
    } catch (err) {
      if (!sse.isClosed()) {
        sse.send({
          type: "error",
          error: err instanceof Error ? err.message : "Script generation failed."
        });
      }
    } finally {
      sse.close();
    }
  });
  router.post("/edit", async (req, res) => {
    const body = req.body ?? {};
    const script = typeof body.script === "string" ? body.script : "";
    const action = typeof body.action === "string" ? body.action : "";
    const inputs = body.inputs;
    const selectedText = typeof body.selectedText === "string" ? body.selectedText : "";
    const targetLanguage = typeof body.targetLanguage === "string" ? body.targetLanguage : "";
    const targetTone = typeof body.targetTone === "string" ? body.targetTone : "";
    const customInstruction = typeof body.customInstruction === "string" ? body.customInstruction : "";
    const routing = extractRoutingArgs(body);
    if (!script.trim()) {
      res.status(400).json({ error: "Cannot edit an empty script." });
      return;
    }
    if (action === "rewrite_selection" && !selectedText.trim()) {
      res.status(400).json({ error: "Please highlight or select a paragraph in the editor first." });
      return;
    }
    const sse = setupSse(res);
    try {
      let instruction = "";
      switch (action) {
        case "rewrite_all":
          instruction = "Completely rewrite this script from start to finish with fresher phrasing, sharper pacing, and stronger narrative pull while preserving the core premise. Output the full rewritten script only.";
          break;
        case "improve_hook":
          instruction = "Rewrite and strengthen the opening 30 seconds (first 1-3 paragraphs) so it drops the viewer straight into the tension with an irresistible curiosity hook, while keeping the rest of the script seamless and intact. Output the complete updated script only.";
          break;
        case "expand":
          instruction = "Expand this script with deeper concrete scenes, escalating stakes, and richer narrative detail without adding filler or repeating ideas. Output the full expanded script only.";
          break;
        case "shorten":
          instruction = "Tighten and shorten this script by roughly 25-35% by cutting drag and redundant beats while keeping the strongest hooks, twists, and payoff. Output the full shortened script only.";
          break;
        case "rewrite_selection":
          instruction = `Rewrite ONLY the selected passage below so it flows seamlessly with the surrounding script, improving clarity, rhythm, and impact. Output ONLY the replacement passage (do not repeat the rest of the script).

SELECTED PASSAGE TO REWRITE:
"""
${selectedText.trim()}
"""`;
          break;
        case "improve_storytelling":
          instruction = "Elevate the storytelling craft across the script: deepen stakes, sharpen character/viewer perspective, add sharper turning points, and ensure an emotionally resonant ending. Output the full revised script only.";
          break;
        case "improve_retention":
          instruction = "Optimize audience retention across the entire script: tighten paragraph transitions, add subtle open loops and curiosity bridges between sections, and eliminate slow valleys. Output the full revised script only.";
          break;
        case "change_language":
          instruction = `Adapt and translate this entire script naturally into ${targetLanguage || inputs?.language || "Spanish"} so it sounds native, conversational, and idiomatic for spoken narration (never robotic word-for-word translation). Output the full adapted script only.`;
          break;
        case "change_tone":
          instruction = `Rewrite the script in a "${targetTone || "Calm, cinematic, and deeply atmospheric"}" tone while keeping the core story and facts intact. Output the full revised script only.`;
          break;
        case "fix_repetition":
          instruction = "Audit and rewrite this script to eliminate repetitive sentence structures, repeated transition crutches, and redundant ideas while keeping its length and impact strong. Output the full revised script only.";
          break;
        case "continue_ending":
          instruction = "Continue this script seamlessly right after its final paragraph, escalating the narrative toward a strong, satisfying conclusion. Output ONLY the new continuation paragraphs (do not repeat the existing script).";
          break;
        default:
          instruction = customInstruction.trim() || "Improve the script clarity and flow. Output the full revised script only.";
      }
      if (customInstruction.trim() && action !== "custom") {
        instruction += `
Additional editor note: ${customInstruction.trim()}`;
      }
      const contextMeta = inputs ? `Context \u2014 Category: ${inputs.category}, Country: ${inputs.targetCountry}, Age: ${inputs.audienceAge}, Language: ${inputs.language}.` : "";
      const systemInstruction = `You are a senior YouTube script editor. Follow the user's editing instruction strictly. Output ONLY the requested script text with no preamble, explanation, or markdown code fences. ${contextMeta}`;
      let receivedText = false;
      const finalMeta = await modelRouter.streamChat({
        messages: [
          {
            role: "user",
            content: `${instruction}

CURRENT SCRIPT:
"""
${script}
"""`
          }
        ],
        systemInstruction,
        thinkingDepth: "low",
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        signal: sse.signal,
        onProviderSelected: (meta) => {
          sse.send({ type: "provider", meta });
        },
        onChunk: (text) => {
          receivedText = true;
          sse.send({ type: "chunk", text });
        }
      });
      if (!sse.isClosed()) {
        if (!receivedText) {
          sse.send({ type: "error", error: "No edited text returned. Please retry." });
        } else {
          sse.send({ type: "provider", meta: finalMeta });
          sse.send({ type: "done" });
        }
      }
    } catch (err) {
      if (!sse.isClosed()) {
        sse.send({
          type: "error",
          error: err instanceof Error ? err.message : "Editing failed."
        });
      }
    } finally {
      sse.close();
    }
  });
  router.post("/quality", async (req, res) => {
    const body = req.body ?? {};
    const script = typeof body.script === "string" ? body.script : "";
    const inputs = body.inputs;
    const autoRevise = Boolean(body.autoRevise);
    const routing = extractRoutingArgs(body);
    if (!script.trim()) {
      res.status(400).json({ error: "Cannot evaluate an empty script." });
      return;
    }
    try {
      const evalPrompt = `Evaluate this YouTube narration script strictly across all 10 criteria (each scored 0 to 10, where 10 is broadcast-ready):
1. Opening hook
2. Originality
3. Story structure
4. Audience retention
5. Pacing
6. Emotional engagement
7. Natural narration
8. Transitions
9. Ending quality
10. Target audience suitability

Target audience context: ${inputs ? `${inputs.category}, ${inputs.targetCountry}, ages ${inputs.audienceAge}, ${inputs.language}, ${inputs.durationMinutes} min target` : "General YouTube audience"}.
Be honest and constructive. Never claim guaranteed viral views or superiority over competing AI tools.
Set needsRevision=true if overallScore < 78 or any major weakness holds the script back.
Return JSON with keys: overallScore (integer 0-100), summary (string), needsRevision (boolean), criteria (array of { name, score, feedback }).

SCRIPT:
"""
${script}
"""`;
      const evalResult = await modelRouter.generateText({
        prompt: evalPrompt,
        thinkingLow: true,
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        jsonSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            needsRevision: { type: Type.BOOLEAN },
            criteria: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  score: { type: Type.INTEGER },
                  feedback: { type: Type.STRING }
                },
                required: ["name", "score", "feedback"]
              }
            }
          },
          required: ["overallScore", "summary", "needsRevision", "criteria"]
        }
      });
      const parsedReport = parseJsonResponse(evalResult.text);
      let revisedScript;
      let finalMeta = evalResult.meta;
      if (autoRevise && (parsedReport.needsRevision || parsedReport.overallScore < 80)) {
        const weakPoints = Array.isArray(parsedReport.criteria) ? parsedReport.criteria.filter((c) => c.score < 8).map((c) => `- ${c.name}: ${c.feedback}`).join("\n") : parsedReport.summary;
        const revisionResult = await modelRouter.generateText({
          prompt: `Revise this script to fix the specific weaknesses identified below while keeping the story premise and voice strong. Output ONLY the full revised narration script.

Weaknesses to fix:
${weakPoints}

ORIGINAL SCRIPT:
"""
${script}
"""`,
          thinkingLow: true,
          routingMode: routing.routingMode,
          manualSlotId: routing.manualSlotId,
          legacyModel: routing.legacyModel
        });
        if (revisionResult.text?.trim()) {
          revisedScript = revisionResult.text.trim();
          finalMeta = revisionResult.meta;
        }
      }
      res.json({
        report: {
          ...parsedReport,
          evaluatedAt: Date.now()
        },
        revisedScript,
        providerMeta: finalMeta
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Quality check failed."
      });
    }
  });
  router.post("/scenes", async (req, res) => {
    const body = req.body ?? {};
    const script = typeof body.script === "string" ? body.script : "";
    const inputs = body.inputs;
    const routing = extractRoutingArgs(body);
    if (!script.trim()) {
      res.status(400).json({ error: "Generate or enter a script before creating scene prompts." });
      return;
    }
    try {
      const isHistorical = inputs?.category === "historical";
      const styleDirective = isHistorical ? "VISUAL STYLE REQUIREMENT: Use realistic live-action historical documentary visuals (archival-grade cinematography, period-accurate sets, realistic natural lighting, 35mm documentary film aesthetic). NEVER use cartoon, anime, or stylized 3D illustration styles." : "VISUAL STYLE REQUIREMENT: Match the visual style authentically to the story mood and genre (cinematic realism, atmospheric lighting, cohesive color palette).";
      const prompt = `Break down the following YouTube narration script into sequential visual scenes for production.
CRITICAL RULE: Do NOT alter, paraphrase, or omit the original narration\u2014each scene's "originalScriptLine" must quote the exact narration lines in order.
${styleDirective}
Return JSON with key "scenes": array of { sceneNumber, originalScriptLine, visualDescription, imagePrompt, videoPrompt, cameraMovement, sceneDuration, visualStyle }.

Script Category: ${inputs?.category || "general"}
Topic: ${inputs?.topic || "YouTube Story"}

SCRIPT:
"""
${script}
"""`;
      const response = await modelRouter.generateText({
        prompt,
        thinkingLow: true,
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        jsonSchema: {
          type: Type.OBJECT,
          properties: {
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sceneNumber: { type: Type.INTEGER },
                  originalScriptLine: { type: Type.STRING },
                  visualDescription: { type: Type.STRING },
                  imagePrompt: { type: Type.STRING },
                  videoPrompt: { type: Type.STRING },
                  cameraMovement: { type: Type.STRING },
                  sceneDuration: { type: Type.STRING },
                  visualStyle: { type: Type.STRING }
                },
                required: [
                  "sceneNumber",
                  "originalScriptLine",
                  "visualDescription",
                  "imagePrompt",
                  "videoPrompt",
                  "cameraMovement",
                  "sceneDuration",
                  "visualStyle"
                ]
              }
            }
          },
          required: ["scenes"]
        }
      });
      const parsed = parseJsonResponse(response.text);
      res.json({
        scenes: Array.isArray(parsed.scenes) ? parsed.scenes : [],
        providerMeta: response.meta
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Scene generation failed."
      });
    }
  });
  router.post("/seo", async (req, res) => {
    const body = req.body ?? {};
    const script = typeof body.script === "string" ? body.script : "";
    const inputs = body.inputs;
    const routing = extractRoutingArgs(body);
    if (!script.trim() && !inputs?.topic?.trim()) {
      res.status(400).json({ error: "Provide a topic or script before generating YouTube SEO." });
      return;
    }
    try {
      const targetCountry = inputs?.targetCountry || "United States";
      const prompt = `Generate a complete YouTube SEO and packaging plan for this video.
Target Country: ${targetCountry}
Target Audience Age: ${inputs?.audienceAge || "18-34"}
Language: ${inputs?.language || "English (US)"}
Category: ${inputs?.category || "general"}
Topic: ${inputs?.topic || "YouTube Video"}

Requirements:
- Use natural American English and relevant search phrases for USA-targeted videos.
- Provide exactly 10 clickable title ideas, 5 strongest title options, 1 best recommended title, an SEO-friendly description, 15 relevant hashtags (with # prefix), 20 relevant keyword tags, a compelling first 2-second hook, and a clear thumbnail concept.
- NEVER promise rankings, CTR percentages, or viral performance.
Return JSON with keys: titleIdeas, strongestTitles, recommendedTitle, description, hashtags, tags, firstTwoSecondHook, thumbnailConcept.

SCRIPT EXCERPT:
"""
${script.slice(0, 8e3)}
"""`;
      const response = await modelRouter.generateText({
        prompt,
        thinkingLow: true,
        routingMode: routing.routingMode,
        manualSlotId: routing.manualSlotId,
        legacyModel: routing.legacyModel,
        jsonSchema: {
          type: Type.OBJECT,
          properties: {
            titleIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
            strongestTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedTitle: { type: Type.STRING },
            description: { type: Type.STRING },
            hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
            firstTwoSecondHook: { type: Type.STRING },
            thumbnailConcept: { type: Type.STRING }
          },
          required: [
            "titleIdeas",
            "strongestTitles",
            "recommendedTitle",
            "description",
            "hashtags",
            "tags",
            "firstTwoSecondHook",
            "thumbnailConcept"
          ]
        }
      });
      const parsed = parseJsonResponse(response.text);
      res.json({
        seo: {
          ...parsed,
          generatedAt: Date.now()
        },
        providerMeta: response.meta
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "SEO generation failed."
      });
    }
  });
  return router;
}

// server/modelRoutes.ts
import { Router as Router2 } from "express";
function createModelRoutes() {
  const router = Router2();
  router.get("/state", (_req, res) => {
    res.json(modelRouter.getPublicState());
  });
  router.put("/config", (req, res) => {
    try {
      const body = req.body ?? {};
      const updated = modelRouter.updateConfig({
        slots: body.slots,
        routingMode: body.routingMode,
        manualSlotId: body.manualSlotId,
        spendingLimits: body.spendingLimits
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Invalid model router configuration."
      });
    }
  });
  router.post("/test", async (req, res) => {
    try {
      const body = req.body ?? {};
      if (body.allConfigured) {
        const results = await modelRouter.testAllConfigured();
        res.json({
          results,
          state: modelRouter.getPublicState()
        });
        return;
      }
      const slotId = typeof body.slotId === "string" ? body.slotId.trim() : "";
      if (!slotId) {
        res.status(400).json({ error: "slotId or allConfigured=true is required." });
        return;
      }
      const single = await modelRouter.testSlot(slotId);
      res.json({
        results: [single],
        state: modelRouter.getPublicState()
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Model connection test failed."
      });
    }
  });
  router.post("/reset-usage", (_req, res) => {
    res.json(modelRouter.resetUsage());
  });
  return router;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var PORT = Number(process.env.PORT || 3e3);
var MAX_ATTACHMENT_BYTES2 = 10 * 1024 * 1024;
var ALLOWED_BINARY_MIMES2 = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "application/pdf"
]);
var SYSTEM_INSTRUCTION = `You are My AI, a thoughtful, precise, and helpful AI assistant.

Guidelines for formatting and artifacts:
- Write clear, well-structured Markdown prose using headings, lists, and inline code where appropriate.
- When the user asks you to create a standalone deliverable \u2014 such as an interactive HTML/CSS/JS app or component, an SVG illustration or diagram, a substantial document/report/article, or a complete self-contained code file \u2014 wrap that deliverable in an <artifact> tag so it renders in the interactive Artifacts preview panel:
  <artifact id="short-kebab-id" type="html|svg|markdown|code" title="Descriptive Title">
  ...complete content...
  </artifact>
- Use type="html" for self-contained HTML+CSS+JS web widgets or pages (must be valid complete HTML ready for iframe preview).
- Use type="svg" for standalone vector graphics (<svg ...>...</svg>).
- Use type="markdown" for rich long-form documents, essays, guides, or reports.
- Use type="code" (with optional language="python|typescript|javascript|css|json|sql") for standalone code modules or scripts.
- Keep brief conversational commentary outside the <artifact> block explaining what you created.
- For short code snippets or quick inline examples (under ~10 lines), use standard Markdown fenced code blocks instead of <artifact>.
- When web search results are available, ground your facts accurately and cite key points naturally.`;
function validateAndNormalizeMessages(messages) {
  const out = [];
  for (const msg of messages) {
    const normalizedAttachments = [];
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments.slice(0, 5)) {
        if (!att || typeof att.data !== "string" || typeof att.name !== "string") {
          continue;
        }
        if (typeof att.size === "number" && att.size > MAX_ATTACHMENT_BYTES2) {
          throw new Error(`Attachment "${att.name}" exceeds the 10 MB size limit.`);
        }
        if (att.kind === "image" || att.kind === "pdf") {
          const mime = (att.mimeType || "").toLowerCase();
          if (!ALLOWED_BINARY_MIMES2.has(mime)) {
            throw new Error(`Unsupported binary attachment type: ${att.mimeType}`);
          }
          normalizedAttachments.push({
            name: att.name,
            mimeType: mime === "image/jpg" ? "image/jpeg" : mime,
            size: att.size,
            kind: att.kind,
            data: att.data
          });
        } else if (att.kind === "text") {
          normalizedAttachments.push({
            name: att.name,
            mimeType: att.mimeType || "text/plain",
            size: att.size,
            kind: "text",
            data: att.data
          });
        }
      }
    }
    out.push({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: typeof msg.content === "string" ? msg.content : "",
      attachments: normalizedAttachments.length > 0 ? normalizedAttachments : void 0
    });
  }
  return out;
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "35mb" }));
  app.get("/api/health", (_req, res) => {
    const state = modelRouter.getPublicState();
    const configuredSlots = Object.values(state.statuses).filter(
      (s) => s.credentialConfigured
    ).length;
    res.json({
      status: "ok",
      configured: configuredSlots > 0,
      configuredSlots
    });
  });
  app.use("/api/models", createModelRoutes());
  app.use("/api/scriptwriter", createScriptwriterRouter());
  app.post("/api/chat/stream", async (req, res) => {
    const body = req.body ?? {};
    const messages = body.messages;
    const legacyModel = typeof body.model === "string" ? body.model : void 0;
    const routingMode = body.routingMode === "manual" || body.routingMode === "auto" ? body.routingMode : void 0;
    const manualSlotId = typeof body.manualSlotId === "string" ? body.manualSlotId : void 0;
    const webSearch = Boolean(body.webSearch);
    const thinkingDepth = body.thinkingDepth === "low" || body.thinkingDepth === "high" ? body.thinkingDepth : "medium";
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: "Messages array is required and cannot be empty." });
      return;
    }
    let normalizedMessages;
    try {
      normalizedMessages = validateAndNormalizeMessages(messages);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Invalid message attachments."
      });
      return;
    }
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();
    let clientClosed = false;
    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });
    const sendEvent = (payload) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}

`);
      }
    };
    try {
      let receivedAnyText = false;
      const finalMeta = await modelRouter.streamChat({
        messages: normalizedMessages,
        systemInstruction: SYSTEM_INSTRUCTION,
        webSearch,
        thinkingDepth,
        routingMode,
        manualSlotId,
        legacyModel,
        signal: abortController.signal,
        onProviderSelected: (meta) => {
          sendEvent({ type: "provider", meta });
        },
        onChunk: (text) => {
          receivedAnyText = true;
          sendEvent({ type: "chunk", text });
        },
        onGrounding: (sources, queries) => {
          sendEvent({
            type: "grounding",
            sources,
            queries
          });
        }
      });
      if (!clientClosed) {
        if (!receivedAnyText) {
          sendEvent({
            type: "error",
            error: "No response was returned by the model. Please retry."
          });
        } else {
          sendEvent({ type: "provider", meta: finalMeta });
          sendEvent({ type: "done" });
        }
      }
    } catch (err) {
      if (!clientClosed) {
        sendEvent({
          type: "error",
          error: err instanceof Error ? err.message : "An unexpected error occurred while generating a response."
        });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`My AI server listening on http://0.0.0.0:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
