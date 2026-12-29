import type { RequestActor } from '@bonterra/core';

export const TEST_USER_TOKEN = Symbol('TEST_USER');

export interface FixtureUserContext {
  user: RequestActor | undefined;
}

const identities: Record<string, RequestActor> = {
  'bridge-caseworker': { id: 'bridge-caseworker', nonprofitId: 'bridge', role: 'case_worker' },
  'bridge-manager': { id: 'bridge-manager', nonprofitId: 'bridge', role: 'program_manager' },
  'bridge-finance': { id: 'bridge-finance', nonprofitId: 'bridge', role: 'finance' },
  'harbor-caseworker': { id: 'harbor-caseworker', nonprofitId: 'harbor', role: 'case_worker' },
  'harbor-manager': { id: 'harbor-manager', nonprofitId: 'harbor', role: 'program_manager' },
  'harbor-finance': { id: 'harbor-finance', nonprofitId: 'harbor', role: 'finance' },
};

export const TEST_USER: RequestActor = {
  id: 'bridge-caseworker',
  nonprofitId: 'bridge',
  role: 'case_worker',
};

export function getTestUser(
  value: string | undefined,
  requireIdentity = false,
): RequestActor | undefined {
  if (requireIdentity)
    return value !== undefined && Object.hasOwn(identities, value) ? identities[value] : undefined;
  return value !== undefined && Object.hasOwn(identities, value)
    ? (identities[value] ?? TEST_USER)
    : TEST_USER;
}
