import type { IncomingMessage, ServerResponse } from 'node:http';
import { All, Controller, Get, Inject, Post, Req, Res } from '@nestjs/common';
import { HttpSessionsService } from '../http/index.ts';
import { SseSessionsService } from '../sse/index.ts';

export const TRANSPORT_OPTIONS = Symbol('TRANSPORT_OPTIONS');

@Controller()
export class TransportController {
  constructor(
    @Inject(HttpSessionsService) private readonly http: HttpSessionsService,
    @Inject(SseSessionsService) private readonly sse: SseSessionsService,
    @Inject(TRANSPORT_OPTIONS) private readonly options: { legacyOnly: boolean },
  ) {}

  @All('/mcp')
  modern(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    if (this.options.legacyOnly) {
      response.writeHead(404).end();
      return Promise.resolve();
    }
    return this.http.handle(request, response);
  }

  @Get('/sse')
  legacy(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    return this.sse.connect(request, response);
  }

  @Post('/messages')
  message(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    const url = new URL(request.url ?? '/', 'http://localhost');
    return this.sse.message(request, response, url.searchParams.get('sessionId'));
  }
}
