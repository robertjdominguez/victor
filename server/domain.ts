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
