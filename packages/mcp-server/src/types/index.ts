export type McpRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Paid';

export interface McpRequest {
  id: string;
  nonprofitId: string;
  participantId: string;
  fundId: string;
  purpose: string;
  amountCents: number;
  status: McpRequestStatus;
}

export interface RequestCreateInput {
  participantId: string;
  fundId: string;
  purpose: string;
  amountCents: number;
}

export interface RequestIdInput {
  requestId: string;
}

export interface RequestResult {
  request: McpRequest;
}

export interface RequestListResult {
  requests: McpRequest[];
}

export type McpErrorCode =
  | 'VALIDATION_ERROR'
  | 'AUTHENTICATION_ERROR'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'REQUEST_CONFLICT'
  | 'INSUFFICIENT_FUNDING'
  | 'INTERNAL_ERROR';

export interface McpErrorResult {
  error: {
    code: McpErrorCode;
    message: string;
  };
}
