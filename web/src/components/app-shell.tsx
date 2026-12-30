"use client";

import * as React from "react";
import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { AgentPanel } from "@/components/agent-panel";

/**
 * Client wrapper that owns the "is the agent panel open?" bit of
 * state, which the server layout can't hold. `children` is the
 * page content (wrapped in PageTransitionShell by the layout) and
 * is rendered between the sidebar and the agent panel.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [agentOpen, setAgentOpen] = React.useState(false);

  return (
    <div className="flex h-dvh w-full overflow-hidden">
      <AppSidebar />
      <main className="flex h-full min-w-0 flex-1 flex-col">
        <AppHeader
          agentOpen={agentOpen}
          onToggleAgent={() => setAgentOpen((v) => !v)}
        />
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </main>
      <AgentPanel open={agentOpen} />
    </div>
  );
}
