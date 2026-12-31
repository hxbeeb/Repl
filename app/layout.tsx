import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";
import "highlight.js/styles/github-dark.css";
import { SessionProvider } from "@/components/SessionProvider";

const nunito = Nunito({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Repl: describe an app, get an app",
  description: "Describe a website or mobile app in your own words. Repl writes it, runs it and gives you the code.",
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><rect width='24' height='24' rx='8' fill='%23FFB31A'/><g fill='%232B1D12'><rect x='9.25' y='4' width='5.5' height='5.5' rx='2'/><rect x='4' y='9.25' width='5.5' height='5.5' rx='2'/><rect x='14.5' y='9.25' width='5.5' height='5.5' rx='2'/><rect x='9.25' y='14.5' width='5.5' height='5.5' rx='2'/></g></svg>",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={nunito.variable}>
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
