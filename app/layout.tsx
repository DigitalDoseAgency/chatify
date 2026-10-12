import type { Metadata } from "next";
import "./globals.css";
import FacebookSdk from "@/components/meta/FacebookSdk";
import SessionManager from "@/components/session/SessionManager";

export const metadata: Metadata = {
  title: "Chatify - WhatsApp Business Portal",
  description: "Enterprise WhatsApp Business Cloud API Portal",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col font-sans bg-slate-50/50 text-slate-900 selection:bg-emerald-100 selection:text-emerald-900">
        <FacebookSdk />
        <SessionManager />
        {children}
      </body>
    </html>
  );
}
