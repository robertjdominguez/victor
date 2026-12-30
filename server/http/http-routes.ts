/**
 * The one shape every HTTP domain module shares: the domain its routes
 * belong to, the prefix it owns, and the handler for requests under it.
 *
 * The composition root dispatches over a registry of these without naming
 * any domain, so adding a domain is an additive change: provide an
 * HttpRoutes object and the root mounts it after the notes routes.
 */
export interface HttpRoutes {
  /** which domain this route object serves (notes, agent, and future ones) */
  readonly domain: string;
  /**
   * True when the request belongs to this domain. Owned by the domain's
   * route module, not the composition root, so the root never needs to know
   * the domain's path contract.
   */
  matches(url: URL): boolean;
  /**
   * Seconds a request may go without traffic before the server drops it;
   * 0 = never. Absent, the server's own default applies.
   */
  readonly idleTimeout?: number;
  /** translate a matched request into a Response */
  handle(req: Request, url: URL): Promise<Response>;
}
