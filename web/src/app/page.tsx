import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * The index is a front door, not a page. It tells the user where
 * they are, gives them the route to the section, and then gets out
 * of their way. No data, no fetch, no state.
 */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-semibold tracking-tight">Victor</h1>
      <p className="text-sm text-muted-foreground">
        Work lives one screen away. Start with the first domain, notes.
      </p>
      <Button asChild size="lg">
        <Link href="/notes">Notes</Link>
      </Button>
    </main>
  );
}
