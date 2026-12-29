import type { AssistanceRequest } from '@bonterra/core';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { McpRequest } from '../../../types/index.ts';

export function requestResult(request: AssistanceRequest): CallToolResult {
  const result = toMcpRequest(request);
  return {
    content: [{ type: 'text', text: JSON.stringify({ request: result }) }],
    structuredContent: { request: result },
  };
}

export function listResult(requests: AssistanceRequest[]): CallToolResult {
  const result = requests.map(toMcpRequest);
  return {
    content: [{ type: 'text', text: JSON.stringify({ requests: result }) }],
    structuredContent: { requests: result },
  };
}

function toMcpRequest(request: AssistanceRequest): McpRequest {
  return {
    id: request.id,
    nonprofitId: request.nonprofitId,
    participantId: request.participantId,
    fundId: request.fundId,
    purpose: request.purpose,
    amountCents: request.amountCents,
    status: request.status,
  };
}
