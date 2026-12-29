import { Button } from "@/components/ui/button";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export default async function Home() {
  let status: string;
  try {
    const res = await fetch(`${API_URL}/notes`, { cache: "no-store" });
    status = `the API is on ${API_URL} (HTTP ${res.status})`;
  } catch {
    status = `the API is not reachable at ${API_URL}`;
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 py-32">
      <h1 className="text-3xl font-semibold tracking-tight">Victor</h1>
      <p className="max-w-md text-center text-sm opacity-70">
        {status}. The UI commits land on top of this scaffold.
      </p>
      <Button variant="outline" size="sm">
        Shadcn is wired — commit 2 lands here
      </Button>
    </main>
  );
}
