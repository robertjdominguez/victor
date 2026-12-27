"use client";

// The web's scaffolding: a rail beside the stage, and a way of calling
// it on the narrow web. The rail reads the domain registry (src/domains.ts)
// — a new domain joins the navigation without touching this file — and
// the brand is the home: clicking it returns to the index.
//
// One rail, two modes, decided by the breakpoint (Mantine's md): wide,
// the rail stands in as the first column of the frame; narrow, it
// retreats off-canvas and the topbar's toggle draws it out. When
// closed, the rail is `inert`, so the keyboard cannot wander into a
// panel that is not there.
//
// Its manners: opening moves focus to the first entry, and closing —
// whether by the toggle, the scrim, Escape, or a route change that
// means the rail's work is done — returns it to the toggle that
// summoned it. Its movement is the Stage's voice (src/stage.tsx) in
// CSS (app/globals.css): the same 200ms, the same ease, no overshoot.
//
// Which mode we are in is a matter of the viewport, and the viewport
// is the browser's to say: the query below and the 992px rule in
// app/globals.css are the same number in two languages — keep them
// together.

import type * as React from "react";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { domains } from "./domains";
import { RouteView } from "./route-view";

const WIDE = "(min-width: 992px)"; // Mantine's md; see app/globals.css

// The server paints the narrow web (it cannot know the reader's), and
// the hook settles the truth the moment the page is in a browser.
function useIsWide(query: string): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setWide(media.matches);
    setWide(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [query]);
  return wide;
}

export default function Sidenav({ children }: { children: React.ReactNode }) {
  const narrow = !useIsWide(WIDE);

  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const railRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);

  const section = domains.find((domain) => isActive(domain.href));

  // A route change while the drawer is open is the drawer's purpose
  // being served: close it and let the page take the stage.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // The drawer is an interruption, and interruptions have manners:
  // focus moves into the rail when it opens, and back to the toggle
  // when it leaves. Escape closes from anywhere in the document.
  useEffect(() => {
    if (!narrow || !open) return;
    const first = railRef.current?.querySelector("a");
    const timer = setTimeout(() => first?.focus(), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      toggleRef.current?.focus();
    };
  }, [narrow, open]);

  return (
    <div className="frame">
      {narrow && open && (
        <button
          type="button"
          className="scrim"
          onClick={() => setOpen(false)}
          aria-label="Close sidenav"
        />
      )}

      {narrow && (
        <header className="topbar">
          <button
            ref={toggleRef}
            type="button"
            className="toggle"
            aria-expanded={open}
            aria-controls="sidenav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <Menu size={18} aria-hidden="true" />
            )}
            <span>{section ? section.label : "Victor"}</span>
          </button>
        </header>
      )}

      <nav
        id="sidenav"
        ref={railRef}
        className={narrow && open ? "rail rail--open" : "rail"}
        aria-label="Victor"
        inert={narrow && !open}
      >
        <Link className="brand" href="/">
          Victor
        </Link>
        <span className="rail-label" aria-hidden="true">
          Domain
        </span>
        <ul className="rail-list">
          {domains.map((domain) => (
            <li key={domain.name}>
              <Link
                className={
                  isActive(domain.href) ? "rail-link active" : "rail-link"
                }
                href={domain.href}
              >
                <domain.icon size={18} aria-hidden="true" />
                <span>{domain.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <main className="shell">
        <RouteView>{children}</RouteView>
      </main>
    </div>
  );
}
