import type { Metadata } from "next";
import Link from "next/link";
import { domains } from "@/domains";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Victor", template: "%s · Victor" },
  description:
    "The web face of Victor — small domains behind stable contracts, one face per domain.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <header>
          <Link href="/" className="wordmark">
            victor
          </Link>
          <nav>
            {domains.map((domain) => (
              <Link key={domain.name} href={domain.href}>
                {domain.label}
              </Link>
            ))}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
