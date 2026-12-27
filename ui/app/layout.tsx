import type { Metadata } from "next";
import "./globals.css";
import Providers from "../src/providers";
import { domains } from "../src/domains";
import { RouteView } from "../src/route-view";

export const metadata: Metadata = {
  title: "Victor",
  description: "A home for the domains.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <header className="topbar">
            <nav className="nav">
              <span className="brand">Victor</span>
              {domains.map((domain) => (
                <a key={domain.name} href={domain.href}>
                  {domain.label}
                </a>
              ))}
            </nav>
          </header>
          <RouteView>
            <main className="shell">{children}</main>
          </RouteView>
        </Providers>
      </body>
    </html>
  );
}
