import type { HttpRoutes } from "./http/http-routes.ts";
import type { RoutesCors } from "./http/wire.ts";
import type { McpToolset } from "./mcp.ts";
import type { ComposeOptions } from "./services/options.ts";

/** What a domain offers the faces: enough to mount it without naming it. */
export interface DomainModule {
  routes(
    options: ComposeOptions,
    face: { log: (error: unknown) => void; cors?: RoutesCors },
  ): HttpRoutes;
  tools(toolset: McpToolset, options: ComposeOptions): void;
}

/**
 * One service per composition. A domain's routes and tools are given the
 * same options object, so they get the same service: with the memory store,
 * what the agent writes is what the routes serve.
 */
export function oncePerOptions<T>(
  compose: (options: ComposeOptions) => T,
): (options: ComposeOptions) => T {
  const made = new WeakMap<ComposeOptions, { service: T }>();
  return (options) => {
    let entry = made.get(options);
    if (!entry) made.set(options, (entry = { service: compose(options) }));
    return entry.service;
  };
}
