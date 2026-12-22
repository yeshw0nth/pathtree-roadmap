import type { Metadata } from "next";
import { Geist, Geist_Mono, Shantell_Sans } from "next/font/google";
import { InkProvider } from "@/lib/ink/react/provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const shantellSans = Shantell_Sans({
  variable: "--font-hand",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "PathTree — Looseleaf Paper Roadmap Studio",
  description:
    "Plan daily routines, monthly sprints, and learning targets on a playful hand-drawn drag-and-drop paper studio canvas.",
};

const themeInitScript = `
(function() {
  try {
    var stored = window.localStorage.getItem('pathtree-theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (!stored && prefersDark)) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${shantellSans.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <InkProvider>{children}</InkProvider>
      </body>
    </html>
  );
}
