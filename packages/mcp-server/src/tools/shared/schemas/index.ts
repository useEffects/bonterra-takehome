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

export const createInput = z.object({
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
});

export const idInput = z.object({ requestId: z.string() });
