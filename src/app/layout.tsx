import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { FiltersProvider } from "@/components/FiltersProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LangProvider } from "@/components/LangProvider";
import { CommandPalette } from "@/components/CommandPalette";
import { ShortcutsHelp } from "@/components/ShortcutsHelp";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Ultimate Dashboard - Claude Code",
  description: "Lokalny panel analityczny i administracyjny dla Claude Code / Claude Cowork",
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
                  <main className="min-h-0 flex-1 overflow-y-auto px-6 py-6 lg:px-9 lg:py-8">{children}</main>
                </div>
              </div>
            </FiltersProvider>
          </ThemeProvider>
        </LangProvider>
      </body>
    </html>
  );
}
