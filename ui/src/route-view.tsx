"use client";

import type * as React from "react";
import { ViewTransition } from "react";

// Between routes, the browser performs the move: the region of content
// it changes is named "route", and the leaving page's snapshot cross
// with the arriving one. The choreography of that move is CSS
// (app/globals.css), which names the two sides and gives each its
// arc; the arriving side is live, so its Stage (src/stage.tsx)
// entrances play on top of the cross.
//
// React's own ViewTransition component (19.3) is the seam: it assigns
// the transition's name to the child it wraps, so the page's <main>
// is the region and the static top bar stays out of it.
export function RouteView({ children }: { children: React.ReactNode }) {
  return <ViewTransition name="route">{children}</ViewTransition>;
}
