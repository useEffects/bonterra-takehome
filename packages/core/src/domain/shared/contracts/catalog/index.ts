import type { FundingStore } from '../../../funding/contracts/index.ts';
import type { ParticipantStore } from '../../../participants/contracts/index.ts';

export interface CatalogStore extends ParticipantStore, FundingStore {}

export interface CatalogUnitOfWork {
  read<T>(operation: (store: CatalogStore) => T): Promise<T>;
}
