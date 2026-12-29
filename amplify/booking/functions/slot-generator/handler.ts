import { queryProvidersByStatus } from '../../core/repositories/providerRepo';
import {
  materializationWindow,
  materializeProviderSlots,
  runInBatches,
  splitAvailabilityDeps,
  type AvailabilityDeps,
} from '../../core/repositories/slotRepo';
import type { MaterializationResult } from '../../core/types';

const PROVIDER_CONCURRENCY = 5;

export interface SlotGeneratorSummary extends MaterializationResult {
  processed: number;
  succeeded: number;
  failed: number;
}

/**
 * Daily rolling-window top-up: rematerializes every APPROVED provider's
 * [today, today + bookingWindowDays] (max 60) in Sri Lanka time.
 * One provider failing never aborts the rest of the run.
 */
export async function runSlotGenerator(
  deps: AvailabilityDeps = {},
): Promise<SlotGeneratorSummary> {
  const { providers: providerDeps, slots: slotDeps } = splitAvailabilityDeps(deps);
  const now = deps.now ?? new Date();
  const providers = await queryProvidersByStatus('APPROVED', providerDeps);

  const results = await runInBatches(providers, PROVIDER_CONCURRENCY, async (provider) => {
    try {
      return await materializeProviderSlots(
        {
          providerId: provider.providerId,
          tenantId: provider.tenantId,
          slotDurationMinutes: provider.slotDurationMinutes,
          ...materializationWindow(provider, now),
        },
        { ...slotDeps, now },
      );
    } catch (err) {
      // IDs and error metadata only: no names, phones or other provider PII.
      console.error('slot-generator provider failed', {
        providerId: provider.providerId,
        errorName: (err as Error)?.name,
        message: (err as Error)?.message,
      });
      return null;
    }
  });

  const succeeded = results.filter((r): r is MaterializationResult => r !== null);
  const sum = (key: keyof MaterializationResult) =>
    succeeded.reduce((total, r) => total + r[key], 0);

  return {
    processed: providers.length,
    succeeded: succeeded.length,
    failed: providers.length - succeeded.length,
    created: sum('created'),
    replaced: sum('replaced'),
    deleted: sum('deleted'),
    preserved: sum('preserved'),
  };
}

export const handler = async (): Promise<SlotGeneratorSummary> => {
  const summary = await runSlotGenerator();
  console.log('slot-generator summary', summary);
  return summary;
};
