import type { Metadata } from "next";
import "./globals.css";
import Providers from "../src/providers";
import Sidenav from "../src/sidenav";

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
          <Sidenav>{children}</Sidenav>
        </Providers>
      </body>
    </html>
  );
}
