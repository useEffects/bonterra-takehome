import { CoreError } from '../../../errors/core-error/index.ts';

export interface ScopedActor {
  nonprofitId: string;
  role: string;
}

export class AccessDeniedError extends CoreError {
  constructor() {
    super('FORBIDDEN', 'This staff role cannot perform that action.');
  }
}

export class CatalogNotFoundError extends CoreError {
  constructor(resource: 'participant' | 'fund') {
    super('NOT_FOUND', `The ${resource} was not found.`);
  }
}

export class CatalogValidationError extends CoreError {
  constructor(resource: 'participant' | 'fund') {
    super('VALIDATION_ERROR', `A ${resource} ID is required.`);
  }
}

export function hasRole(actor: ScopedActor, roles: readonly string[]): boolean {
  return Boolean(actor.nonprofitId.trim()) && roles.includes(actor.role);
}

export function requireReadAccess(actor: ScopedActor): void {
  if (!hasRole(actor, ['case_worker', 'program_manager', 'finance'])) throw new AccessDeniedError();
}
