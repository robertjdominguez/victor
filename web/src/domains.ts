import type { LucideIcon } from "lucide-react";

interface DomainLink {
  title: string;
  href: string;
  icon?: LucideIcon;
}

// The domains `victor new` made, one entry each. It adds them here, and
// the core stays out of this file: an installation that keeps its own
// domains can take core updates without conflicts over it.
// An entry without an icon gets a folder.
export const domains: DomainLink[] = [];
