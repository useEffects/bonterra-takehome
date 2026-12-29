import { randomUUID } from 'node:crypto';
import type { McpServer as McpServerType } from '@modelcontextprotocol/sdk/server/mcp.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Inject, Injectable } from '@nestjs/common';
import { ToolRegistry } from '../../../tools/registry/index.ts';

@Injectable()
export class McpServerFactory {
  constructor(@Inject(ToolRegistry) private readonly tools: ToolRegistry) {}

  create(): McpServerType {
    const server = new McpServer({ name: 'bonterra-mcp', version: '0.0.0' });
    this.tools.register(server, randomUUID());
    return server;
  }
}
