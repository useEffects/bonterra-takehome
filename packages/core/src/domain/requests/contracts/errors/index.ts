import { CoreError } from '../../../../errors/core-error/index.ts';

export class RequestValidationError extends CoreError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message);
  }
}

export class RequestForbiddenError extends CoreError {
  constructor() {
    super('FORBIDDEN', 'This staff role cannot perform that action.');
  }
}

export class RequestNotFoundError extends CoreError {
  constructor(resource: 'request' | 'participant' | 'fund') {
    super('NOT_FOUND', `The ${resource} was not found.`);
  }
}

export class RequestConflictError extends CoreError {
  constructor(message: string) {
    super('REQUEST_CONFLICT', message);
  }
}

export class InsufficientFundingError extends CoreError {
  constructor() {
    super('INSUFFICIENT_FUNDING', 'The fund has insufficient available funding.');
  }
}
