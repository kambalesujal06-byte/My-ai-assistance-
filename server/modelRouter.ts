import fs from 'fs';
import path from 'path';
import type {
  ConnectionHealthStatus,
  ModelSlotConfig,
  ResponseProviderMeta,
  RouterAttemptRecord,
  RouterPublicState,
  RoutingMode,
  SlotRuntimeStatus,
  SpendingLimitsConfig,
  UsageLedger,
} from '../src/types/models';
import {
  calculateUsageCostUsd,
  checkSpendingLimit,
  classifyProviderError,
  computeExponentialBackoffMs,
  createDefault12Slots,
  createDefaultSpendingLimits,
  createEmptyUsageLedger,
  getProviderMeta,
  MODEL_SLOT_COUNT,
  PROVIDER_CATALOG,
  rollUsagePeriodIfNeeded,
  selectCandidateSlots,
  validateSlotsPayload,
} from '../src/utils/routerLogic';
import { getProviderAdapter } from './providers';
import {
  ProviderHttpError,
  type ProviderProbeResult,
  type UnifiedMessage,
  type UnifiedUsageResult,
} from './providers/types';

interface PersistedRouterState {
  slots: ModelSlotConfig[];
  statuses: Record<string, SlotRuntimeStatus>;
  routingMode: RoutingMode;
  manualSlotId: string;
  spendingLimits: SpendingLimitsConfig;
  usage: UsageLedger;
}

const STATE_FILE_PATH = path.resolve(process.cwd(), '.my-ai-router-state.json');

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function buildInitialState(): PersistedRouterState {
  const slots = createDefault12Slots();
  const statuses: Record<string, SlotRuntimeStatus> = {};
  for (const slot of slots) {
    const adapter = getProviderAdapter(slot.provider);
    const configured = adapter.isConfigured();
    statuses[slot.id] = {
      slotId: slot.id,
      status: configured ? 'untested' : 'missing_key',
      credentialConfigured: configured,
      envVarName: adapter.envVarName,
      lastTestedAt: null,
      lastUsedAt: null,
      lastLatencyMs: null,
      lastError: configured ? null : `${adapter.envVarName} is not configured on the server.`,
      cooldownUntil: null,
    };
  }
  return {
    slots,
    statuses,
    routingMode: 'auto',
    manualSlotId: 'slot-1',
    spendingLimits: createDefaultSpendingLimits(),
    usage: createEmptyUsageLedger(),
  };
}

class ModelRouterService {
  private state: PersistedRouterState;

  constructor() {
    this.state = this.loadState();
    this.reconcileRuntimeCredentials();
  }

  private loadState(): PersistedRouterState {
    const fallback = buildInitialState();
    try {
      if (!fs.existsSync(STATE_FILE_PATH)) {
        return fallback;
      }
      const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedRouterState>;
      const slotsCheck = validateSlotsPayload(parsed.slots);
      const slots = slotsCheck.valid ? slotsCheck.slots : fallback.slots;
      const statuses: Record<string, SlotRuntimeStatus> = { ...fallback.statuses };

      if (parsed.statuses && typeof parsed.statuses === 'object') {
        for (const slot of slots) {
          const prev = parsed.statuses[slot.id];
          if (prev && typeof prev === 'object') {
            statuses[slot.id] = {
              slotId: slot.id,
              status: prev.status || 'untested',
              credentialConfigured: false,
              envVarName: getProviderMeta(slot.provider).envVarName,
              lastTestedAt: typeof prev.lastTestedAt === 'number' ? prev.lastTestedAt : null,
              lastUsedAt: typeof prev.lastUsedAt === 'number' ? prev.lastUsedAt : null,
              lastLatencyMs: typeof prev.lastLatencyMs === 'number' ? prev.lastLatencyMs : null,
              lastError: typeof prev.lastError === 'string' ? prev.lastError : null,
              cooldownUntil: typeof prev.cooldownUntil === 'number' ? prev.cooldownUntil : null,
            };
          }
        }
      }

      const limits = parsed.spendingLimits;
      const spendingLimits: SpendingLimitsConfig =
        limits && typeof limits === 'object'
          ? {
              dailyLimitUsd: Math.max(0, Number(limits.dailyLimitUsd) || 0),
              monthlyLimitUsd: Math.max(0, Number(limits.monthlyLimitUsd) || 0),
              hardStopOnLimit: limits.hardStopOnLimit !== false,
            }
          : fallback.spendingLimits;

      const usage =
        parsed.usage && typeof parsed.usage === 'object'
          ? rollUsagePeriodIfNeeded({
              ...createEmptyUsageLedger(),
              ...parsed.usage,
              bySlot: parsed.usage.bySlot && typeof parsed.usage.bySlot === 'object'
                ? parsed.usage.bySlot
                : {},
            })
          : fallback.usage;

      const manualSlotId =
        typeof parsed.manualSlotId === 'string' &&
        slots.some((s) => s.id === parsed.manualSlotId)
          ? parsed.manualSlotId
          : 'slot-1';

      return {
        slots,
        statuses,
        routingMode: parsed.routingMode === 'manual' ? 'manual' : 'auto',
        manualSlotId,
        spendingLimits,
        usage,
      };
    } catch {
      return fallback;
    }
  }

  private saveState(): void {
    try {
      const tmp = `${STATE_FILE_PATH}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, STATE_FILE_PATH);
    } catch (err) {
      console.error('Failed to persist model router state:', err);
    }
  }

  /**
   * Synchronizes credential availability from server env vars.
   * Never marks a slot 'connected' unless a live API test/call actually succeeded.
   */
  public reconcileRuntimeCredentials(nowMs = Date.now()): void {
    this.state.usage = rollUsagePeriodIfNeeded(this.state.usage, nowMs);

    for (const slot of this.state.slots) {
      const adapter = getProviderAdapter(slot.provider);
      const configured = adapter.isConfigured();
      const existing = this.state.statuses[slot.id] ?? {
        slotId: slot.id,
        status: 'untested' as ConnectionHealthStatus,
        credentialConfigured: configured,
        envVarName: adapter.envVarName,
        lastTestedAt: null,
        lastUsedAt: null,
        lastLatencyMs: null,
        lastError: null,
        cooldownUntil: null,
      };

      let nextStatus: ConnectionHealthStatus = existing.status;
      let nextCooldown = existing.cooldownUntil;
      let nextError = existing.lastError;

      if (nextCooldown && nextCooldown <= nowMs) {
        nextCooldown = null;
        if (nextStatus === 'rate_limited') {
          nextStatus = existing.lastTestedAt ? 'connected' : 'untested';
          nextError = null;
        }
      }

      if (!slot.enabled) {
        nextStatus = 'disabled';
      } else if (!configured) {
        nextStatus = 'missing_key';
        nextError = `${adapter.envVarName} is not configured on the server.`;
        nextCooldown = null;
      } else if (
        nextStatus === 'missing_key' ||
        nextStatus === 'disabled'
      ) {
        nextStatus = 'untested';
        nextError = null;
      }

      // Guard against claiming connected without any recorded successful test/use
      if (nextStatus === 'connected' && !existing.lastTestedAt && !existing.lastUsedAt) {
        nextStatus = 'untested';
      }

      this.state.statuses[slot.id] = {
        ...existing,
        slotId: slot.id,
        credentialConfigured: configured,
        envVarName: adapter.envVarName,
        status: nextStatus,
        lastError: nextError,
        cooldownUntil: nextCooldown,
      };
    }
  }

  public getPublicState(): RouterPublicState {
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
        bySlot: { ...this.state.usage.bySlot },
      },
    };
  }

  public updateConfig(payload: {
    slots?: unknown;
    routingMode?: RoutingMode;
    manualSlotId?: string;
    spendingLimits?: Partial<SpendingLimitsConfig>;
  }): RouterPublicState {
    if (payload.slots !== undefined) {
      const check = validateSlotsPayload(payload.slots);
      if (!check.valid) {
        throw new Error(check.error);
      }
      const prevById = new Map(this.state.slots.map((s) => [s.id, s]));
      this.state.slots = check.slots;

      for (const nextSlot of check.slots) {
        const prevSlot = prevById.get(nextSlot.id);
        const changedTarget =
          !prevSlot ||
          prevSlot.provider !== nextSlot.provider ||
          prevSlot.modelId !== nextSlot.modelId;

        if (changedTarget) {
          const adapter = getProviderAdapter(nextSlot.provider);
          const configured = adapter.isConfigured();
          this.state.statuses[nextSlot.id] = {
            slotId: nextSlot.id,
            status: !nextSlot.enabled
              ? 'disabled'
              : configured
                ? 'untested'
                : 'missing_key',
            credentialConfigured: configured,
            envVarName: adapter.envVarName,
            lastTestedAt: null,
            lastUsedAt: null,
            lastLatencyMs: null,
            lastError: configured ? null : `${adapter.envVarName} is not configured on the server.`,
            cooldownUntil: null,
          };
        }
      }
    }

    if (payload.routingMode === 'auto' || payload.routingMode === 'manual') {
      this.state.routingMode = payload.routingMode;
    }

    if (
      typeof payload.manualSlotId === 'string' &&
      this.state.slots.some((s) => s.id === payload.manualSlotId)
    ) {
      this.state.manualSlotId = payload.manualSlotId;
    }

    if (payload.spendingLimits && typeof payload.spendingLimits === 'object') {
      const l = payload.spendingLimits;
      this.state.spendingLimits = {
        dailyLimitUsd:
          l.dailyLimitUsd !== undefined
            ? Math.max(0, Number(l.dailyLimitUsd) || 0)
            : this.state.spendingLimits.dailyLimitUsd,
        monthlyLimitUsd:
          l.monthlyLimitUsd !== undefined
            ? Math.max(0, Number(l.monthlyLimitUsd) || 0)
            : this.state.spendingLimits.monthlyLimitUsd,
        hardStopOnLimit:
          l.hardStopOnLimit !== undefined
            ? Boolean(l.hardStopOnLimit)
            : this.state.spendingLimits.hardStopOnLimit,
      };
    }

    this.reconcileRuntimeCredentials();
    this.saveState();
    return this.getPublicState();
  }

  public resetUsage(): RouterPublicState {
    this.state.usage = createEmptyUsageLedger();
    this.saveState();
    return this.getPublicState();
  }

  public async testSlot(slotId: string): Promise<{
    slotId: string;
    result: ProviderProbeResult;
    status: SlotRuntimeStatus;
  }> {
    this.reconcileRuntimeCredentials();
    const slot = this.state.slots.find((s) => s.id === slotId);
    if (!slot) {
      throw new Error(`Unknown model slot "${slotId}".`);
    }

    const adapter = getProviderAdapter(slot.provider);
    const result = await adapter.probe(slot.modelId);
    const now = Date.now();
    const prev = this.state.statuses[slot.id];

    let nextStatus: ConnectionHealthStatus = 'error';
    let cooldownUntil: number | null = null;

    if (!adapter.isConfigured()) {
      nextStatus = 'missing_key';
    } else if (result.ok) {
      nextStatus = slot.enabled ? 'connected' : 'disabled';
    } else {
      const classified = classifyProviderError(
        result.statusCode,
        result.error || '',
        result.retryAfterHeader,
        now
      );
      if (classified.category === 'non_retryable_auth') {
        nextStatus = 'invalid_key';
      } else if (classified.category === 'retryable_rate_limit') {
        nextStatus = 'rate_limited';
        cooldownUntil = now + (classified.retryAfterMs ?? 30_000);
      } else {
        nextStatus = 'error';
      }
    }

    const updatedStatus: SlotRuntimeStatus = {
      ...prev,
      slotId: slot.id,
      status: nextStatus,
      credentialConfigured: adapter.isConfigured(),
      envVarName: adapter.envVarName,
      lastTestedAt: now,
      lastLatencyMs: result.latencyMs,
      lastError: result.ok ? null : result.error || 'Probe failed.',
      cooldownUntil,
    };

    this.state.statuses[slot.id] = updatedStatus;
    this.saveState();
    return { slotId: slot.id, result, status: updatedStatus };
  }

  public async testAllConfigured(): Promise<
    Array<{ slotId: string; result: ProviderProbeResult; status: SlotRuntimeStatus }>
  > {
    this.reconcileRuntimeCredentials();
    const results: Array<{
      slotId: string;
      result: ProviderProbeResult;
      status: SlotRuntimeStatus;
    }> = [];

    for (const slot of this.state.slots) {
      const st = this.state.statuses[slot.id];
      if (!slot.enabled || !st?.credentialConfigured) {
        continue;
      }
      results.push(await this.testSlot(slot.id));
    }
    return results;
  }

  private recordSuccessUsage(
    slot: ModelSlotConfig,
    usage: UnifiedUsageResult,
    latencyMs: number
  ): number {
    const now = Date.now();
    this.state.usage = rollUsagePeriodIfNeeded(this.state.usage, now);
    const costUsd = calculateUsageCostUsd(usage.inputTokens, usage.outputTokens, slot);

    const prevSlotUsage = this.state.usage.bySlot[slot.id] ?? {
      requests: 0,
      failures: 0,
      fallbacksFrom: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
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
          costUsd: Number((prevSlotUsage.costUsd + costUsd).toFixed(6)),
        },
      },
    };

    const st = this.state.statuses[slot.id];
    if (st) {
      this.state.statuses[slot.id] = {
        ...st,
        status: slot.enabled ? 'connected' : 'disabled',
        lastTestedAt: st.lastTestedAt ?? now,
        lastUsedAt: now,
        lastLatencyMs: latencyMs,
        lastError: null,
        cooldownUntil: null,
      };
    }

    this.saveState();
    return costUsd;
  }

  private recordFailure(
    slot: ModelSlotConfig,
    statusCode: number | undefined,
    rawError: string,
    retryAfterHeader: string | null | undefined,
    willFallback: boolean
  ) {
    const now = Date.now();
    const classified = classifyProviderError(statusCode, rawError, retryAfterHeader, now);
    const prevSlotUsage = this.state.usage.bySlot[slot.id] ?? {
      requests: 0,
      failures: 0,
      fallbacksFrom: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
    };

    this.state.usage = {
      ...this.state.usage,
      bySlot: {
        ...this.state.usage.bySlot,
        [slot.id]: {
          ...prevSlotUsage,
          failures: prevSlotUsage.failures + 1,
          fallbacksFrom: prevSlotUsage.fallbacksFrom + (willFallback ? 1 : 0),
        },
      },
    };

    const st = this.state.statuses[slot.id];
    if (st) {
      let nextStatus: ConnectionHealthStatus = st.status;
      let cooldownUntil = st.cooldownUntil;
      if (classified.category === 'non_retryable_auth') {
        nextStatus = 'invalid_key';
      } else if (classified.category === 'retryable_rate_limit') {
        nextStatus = 'rate_limited';
        cooldownUntil = now + (classified.retryAfterMs ?? 30_000);
      } else if (classified.category === 'retryable_availability') {
        nextStatus = 'error';
        cooldownUntil = now + (classified.retryAfterMs ?? 10_000);
      } else {
        nextStatus = 'error';
      }

      this.state.statuses[slot.id] = {
        ...st,
        status: nextStatus,
        lastError: rawError || classified.userMessage,
        cooldownUntil,
      };
    }

    this.saveState();
    return classified;
  }

  private resolveCandidates(opts: {
    routingMode?: RoutingMode;
    manualSlotId?: string;
    legacyModel?: string;
  }): { mode: RoutingMode; candidates: ModelSlotConfig[] } {
    this.reconcileRuntimeCredentials();

    const mode: RoutingMode =
      opts.routingMode === 'manual' || opts.routingMode === 'auto'
        ? opts.routingMode
        : this.state.routingMode;

    let manualSlotId = opts.manualSlotId || this.state.manualSlotId;
    if (!opts.manualSlotId && opts.legacyModel && mode === 'manual') {
      const matched = this.state.slots.find((s) => s.modelId === opts.legacyModel);
      if (matched) manualSlotId = matched.id;
    }

    let candidates = selectCandidateSlots(
      this.state.slots,
      this.state.statuses,
      mode,
      manualSlotId
    );

    // If legacy request explicitly specified a preferred model in auto mode, prioritize matching slot first
    if (mode === 'auto' && !opts.manualSlotId && opts.legacyModel && candidates.length > 1) {
      const idx = candidates.findIndex((c) => c.modelId === opts.legacyModel);
      if (idx > 0) {
        const preferred = candidates[idx];
        candidates = [preferred, ...candidates.slice(0, idx), ...candidates.slice(idx + 1)];
      }
    }

    return { mode, candidates };
  }

  public async streamChat(params: {
    messages: UnifiedMessage[];
    systemInstruction: string;
    webSearch?: boolean;
    thinkingDepth?: 'low' | 'medium' | 'high';
    routingMode?: RoutingMode;
    manualSlotId?: string;
    legacyModel?: string;
    signal?: AbortSignal;
    onProviderSelected: (meta: ResponseProviderMeta) => void;
    onChunk: (text: string) => void;
    onGrounding?: (sources: Array<{ title: string; uri: string }>, queries: string[]) => void;
  }): Promise<ResponseProviderMeta> {
    this.reconcileRuntimeCredentials();
    const limitCheck = checkSpendingLimit(this.state.usage, this.state.spendingLimits);
    if (!limitCheck.allowed) {
      throw new ProviderHttpError(limitCheck.reason || 'Spending limit reached.', 429);
    }

    const { mode, candidates } = this.resolveCandidates({
      routingMode: params.routingMode,
      manualSlotId: params.manualSlotId,
      legacyModel: params.legacyModel,
    });

    if (candidates.length === 0) {
      const manualSlot = this.state.slots.find(
        (s) => s.id === (params.manualSlotId || this.state.manualSlotId)
      );
      if (mode === 'manual' && manualSlot) {
        const meta = getProviderMeta(manualSlot.provider);
        throw new ProviderHttpError(
          !manualSlot.enabled
            ? `Slot ${manualSlot.slotNumber} (${manualSlot.modelId}) is disabled. Enable it or switch to Auto mode.`
            : `${meta.name} (${meta.envVarName}) is not configured on the server. Add the secret or switch to Auto mode.`,
          401
        );
      }
      throw new ProviderHttpError(
        'No enabled AI provider slots have configured server credentials. Check the Model Status Dashboard.',
        401
      );
    }

    const attemptedSlotIds = new Set<string>();
    const attempts: RouterAttemptRecord[] = [];
    let firstFailedSlot: ModelSlotConfig | undefined;
    let lastErrorMessage = 'All configured AI provider slots failed.';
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

      const buildMeta = (usage?: UnifiedUsageResult, costUsd?: number): ResponseProviderMeta => ({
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
        estimatedCostUsd: costUsd,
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
          onGrounding: params.onGrounding,
        });

        const latencyMs = Date.now() - startedAt;
        const costUsd = this.recordSuccessUsage(slot, usage, latencyMs);
        const finalMeta = buildMeta(usage, costUsd);

        if (!emittedAnyChunk) {
          throw new ProviderHttpError('Model returned an empty response.', 502);
        }

        params.onProviderSelected(finalMeta);
        return finalMeta;
      } catch (err) {
        if (params.signal?.aborted) {
          throw err;
        }

        const httpErr = err instanceof ProviderHttpError ? err : undefined;
        const rawMsg = err instanceof Error ? err.message : String(err);
        const hasNextSlot = i < candidates.length - 1;
        const classified = classifyProviderError(
          httpErr?.statusCode,
          rawMsg,
          httpErr?.retryAfterHeader
        );

        const canSwitch =
          mode === 'auto' &&
          !emittedAnyChunk &&
          classified.switchProvider &&
          hasNextSlot;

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
          outcome: classified.switchProvider ? 'retryable_error' : 'non_retryable_error',
          statusCode: httpErr?.statusCode,
          errorCategory: classified.category,
          retryAfterMs: classified.retryAfterMs,
          latencyMs: Date.now() - startedAt,
          message: rawMsg,
        });

        if (!firstFailedSlot) {
          firstFailedSlot = slot;
        }

        lastErrorMessage =
          classified.category === 'non_retryable_auth' ||
          classified.category === 'non_retryable_bad_request'
            ? `${adapter.name} (${slot.modelId}): ${classified.userMessage}`
            : rawMsg || classified.userMessage;

        // Never fall back mid-stream after emitting chunks, and never switch on auth/bad request
        if (emittedAnyChunk || !classified.switchProvider || mode === 'manual') {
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

  public async generateText(params: {
    prompt: string;
    systemInstruction?: string;
    jsonSchema?: Record<string, unknown>;
    thinkingLow?: boolean;
    routingMode?: RoutingMode;
    manualSlotId?: string;
    legacyModel?: string;
    signal?: AbortSignal;
  }): Promise<{ text: string; meta: ResponseProviderMeta }> {
    this.reconcileRuntimeCredentials();
    const limitCheck = checkSpendingLimit(this.state.usage, this.state.spendingLimits);
    if (!limitCheck.allowed) {
      throw new ProviderHttpError(limitCheck.reason || 'Spending limit reached.', 429);
    }

    const { mode, candidates } = this.resolveCandidates({
      routingMode: params.routingMode,
      manualSlotId: params.manualSlotId,
      legacyModel: params.legacyModel,
    });

    if (candidates.length === 0) {
      throw new ProviderHttpError(
        'No enabled AI provider slots have configured server credentials. Check the Model Status Dashboard.',
        401
      );
    }

    const attemptedSlotIds = new Set<string>();
    let firstFailedSlot: ModelSlotConfig | undefined;
    let lastErrorMessage = 'All configured AI provider slots failed.';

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
          signal: params.signal,
        });

        const latencyMs = Date.now() - startedAt;
        const costUsd = this.recordSuccessUsage(slot, result.usage, latencyMs);
        const meta: ResponseProviderMeta = {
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
          estimatedCostUsd: costUsd,
        };
        return { text: result.text, meta };
      } catch (err) {
        if (params.signal?.aborted) throw err;

        const httpErr = err instanceof ProviderHttpError ? err : undefined;
        const rawMsg = err instanceof Error ? err.message : String(err);
        const hasNextSlot = i < candidates.length - 1;
        const classified = classifyProviderError(
          httpErr?.statusCode,
          rawMsg,
          httpErr?.retryAfterHeader
        );

        const canSwitch = mode === 'auto' && classified.switchProvider && hasNextSlot;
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

        lastErrorMessage =
          classified.category === 'non_retryable_auth' ||
          classified.category === 'non_retryable_bad_request'
            ? `${adapter.name} (${slot.modelId}): ${classified.userMessage}`
            : rawMsg || classified.userMessage;

        if (!classified.switchProvider || mode === 'manual') {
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
}

export const modelRouter = new ModelRouterService();
