import { AsyncLocalStorage } from 'node:async_hooks';
import type { RequestActor } from '@bonterra/core';
import { Injectable } from '@nestjs/common';

export interface RequestContext {
  sessionId: string;
  user: RequestActor;
  toolName: string;
  requestId: string | number;
}

@Injectable()
export class RequestContextService {
  private readonly storage = new AsyncLocalStorage<RequestContext>();

  run<T>(context: RequestContext, operation: () => T): T {
    return this.storage.run(context, operation);
  }

  get current(): RequestContext {
    const context = this.storage.getStore();
    if (!context) throw new Error('No MCP request context is active.');
    return context;
  }
}
