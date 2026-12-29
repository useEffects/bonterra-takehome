import { z } from 'zod';

export const requestSchema = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
  status: z.enum(['Pending', 'Approved', 'Rejected', 'Paid']),
});

const errorSchema = z.object({
  statusCode: z.number().int(),
  code: z.string(),
  message: z.string(),
});

export const singleOutput = z.object({
  request: requestSchema.optional(),
  error: errorSchema.optional(),
});

export const listOutput = z.object({
  requests: z.array(requestSchema).optional(),
  error: errorSchema.optional(),
});

export const participantSchema = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  name: z.string(),
});
export const fundSchema = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  name: z.string(),
  allocationCents: z.number().int(),
  committedCents: z.number().int(),
  paidCents: z.number().int(),
  availableCents: z.number().int(),
});
export const participantOutput = z.object({
  participant: participantSchema.optional(),
  error: errorSchema.optional(),
});
export const participantListOutput = z.object({
  participants: z.array(participantSchema).optional(),
  error: errorSchema.optional(),
});
export const fundOutput = z.object({ fund: fundSchema.optional(), error: errorSchema.optional() });
export const fundListOutput = z.object({
  funds: z.array(fundSchema).optional(),
  error: errorSchema.optional(),
});

export const createInput = z.object({
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
});

export const idInput = z.object({ requestId: z.string() });
export const participantIdInput = z.object({ participantId: z.string() });
export const fundIdInput = z.object({ fundId: z.string() });
export const fundingSummaryInput = z.object({ fundId: z.string().optional() });
