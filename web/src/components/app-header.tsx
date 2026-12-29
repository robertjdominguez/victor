"use client";

import * as React from "react";
import { BotIcon } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

export function AppHeader({
  agentOpen,
  onToggleAgent,
}: {
  agentOpen: boolean;
  onToggleAgent: () => void;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background px-3">
      <SidebarTrigger />
      <span className="text-sm font-semibold">Victor</span>
      <Button
        variant={agentOpen ? "secondary" : "ghost"}
        size="sm"
        className="ml-auto gap-1.5"
        aria-pressed={agentOpen}
        onClick={onToggleAgent}
      >
        <BotIcon />
        Assistant
      </Button>
    </header>
  );
}
