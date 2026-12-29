export interface Fund {
  id: string;
  nonprofitId: string;
  name: string;
  allocationCents: number;
  committedCents: number;
  paidCents: number;
}

export interface FundSummary extends Fund {
  availableCents: number;
}

export interface FundingStore {
  findFund(nonprofitId: string, id: string): Fund | undefined;
  listFunds(nonprofitId: string): Fund[];
}
