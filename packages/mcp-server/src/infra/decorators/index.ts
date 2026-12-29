import 'reflect-metadata';
import type { z } from 'zod';

const TOOL = Symbol('mcp.tool');
const ERRORS = Symbol('mcp.errors');
const PARAMETERS = Symbol('mcp.parameters');

export interface McpToolMetadata {
  name: string;
  description: string;
  inputSchema: z.ZodType;
  outputSchema: z.ZodType;
}

export type ContextParameter = 'user' | 'session';

export function McpTool(metadata: McpToolMetadata): MethodDecorator {
  return (target, propertyKey) => {
    Reflect.defineMetadata(TOOL, metadata, target, propertyKey);
  };
}

export function ErrorMessage(code: string, message: string): MethodDecorator {
  return (target, propertyKey) => {
    const messages = errorMessages(target, propertyKey);
    messages.set(code, message);
    Reflect.defineMetadata(ERRORS, messages, target, propertyKey);
  };
}

export function CurrentUser(): ParameterDecorator {
  return (target, propertyKey, index) => parameter(target, propertyKey, index, 'user');
}

export function SessionId(): ParameterDecorator {
  return (target, propertyKey, index) => parameter(target, propertyKey, index, 'session');
}

export function toolMetadata(target: object): McpToolMetadata | undefined {
  return Reflect.getMetadata(TOOL, target, 'handle');
}

export function errorMessages(
  target: object,
  propertyKey: string | symbol = 'handle',
): Map<string, string> {
  const existing = Reflect.getMetadata(ERRORS, target, propertyKey);
  return existing instanceof Map ? existing : new Map<string, string>();
}

export function contextParameters(
  target: object,
  propertyKey: string | symbol = 'handle',
): Map<number, ContextParameter> {
  const existing = Reflect.getMetadata(PARAMETERS, target, propertyKey);
  return existing instanceof Map ? existing : new Map<number, ContextParameter>();
}

function parameter(
  target: object,
  propertyKey: string | symbol | undefined,
  index: number,
  kind: ContextParameter,
): void {
  if (propertyKey === undefined) return;
  const parameters = contextParameters(target, propertyKey);
  parameters.set(index, kind);
  Reflect.defineMetadata(PARAMETERS, parameters, target, propertyKey);
}
