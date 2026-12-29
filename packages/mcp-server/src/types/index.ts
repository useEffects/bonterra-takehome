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

export type McpErrorCode = string;

export interface McpErrorResult {
  error: {
    statusCode: number;
    code: McpErrorCode;
    message: string;
  };
}
