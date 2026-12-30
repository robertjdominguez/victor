import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { NotesStoreProvider } from "@/hooks/notes-store";
import { PageTransitionShell } from "@/components/page-transition";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppShell } from "@/components/app-shell";
import { notesApi } from "@/lib/notes-api";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Victor",
  description: "A workspace organized by domain. The first is notes.",
};

/**
 * The server renders the initial note list. A failure here means the
 * API is down — pass null and the UI says so (the store's `loaded`
 * flips to false and the page shows a "couldn't load" state).
 */
async function loadInitialNotes(): Promise<
  import("@/lib/notes-api").Note[] | null
> {
  try {
    return await notesApi.list();
  } catch {
    return null;
  }
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const initial = await loadInitialNotes();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NotesStoreProvider initial={initial}>
            <SidebarProvider>
              <AppShell>
                <PageTransitionShell>{children}</PageTransitionShell>
              </AppShell>
            </SidebarProvider>
            <Toaster richColors position="top-center" />
          </NotesStoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
