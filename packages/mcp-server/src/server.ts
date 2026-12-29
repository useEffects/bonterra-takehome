import type { AssistanceRequest, RequestActor, RequestApplication } from '@bonterra/core';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { authenticationError, handleToolError, toolError } from './errors.ts';
import { resolveIdentity } from './identity.ts';
import type { McpRequest, RequestCreateInput, RequestIdInput } from './types/index.ts';

const requestSchema = z.object({
  id: z.string(),
  nonprofitId: z.string(),
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
  status: z.enum(['Pending', 'Approved', 'Rejected', 'Paid']),
});
const errorSchema = z.object({
  error: z.object({
    code: z.enum([
      'VALIDATION_ERROR',
      'AUTHENTICATION_ERROR',
      'FORBIDDEN',
      'NOT_FOUND',
      'REQUEST_CONFLICT',
      'INSUFFICIENT_FUNDING',
      'INTERNAL_ERROR',
    ]),
    message: z.string(),
  }),
});
const singleOutput = z
  .object({ request: requestSchema.optional(), error: errorSchema.shape.error.optional() })
  .refine(
    (value) => Boolean(value.request) !== Boolean(value.error),
    'Exactly one result is required.',
  );
const listOutput = z
  .object({
    requests: z.array(requestSchema).optional(),
    error: errorSchema.shape.error.optional(),
  })
  .refine(
    (value) => Boolean(value.requests) !== Boolean(value.error),
    'Exactly one result is required.',
  );
const createInput = z.object({
  participantId: z.string(),
  fundId: z.string(),
  purpose: z.string(),
  amountCents: z.number().int(),
});
const idInput = z.object({ requestId: z.string() });

export function createMcpServer(
  service: RequestApplication,
  staffId: string | undefined,
): McpServer {
  const server = new McpServer({ name: 'bonterra-mcp', version: '0.0.0' });
  const actor = resolveIdentity(staffId);

  server.registerTool(
    'request_create',
    {
      description: 'Submit a pending assistance request for an existing participant and fund.',
      inputSchema: createInput,
      outputSchema: singleOutput,
    },
    (input) =>
      handle(actor, (caller) =>
        service.create(caller, input satisfies RequestCreateInput).then(requestResult),
      ),
  );
  server.registerTool(
    'request_get',
    {
      description: 'Retrieve a request belonging to the caller nonprofit.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      handle(actor, (caller) =>
        service.get(caller, (input satisfies RequestIdInput).requestId).then(requestResult),
      ),
  );
  server.registerTool(
    'request_list',
    {
      description: 'List requests belonging to the caller nonprofit.',
      inputSchema: z.object({}),
      outputSchema: listOutput,
    },
    () => handle(actor, (caller) => service.list(caller).then(listResult)),
  );
  server.registerTool(
    'request_approve',
    {
      description: 'Approve a pending request and reserve its full amount.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      handle(actor, (caller) =>
        service.approve(caller, (input satisfies RequestIdInput).requestId).then(requestResult),
      ),
  );
  server.registerTool(
    'request_reject',
    {
      description: 'Reject a pending request without changing funding.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      handle(actor, (caller) =>
        service.reject(caller, (input satisfies RequestIdInput).requestId).then(requestResult),
      ),
  );
  server.registerTool(
    'request_pay',
    {
      description: 'Record one simulated full payment for an approved request.',
      inputSchema: idInput,
      outputSchema: singleOutput,
    },
    (input) =>
      handle(actor, (caller) =>
        service.pay(caller, (input satisfies RequestIdInput).requestId).then(requestResult),
      ),
  );
  return server;
}

async function handle(
  actor: RequestActor | undefined,
  operation: (actor: RequestActor) => Promise<CallToolResult>,
): Promise<CallToolResult> {
  if (!actor) return toolError(authenticationError());
  try {
    return await operation(actor);
  } catch (error) {
    return handleToolError(error);
  }
}

function requestResult(request: AssistanceRequest): CallToolResult {
  const result: McpRequest = request;
  return {
    content: [{ type: 'text', text: JSON.stringify({ request: result }) }],
    structuredContent: { request: result },
  };
}

function listResult(requests: AssistanceRequest[]): CallToolResult {
  return {
    content: [{ type: 'text', text: JSON.stringify({ requests }) }],
    structuredContent: { requests },
  };
}
