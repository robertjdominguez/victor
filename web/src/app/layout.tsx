import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { NotesStoreProvider } from "@/hooks/notes-store";
import { AppSidebar } from "@/components/app-sidebar";
import { AppHeader } from "@/components/app-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { PageTransitionShell } from "@/components/page-transition";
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
  description: "Notes, with the architecture to outlast the stack.",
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
              <div className="flex min-h-dvh w-full">
                <AppSidebar />
                <SidebarInset className="flex min-w-0 flex-1 flex-col">
                  <AppHeader />
                  <PageTransitionShell>{children}</PageTransitionShell>
                </SidebarInset>
              </div>
            </SidebarProvider>
            <Toaster richColors position="top-center" />
          </NotesStoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
