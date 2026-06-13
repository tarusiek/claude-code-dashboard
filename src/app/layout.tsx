import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { FiltersProvider } from "@/components/FiltersProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LangProvider } from "@/components/LangProvider";
import { CommandPalette } from "@/components/CommandPalette";
import { ShortcutsHelp } from "@/components/ShortcutsHelp";
import { PageTransition } from "@/components/PageTransition";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Claude Code Dashboard — local usage, cost & insights",
    template: "%s · Claude Code Dashboard",
  },
  description:
    "A private, local-first analytics dashboard for Claude Code. Track token usage, estimated spend, cache savings, sessions, projects, coding rhythm and productivity — all read from ~/.claude on your machine.",
  keywords: [
    "Claude Code",
    "Claude Code dashboard",
    "AI usage analytics",
    "token usage",
    "LLM cost tracking",
    "developer productivity",
    "Anthropic",
    "self-hosted",
  ],
  applicationName: "Claude Code Dashboard",
  authors: [{ name: "tarusiek" }],
  openGraph: {
    title: "Claude Code Dashboard",
    description:
      "Local-first analytics for Claude Code: usage, estimated cost, cache savings, coding rhythm and productivity insights.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0e1117",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="h-full bg-base text-fg">
        <LangProvider>
          <ThemeProvider>
            <FiltersProvider>
              <CommandPalette />
              <ShortcutsHelp />
              <div className="flex h-screen overflow-hidden">
                <Sidebar />
                <div className="flex min-w-0 flex-1 flex-col">
                  <Topbar />
                  <main className="min-h-0 flex-1 overflow-y-auto px-6 py-6 lg:px-9 lg:py-8">
                    <PageTransition>{children}</PageTransition>
                  </main>
                </div>
              </div>
            </FiltersProvider>
          </ThemeProvider>
        </LangProvider>
      </body>
    </html>
  );
}
