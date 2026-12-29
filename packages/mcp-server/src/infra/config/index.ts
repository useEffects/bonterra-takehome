import { join } from 'node:path';

export type TransportMode = 'stdio' | 'http' | 'sse';

export interface ServerConfig {
  transport: TransportMode;
  host: string;
  port: number;
  database: string;
  fixtureUserId: string | undefined;
  requireIdentity: boolean;
}

export function readConfig(args: string[], env: NodeJS.ProcessEnv): ServerConfig {
  const transport = option(args, '--transport') ?? env.BONTERRA_TRANSPORT ?? 'stdio';
  if (transport !== 'stdio' && transport !== 'http' && transport !== 'sse') {
    throw new Error('Transport must be stdio, http, or sse.');
  }
  const port = Number(option(args, '--port') ?? env.BONTERRA_PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535)
    throw new Error('Port must be between 0 and 65535.');
  return {
    transport,
    host: option(args, '--host') ?? env.BONTERRA_HOST ?? '127.0.0.1',
    port,
    database: env.BONTERRA_DB_PATH ?? join(process.cwd(), '.bonterra', 'data.sqlite'),
    fixtureUserId: env.BONTERRA_TEST_USER ?? env.BONTERRA_STAFF_ID,
    requireIdentity:
      args.includes('--require-identity') || env.BONTERRA_REQUIRE_IDENTITY === 'true',
  };
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index !== -1) return args[index + 1];
  return args.find((arg) => arg.startsWith(`${name}=`))?.slice(name.length + 1);
}
