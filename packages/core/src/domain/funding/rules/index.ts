import type { Fund, FundSummary } from '../contracts/index.ts';

export function availableFunding(
  fund: Pick<Fund, 'allocationCents' | 'committedCents' | 'paidCents'>,
): number {
  return fund.allocationCents - fund.committedCents - fund.paidCents;
}

export function summarizeFund(fund: Fund): FundSummary {
  return { ...fund, availableCents: availableFunding(fund) };
}
