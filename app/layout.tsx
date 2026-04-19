import type { Metadata } from "next";
import { Geist, Geist_Mono, JetBrains_Mono, Playfair_Display } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { syncUserWithDatabase } from "@/lib/actions/user.actions";
import "./globals.css";
import { cn } from "@/lib/utils";

const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BookClub — Read Together, Think Deeper",
  description: "Private reading clubs for deep thinkers. Weekly structured discussions and a permanent archive of your group's best insights.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await syncUserWithDatabase()

  return (
    <ClerkProvider>
      <html
        lang="en"
        className={cn(
          "h-full antialiased",
          geistSans.variable,
          geistMono.variable,
          jetbrainsMono.variable,
          playfairDisplay.variable,
          "font-mono",
        )}
      >
        <body className="min-h-full flex flex-col">{children}</body>
      </html>
    </ClerkProvider>
  );
}
