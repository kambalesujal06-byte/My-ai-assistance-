import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateUsageCostUsd,
  checkSpendingLimit,
  classifyProviderError,
  computeExponentialBackoffMs,
  createDefault12Slots,
  createDefaultSpendingLimits,
  createEmptyUsageLedger,
  MODEL_SLOT_COUNT,
  parseRetryAfterMs,
  PROVIDER_CATALOG,
  selectCandidateSlots,
  validateSlotsPayload,
} from './routerLogic';
import type { SlotRuntimeStatus } from '../types/models';

test('default configuration defines exactly 12 valid slots across supported providers', () => {
  const slots = createDefault12Slots();
  assert.equal(slots.length, MODEL_SLOT_COUNT);
  assert.equal(MODEL_SLOT_COUNT, 12);
  assert.equal(PROVIDER_CATALOG.length, 12);
  assert.equal(slots[0].modelId, 'gemini-4-hydrogen');
  assert.equal(slots[1].modelId, 'gemini-3.1-flash-lite');

  const validated = validateSlotsPayload(slots);
  assert.equal(validated.valid, true);

  const invalidCount = validateSlotsPayload(slots.slice(0, 11));
  assert.equal(invalidCount.valid, false);
});

test('error classification separates retryable rate/availability errors from non-retryable auth/bad-request errors', () => {
  const rateLimit = classifyProviderError(429, 'RESOURCE_EXHAUSTED', '3');
  assert.equal(rateLimit.retryable, true);
  assert.equal(rateLimit.switchProvider, true);
  assert.equal(rateLimit.category, 'retryable_rate_limit');
  assert.equal(rateLimit.retryAfterMs, 3000);

  const unavailable = classifyProviderError(503, 'Service Unavailable: high demand');
  assert.equal(unavailable.retryable, true);
  assert.equal(unavailable.switchProvider, true);
  assert.equal(unavailable.category, 'retryable_availability');

  const invalidKey = classifyProviderError(401, 'Incorrect API key provided');
  assert.equal(invalidKey.retryable, false);
  assert.equal(invalidKey.switchProvider, false);
  assert.equal(invalidKey.category, 'non_retryable_auth');

  const forbidden = classifyProviderError(403, 'PERMISSION_DENIED');
  assert.equal(forbidden.retryable, false);
  assert.equal(forbidden.switchProvider, false);

  const malformed = classifyProviderError(400, 'invalid_request_error: malformed JSON');
  assert.equal(malformed.retryable, false);
  assert.equal(malformed.switchProvider, false);
});

test('Retry-After parsing and exponential backoff respect caps', () => {
  assert.equal(parseRetryAfterMs('5'), 5000);
  const futureDate = new Date(Date.now() + 8000).toUTCString();
  const parsedDateMs = parseRetryAfterMs(futureDate, Date.now());
  assert.ok(parsedDateMs && parsedDateMs > 6000 && parsedDateMs <= 9000);

  assert.equal(computeExponentialBackoffMs(0, undefined, 0), 250);
  assert.equal(computeExponentialBackoffMs(1, undefined, 0), 500);
  assert.equal(computeExponentialBackoffMs(2, undefined, 0), 1000);
  assert.equal(computeExponentialBackoffMs(0, 10_000, 0, 1500), 1500);
});

test('slot selection respects Auto priority, cooldowns, invalid keys, and Manual mode', () => {
  const slots = createDefault12Slots();
  const now = 1_000_000;
  const statuses: Record<string, SlotRuntimeStatus> = {};
  for (const s of slots) {
    statuses[s.id] = {
      slotId: s.id,
      status: s.provider === 'gemini' ? 'connected' : 'missing_key',
      credentialConfigured: s.provider === 'gemini' || s.id === 'slot-3',
      envVarName: 'TEST_KEY',
      lastTestedAt: null,
      lastUsedAt: null,
      lastLatencyMs: null,
      lastError: null,
      cooldownUntil: s.id === 'slot-1' ? now + 30_000 : null,
    };
  }
  statuses['slot-3'].status = 'invalid_key';

  // Auto mode skips slot-1 (cooldown) and slot-3 (invalid_key) and unconfigured slots -> picks slot-2 first
  const autoOrdered = selectCandidateSlots(slots, statuses, 'auto', 'slot-1', now);
  assert.equal(autoOrdered[0].id, 'slot-2');

  // Manual mode selects exact chosen slot
  const manualOrdered = selectCandidateSlots(slots, statuses, 'manual', 'slot-1', now);
  assert.equal(manualOrdered.length, 1);
  assert.equal(manualOrdered[0].id, 'slot-1');
});

test('usage cost calculation and spending limit enforcement', () => {
  const slots = createDefault12Slots();
  const slot3 = slots[2]; // OpenAI $2/1M in, $10/1M out
  const cost = calculateUsageCostUsd(500_000, 100_000, slot3);
  assert.equal(cost, 2.0);

  const limits = createDefaultSpendingLimits();
  const ledger = createEmptyUsageLedger();
  ledger.dailyCostUsd = 5.05;
  const check = checkSpendingLimit(ledger, limits);
  assert.equal(check.allowed, false);
  assert.ok(check.reason?.includes('Daily spending limit'));
});
