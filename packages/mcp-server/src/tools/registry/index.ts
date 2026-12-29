import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Inject, Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { RequestContextService } from '../../infra/context/request/index.ts';
import { contextParameters, errorMessages, toolMetadata } from '../../infra/decorators/index.ts';
import { ToolBoundary } from '../../infra/errors/index.ts';
import { REQUEST_TOOLS } from '../index.ts';

@Injectable()
export class ToolRegistry {
  constructor(
    @Inject(ModuleRef) private readonly modules: ModuleRef,
    @Inject(ToolBoundary) private readonly boundary: ToolBoundary,
    @Inject(RequestContextService) private readonly context: RequestContextService,
  ) {}

  register(server: McpServer, fallbackSessionId: string): void {
    for (const controller of REQUEST_TOOLS) {
      const instance = this.modules.get(controller, { strict: false });
      if (!instance) throw new Error(`MCP tool controller is not registered: ${controller.name}`);
      const prototype = Object.getPrototypeOf(instance);
      const metadata = toolMetadata(prototype);
      if (!metadata) throw new Error(`MCP tool metadata is missing: ${controller.name}`);
      const overrides = errorMessages(prototype);
      server.registerTool(
        metadata.name,
        {
          description: metadata.description,
          inputSchema: metadata.inputSchema,
          outputSchema: metadata.outputSchema,
        },
        (input, extra) =>
          this.boundary.run(metadata.name, extra, overrides, fallbackSessionId, () =>
            this.invoke(instance, input),
          ),
      );
    }
  }

  private async invoke(instance: object, input: unknown): Promise<CallToolResult> {
    const handler: unknown = Reflect.get(instance, 'handle');
    if (typeof handler !== 'function') throw new Error('MCP tool handler is missing.');
    const args: unknown[] = [input];
    for (const [index, kind] of contextParameters(Object.getPrototypeOf(instance))) {
      args[index] = kind === 'user' ? this.context.current.user : this.context.current.sessionId;
    }
    const result: unknown = await Reflect.apply(handler, instance, args);
    if (!isToolResult(result)) throw new Error('MCP tool returned an invalid result.');
    return result;
  }
}

function isToolResult(value: unknown): value is CallToolResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'content' in value &&
    Array.isArray(value.content)
  );
}
