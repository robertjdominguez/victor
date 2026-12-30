import type { DomainModule } from "./domain.ts";

// The domains `victor new` made, one entry each. It adds them here, and
// the core stays out of this file: an installation that keeps its own
// domains can take core updates without conflicts over it.
export const domains: DomainModule[] = [];
