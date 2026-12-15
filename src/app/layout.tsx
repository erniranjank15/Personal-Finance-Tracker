import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "NK Finance Planner - Smart Budget Allocation & Reminders",
  description:
    "Modern Next.js personal finance planner with 50/30/10/10 allocation, sub-fund transfers, isolated calculation notes, cash in hand, PDF reports, and custom reminder notifications.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="font-sans antialiased text-slate-50 bg-slate-950 selection:bg-indigo-500/30">
        {/* Ambient Background Blobs */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-[10%] left-[10%] w-[400px] h-[400px] rounded-full blur-[90px] opacity-30 bg-gradient-to-br from-indigo-500 to-blue-500" />
          <div className="absolute -bottom-[10%] right-[15%] w-[450px] h-[450px] rounded-full blur-[90px] opacity-30 bg-gradient-to-br from-pink-500 to-violet-500" />
          <div className="absolute top-[40%] left-[50%] -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] rounded-full blur-[90px] opacity-25 bg-gradient-to-br from-emerald-500 to-cyan-500" />
        </div>
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
