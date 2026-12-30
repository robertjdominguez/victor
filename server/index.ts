import { createNotesRoutes } from "./http/routes.ts";
import { createAgentRoutes } from "./http/agent-routes.ts";
import type { HttpRoutes } from "./http/http-routes.ts";
import {
  composeNotesService,
  composeAgentService,
  composeOptionsFromEnv,
  type AgentComposeOptions,
} from "./services/index.ts";
import { resolveCorsOrigin } from "./utils/cors.ts";
import { resolvePort } from "./utils/port.ts";
import { domains } from "./domains.ts";
import { createToolset } from "./mcp.ts";

export type { ComposeOptions } from "./services/index.ts";
export { resolveCorsOrigin } from "./utils/cors.ts";
export { resolvePort } from "./utils/port.ts";

/**
 * Transport options: CORS is a transport choice (same family as the
 * port), not a domain rule, so it sits with the HTTP face.
 */
export interface ServerOptions extends AgentComposeOptions {
  /** port to listen on; wins over the PORT environment (0 = let the OS choose) */
  port?: number;
  /** which origins may cross (CORS); wins over CORS_ORIGINS */
  corsOrigin?: string | string[];
}

/**
 * The composition root: the composition (composeNotesService), the
 * protocol (the routes), and the socket (Bun.serve) are each a
 * swappable piece. It returns the base URL: the one promise the
 * server makes.
 *
 * The root dispatches over an HttpRoutes registry. Notes is always
 * present; the agent route object is added when a model is configured.
 * The root does not name any domain: each route object carries its
 * domain, its match rule, and its handler, so adding a domain is an
 * additive change.
 */
export function createServer(options: ServerOptions = {}): string {
  const notesService = composeNotesService(options);

  const corsConfig = {
    origin:
      options.corsOrigin ??
      resolveCorsOrigin() ??
      (process.env.CORS_ORIGINS
        ? (process.env.CORS_ORIGINS as string | string[])
        : undefined),
  };

  const log = (error: unknown) => console.error(error);

  // The agent may call whatever the registered domains offer over MCP.
  const domainTools = createToolset();
  for (const domain of domains) domain.tools(domainTools, options);

  const agentService = composeAgentService(
    notesService,
    {
      ...options,
      // when no adapter was named, the face resolves one: postgres when
      // the shared store is postgres (so a process that named a database
      // lands its agent runs alongside its notes runs there), json on
      // disk otherwise. A face may always name one explicitly to choose.
      agentModel: options.agentModel ?? process.env.AGENT_MODEL,
    },
    domainTools.list(),
  );
  const routes: HttpRoutes[] = [
    createNotesRoutes({
      service: notesService,
      log,
      cors: corsConfig,
    }),
  ];

  if (agentService) {
    routes.push(
      createAgentRoutes({
        service: agentService,
        log,
        cors: corsConfig,
      }),
    );
  }

  for (const domain of domains)
    routes.push(domain.routes(options, { log, cors: corsConfig }));

  const dispatch = (
    req: Request,
    url: URL,
    setIdleTimeout: (seconds: number) => void,
  ): Promise<Response> => {
    const route = routes.find((r) => r.matches(url));
    if (route) {
      if (route.idleTimeout !== undefined) setIdleTimeout(route.idleTimeout);
      return route.handle(req, url);
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({
          error: {
            code: "UNKNOWN_PATH",
            message: "unknown resource",
            issues: [],
          },
        }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        },
      ),
    );
  };

  const server = Bun.serve({
    port: resolvePort(options.port),
    fetch: (req, server) =>
      dispatch(req, new URL(req.url), (seconds) =>
        server.timeout(req, seconds),
      ),
  });

  return `http://localhost:${server.port}`;
}

/** `bun server/index.ts` — the server for a person's shell. */
if (import.meta.main) {
  const url = createServer(composeOptionsFromEnv());
  console.log(`victor: ${url}`);
}
