import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  DollarSign,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import type {
  ConnectionHealthStatus,
  ModelSlotConfig,
  ProviderId,
  RouterPublicState,
  RoutingMode,
  SpendingLimitsConfig,
} from '../types/models';
import { createDefault12Slots, getProviderMeta } from '../utils/routerLogic';

interface ModelsDashboardProps {
  routerState: RouterPublicState | null;
  isLoading: boolean;
  onRefreshState: () => Promise<void>;
  onSaveConfig: (payload: {
    slots?: ModelSlotConfig[];
    routingMode?: RoutingMode;
    manualSlotId?: string;
    spendingLimits?: SpendingLimitsConfig;
  }) => Promise<RouterPublicState>;
  onTestSlot: (slotId: string) => Promise<void>;
  onTestAllConfigured: () => Promise<void>;
  onResetUsage: () => Promise<void>;
}

function getStatusBadgeInfo(status: ConnectionHealthStatus): {
  label: string;
  dotClass: string;
  textClass: string;
} {
  switch (status) {
    case 'connected':
      return {
        label: 'Connected',
        dotClass: 'bg-emerald-500',
        textClass: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'untested':
      return {
        label: 'Untested',
        dotClass: 'bg-sky-500',
        textClass: 'text-sky-700 dark:text-sky-400',
      };
    case 'missing_key':
      return {
        label: 'Missing Key',
        dotClass: 'bg-zinc-400 dark:bg-zinc-500',
        textClass: 'text-zinc-500 dark:text-zinc-400',
      };
    case 'invalid_key':
      return {
        label: 'Invalid Key',
        dotClass: 'bg-red-500',
        textClass: 'text-red-700 dark:text-red-400',
      };
    case 'rate_limited':
      return {
        label: 'Rate Limited',
        dotClass: 'bg-amber-500',
        textClass: 'text-amber-700 dark:text-amber-400',
      };
    case 'disabled':
      return {
        label: 'Disabled',
        dotClass: 'bg-zinc-300 dark:bg-zinc-700',
        textClass: 'text-zinc-400 dark:text-zinc-500',
      };
    default:
      return {
        label: 'Error',
        dotClass: 'bg-red-500',
        textClass: 'text-red-700 dark:text-red-400',
      };
  }
}

export const ModelsDashboard: React.FC<ModelsDashboardProps> = ({
  routerState,
  isLoading,
  onRefreshState,
  onSaveConfig,
  onTestSlot,
  onTestAllConfigured,
  onResetUsage,
}) => {
  const [slotsDraft, setSlotsDraft] = useState<ModelSlotConfig[]>(
    () => routerState?.slots ?? createDefault12Slots()
  );
  const [routingModeDraft, setRoutingModeDraft] = useState<RoutingMode>(
    routerState?.routingMode ?? 'auto'
  );
  const [manualSlotDraft, setManualSlotDraft] = useState<string>(
    routerState?.manualSlotId ?? 'slot-1'
  );
  const [limitsDraft, setLimitsDraft] = useState<SpendingLimitsConfig>(
    routerState?.spendingLimits ?? {
      dailyLimitUsd: 5,
      monthlyLimitUsd: 50,
      hardStopOnLimit: true,
    }
  );

  const [testingSlotId, setTestingSlotId] = useState<string | null>(null);
  const [isTestingAll, setIsTestingAll] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (routerState) {
      setSlotsDraft(routerState.slots);
      setRoutingModeDraft(routerState.routingMode);
      setManualSlotDraft(routerState.manualSlotId);
      setLimitsDraft(routerState.spendingLimits);
    }
  }, [routerState]);

  const statuses = routerState?.statuses ?? {};
  const providers = routerState?.providers ?? [];
  const usage = routerState?.usage;

  const connectedCount = Object.values(statuses).filter(
    (s) => s.status === 'connected'
  ).length;
  const configuredCount = Object.values(statuses).filter(
    (s) => s.credentialConfigured
  ).length;
  const missingKeyEnvVars = Array.from(
    new Set(
      slotsDraft
        .filter((s) => !statuses[s.id]?.credentialConfigured)
        .map((s) => getProviderMeta(s.provider).envVarName)
    )
  );

  const orderedSlots = [...slotsDraft].sort(
    (a, b) => a.priority - b.priority || a.slotNumber - b.slotNumber
  );

  const handleSlotChange = (
    slotId: string,
    patch: Partial<ModelSlotConfig>
  ) => {
    setSlotsDraft((prev) =>
      prev.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot))
    );
  };

  const handleProviderChange = (slotId: string, nextProvider: ProviderId) => {
    const provMeta = getProviderMeta(nextProvider);
    const firstModel = provMeta.models[0];
    handleSlotChange(slotId, {
      provider: nextProvider,
      modelId: firstModel.id,
      inputCostPer1M: firstModel.inputCostPer1M,
      outputCostPer1M: firstModel.outputCostPer1M,
      supportsVision: firstModel.supportsVision,
      supportsTools: firstModel.supportsTools,
    });
  };

  const handleModelSelectChange = (slot: ModelSlotConfig, nextModelId: string) => {
    const provMeta = getProviderMeta(slot.provider);
    const modelMeta = provMeta.models.find((m) => m.id === nextModelId);
    handleSlotChange(slot.id, {
      modelId: nextModelId,
      ...(modelMeta
        ? {
            inputCostPer1M: modelMeta.inputCostPer1M,
            outputCostPer1M: modelMeta.outputCostPer1M,
            supportsVision: modelMeta.supportsVision,
            supportsTools: modelMeta.supportsTools,
          }
        : {}),
    });
  };

  const handleMovePriority = (slotId: string, direction: 'up' | 'down') => {
    const sorted = [...slotsDraft].sort(
      (a, b) => a.priority - b.priority || a.slotNumber - b.slotNumber
    );
    const idx = sorted.findIndex((s) => s.id === slotId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;

    const copy = [...sorted];
    const tmp = copy[idx];
    copy[idx] = copy[swapIdx];
    copy[swapIdx] = tmp;

    const reindexed = copy.map((slot, index) => ({
      ...slot,
      priority: index + 1,
    }));
    const byId = new Map(reindexed.map((s) => [s.id, s]));
    setSlotsDraft((prev) => prev.map((s) => byId.get(s.id) ?? s));
  };

  const handleSaveAll = async () => {
    setErrorMsg(null);
    setNotice(null);
    setIsSaving(true);
    try {
      await onSaveConfig({
        slots: slotsDraft,
        routingMode: routingModeDraft,
        manualSlotId: manualSlotDraft,
        spendingLimits: limitsDraft,
      });
      setNotice('Saved 12-slot configuration and spending limits.');
      setTimeout(() => setNotice(null), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunSlotTest = async (slotId: string) => {
    setErrorMsg(null);
    setNotice(null);
    setTestingSlotId(slotId);
    try {
      await onTestSlot(slotId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Slot connection test failed.');
    } finally {
      setTestingSlotId(null);
    }
  };

  const handleRunAllTests = async () => {
    setErrorMsg(null);
    setNotice(null);
    setIsTestingAll(true);
    try {
      await onTestAllConfigured();
      setNotice('Live API tests completed for all configured slots.');
      setTimeout(() => setNotice(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to test configured slots.');
    } finally {
      setIsTestingAll(false);
    }
  };

  const dailyPct =
    limitsDraft.dailyLimitUsd > 0 && usage
      ? Math.min(100, Math.round((usage.dailyCostUsd / limitsDraft.dailyLimitUsd) * 100))
      : 0;
  const monthlyPct =
    limitsDraft.monthlyLimitUsd > 0 && usage
      ? Math.min(100, Math.round((usage.monthlyCostUsd / limitsDraft.monthlyLimitUsd) * 100))
      : 0;

  return (
    <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 sm:py-6 bg-[#F8F9FA] dark:bg-[#111214]">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              12-Model Multi-Provider Router & Status
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Automatic fallback across 12 priority slots with Retry-After cooldowns, exponential backoff, and server-side key verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isLoading}
              onClick={onRefreshState}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#17181C] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              disabled={isTestingAll}
              onClick={handleRunAllTests}
              data-testid="test-configured-slots-btn"
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-teal-700/30 dark:border-teal-500/30 bg-teal-50 dark:bg-teal-950/30 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-xs font-semibold text-teal-800 dark:text-teal-300 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Activity className={`w-3.5 h-3.5 ${isTestingAll ? 'animate-pulse' : ''}`} />
              <span>{isTestingAll ? 'Testing Configured...' : 'Test Configured Slots'}</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveAll}
              data-testid="save-router-config-btn"
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-teal-700 dark:bg-teal-600 hover:bg-teal-800 dark:hover:bg-teal-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-300 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-xs underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/70 dark:bg-teal-950/30 px-4 py-2.5 text-xs font-medium text-teal-800 dark:text-teal-300"
          >
            {notice}
          </div>
        )}

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Live Verified Connections</span>
              <Cpu className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p
              data-testid="connected-slots-metric"
              className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums"
            >
              {connectedCount} / 12
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {configuredCount} slot(s) have server keys configured
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Active Routing Mode</span>
              <Sliders className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
              {routingModeDraft === 'auto' ? 'Automatic' : 'Manual'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {routingModeDraft === 'auto'
                ? 'Priority fallback on 429/5xx/network'
                : `Locked to ${manualSlotDraft.toUpperCase()}`}
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Requests & Tokens</span>
              <Activity className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">
              {(usage?.totalRequests ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              {(
                (usage?.totalInputTokens ?? 0) + (usage?.totalOutputTokens ?? 0)
              ).toLocaleString()}{' '}
              total tokens
            </p>
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
              <span>Estimated Spend (Today / Mo)</span>
              <DollarSign className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            </div>
            <p className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50 tabular-nums">
              ${(usage?.dailyCostUsd ?? 0).toFixed(4)}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
              Month: ${(usage?.monthlyCostUsd ?? 0).toFixed(4)} / $
              {limitsDraft.monthlyLimitUsd.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Routing Mode + Spending Limits + Security Info */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Routing Controls */}
          <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Routing Strategy
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRoutingModeDraft('auto')}
                aria-pressed={routingModeDraft === 'auto'}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  routingModeDraft === 'auto'
                    ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Automatic Fallback
              </button>
              <button
                type="button"
                onClick={() => setRoutingModeDraft('manual')}
                aria-pressed={routingModeDraft === 'manual'}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  routingModeDraft === 'manual'
                    ? 'border-teal-600 dark:border-teal-500 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                Manual Single Slot
              </button>
            </div>

            <div>
              <label
                htmlFor="dash-manual-slot"
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
              >
                Manual Target Slot
              </label>
              <select
                id="dash-manual-slot"
                value={manualSlotDraft}
                onChange={(e) => setManualSlotDraft(e.target.value)}
                disabled={routingModeDraft !== 'manual'}
                className="w-full min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-xs text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
              >
                {orderedSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    Slot {String(slot.slotNumber).padStart(2, '0')} · {getProviderMeta(slot.provider).name} · {slot.modelId}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              Automatic mode skips slots without server credentials, obeys Retry-After cooldowns, and never switches providers on invalid API keys (401/403) or bad requests (400/422).
            </p>
          </section>

          {/* Spending Limits */}
          <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Spending Limits & Usage
              </h2>
              <button
                type="button"
                onClick={onResetUsage}
                className="text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Reset Counters</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="limit-daily"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                >
                  Daily Limit (USD)
                </label>
                <input
                  id="limit-daily"
                  type="number"
                  min={0}
                  step="0.5"
                  value={limitsDraft.dailyLimitUsd}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      dailyLimitUsd: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="limit-monthly"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                >
                  Monthly Limit (USD)
                </label>
                <input
                  id="limit-monthly"
                  type="number"
                  min={0}
                  step="1"
                  value={limitsDraft.monthlyLimitUsd}
                  onChange={(e) =>
                    setLimitsDraft((prev) => ({
                      ...prev,
                      monthlyLimitUsd: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              <div className="flex justify-between">
                <span>Daily utilization ({dailyPct}%)</span>
                <span>
                  ${(usage?.dailyCostUsd ?? 0).toFixed(4)} / ${limitsDraft.dailyLimitUsd.toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 dark:bg-teal-500 transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
              <div className="flex justify-between pt-1">
                <span>Monthly utilization ({monthlyPct}%)</span>
                <span>
                  ${(usage?.monthlyCostUsd ?? 0).toFixed(4)} / ${limitsDraft.monthlyLimitUsd.toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 dark:bg-teal-500 transition-all"
                  style={{ width: `${monthlyPct}%` }}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={limitsDraft.hardStopOnLimit}
                onChange={(e) =>
                  setLimitsDraft((prev) => ({
                    ...prev,
                    hardStopOnLimit: e.target.checked,
                  }))
                }
                className="rounded accent-teal-600 w-4 h-4"
              />
              <span>Block new AI requests if limit is reached</span>
            </label>
          </section>

          {/* Server-Side Credential Status */}
          <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Server-Side API Key Security
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              All provider API keys stay strictly in server environment variables (<code className="px-1 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[11px]">Settings &gt; Secrets</code>). No keys are exposed to or entered in frontend code.
            </p>
            {missingKeyEnvVars.length > 0 ? (
              <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Missing Server Credentials ({missingKeyEnvVars.length})</span>
                </div>
                <p className="text-[11px] leading-relaxed text-amber-800/90 dark:text-amber-300/90 font-mono break-words">
                  {missingKeyEnvVars.join(', ')}
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                All assigned provider environment variables are present on the server.
              </p>
            )}
          </section>
        </div>

        {/* 12 Configurable Model Slots */}
        <section
          aria-label="12 configurable model slots"
          className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Configurable Model Slots (12 Slots)
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Slots are tried in ascending priority order during Automatic Fallback. Only slots passing a live probe show Connected.
              </p>
            </div>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
              {orderedSlots.length} / 12 slots
            </span>
          </div>

          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
            {orderedSlots.map((slot, index) => {
              const st = statuses[slot.id];
              const badge = getStatusBadgeInfo(st?.status ?? 'untested');
              const provMeta = getProviderMeta(slot.provider);
              const slotUsage = usage?.bySlot[slot.id];
              const isKnownModel = provMeta.models.some((m) => m.id === slot.modelId);

              return (
                <div
                  key={slot.id}
                  data-testid={`model-slot-row-${slot.id}`}
                  className="p-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/30 transition-colors"
                >
                  {/* Slot # + Priority Arrows + Enable Toggle */}
                  <div className="flex items-center justify-between lg:justify-start gap-2.5 lg:w-52 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={slot.enabled}
                        onChange={(e) =>
                          handleSlotChange(slot.id, { enabled: e.target.checked })
                        }
                        aria-label={`Enable slot ${slot.slotNumber}`}
                        className="rounded accent-teal-600 w-4 h-4 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums whitespace-nowrap">
                          Priority {slot.priority} · Slot {String(slot.slotNumber).padStart(2, '0')}
                        </p>
                        <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                          {provMeta.envVarName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMovePriority(slot.id, 'up')}
                        aria-label={`Move slot ${slot.slotNumber} higher`}
                        className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === orderedSlots.length - 1}
                        onClick={() => handleMovePriority(slot.id, 'down')}
                        aria-label={`Move slot ${slot.slotNumber} lower`}
                        className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Provider & Model Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 min-w-0">
                    <div>
                      <label className="sr-only" htmlFor={`prov-${slot.id}`}>
                        Provider for slot {slot.slotNumber}
                      </label>
                      <select
                        id={`prov-${slot.id}`}
                        value={slot.provider}
                        onChange={(e) =>
                          handleProviderChange(slot.id, e.target.value as ProviderId)
                        }
                        className="w-full min-h-[38px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-xs font-medium text-zinc-900 dark:text-zinc-100"
                      >
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="sr-only" htmlFor={`model-${slot.id}`}>
                        Model ID for slot {slot.slotNumber}
                      </label>
                      <select
                        id={`model-${slot.id}`}
                        value={isKnownModel ? slot.modelId : '__custom__'}
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            handleModelSelectChange(slot, e.target.value);
                          }
                        }}
                        className="w-full min-h-[38px] px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-xs font-mono text-zinc-900 dark:text-zinc-100"
                      >
                        {provMeta.models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.id}
                          </option>
                        ))}
                        {!isKnownModel && (
                          <option value="__custom__">{slot.modelId}</option>
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Live Status + Usage + Test Button */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 lg:w-[340px] shrink-0">
                    <div className="min-w-0 flex-1 lg:flex-none lg:text-right">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <span className={`w-2 h-2 rounded-full ${badge.dotClass}`} />
                        <span
                          data-testid={`slot-status-${slot.id}`}
                          className={badge.textClass}
                        >
                          {badge.label}
                        </span>
                        {st?.lastLatencyMs !== null && st?.lastLatencyMs !== undefined && (
                          <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400 tabular-nums">
                            · {st.lastLatencyMs}ms
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums truncate max-w-[230px]">
                        {st?.lastError
                          ? st.lastError.replace(/^\{[\s\S]*?"message"\s*:\s*"([^"]+)"[\s\S]*$/, '$1').replace(/\\n/g, ' ')
                          : slotUsage
                            ? `${slotUsage.requests} req · $${slotUsage.costUsd.toFixed(4)}`
                            : st?.credentialConfigured
                              ? 'Key configured · ready to test'
                              : `Set ${provMeta.envVarName} in Secrets`}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!st?.credentialConfigured || testingSlotId === slot.id || isTestingAll}
                      onClick={() => handleRunSlotTest(slot.id)}
                      data-testid={`test-slot-btn-${slot.id}`}
                      className="min-h-[36px] px-3 py-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#111214] hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 text-xs font-medium text-zinc-800 dark:text-zinc-200 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                    >
                      {testingSlotId === slot.id ? 'Testing...' : 'Test'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
