"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";
import {
  connectWhatsAppWithFacebookAction,
  disconnectWhatsAppAction,
} from "@/lib/meta/actions";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";
import DunningBanner from "@/components/billing/DunningBanner";
import ConnectWhatsAppButton from "@/components/whatsapp/ConnectWhatsAppButton";
import { useAuthStore } from "@/lib/store";

export interface DashboardLayoutProps {
  user: SessionUser;
  credential?: BusinessCredential | null;
  title?: string;
  subtitle?: string;
  noPadding?: boolean;
  allowDisconnected?: boolean;
  hasActivePlan?: boolean;
  children: React.ReactNode;
}

export default function DashboardLayout({
  user,
  credential,
  title,
  subtitle,
  noPadding = false,
  allowDisconnected = false,
  hasActivePlan,
  children,
}: DashboardLayoutProps) {
  const searchParams = useSearchParams();
  const statusParam = searchParams?.get("status");
  const errorParam = searchParams?.get("error");

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isConnecting, startConnectTransition] = useTransition();
  const [isDisconnecting, startDisconnectTransition] = useTransition();
  const [dismissBanner, setDismissBanner] = useState(false);

  // Synchronize authenticated user to persistent Zustand store
  const { setUser: setAuthUser } = useAuthStore();
  React.useEffect(() => {
    if (user) {
      setAuthUser(user);
    }
  }, [user, setAuthUser]);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("whatsapp_portal_sidebar_collapsed");
      if (saved !== null) {
        setIsSidebarCollapsed(saved === "true");
      }
    } catch {}
  }, []);

  const handleToggleSidebarCollapse = React.useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("whatsapp_portal_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  }, []);

  const isPreviouslyConnected = Boolean(
    credential?.wabaId && credential?.phoneNumberId
  );
  const isConnected = Boolean(
    isPreviouslyConnected &&
      credential?.accessToken &&
      credential?.status !== "disconnected"
  );

  const effectiveHasPlan =
    hasActivePlan !== undefined
      ? hasActivePlan
      : Boolean(user?.hasActivePlan);

  const handleConnect = () => {
    startConnectTransition(async () => {
      await connectWhatsAppWithFacebookAction();
    });
  };

  const handleDisconnect = () => {
    if (
      window.confirm(
        "Are you sure you want to disconnect your WhatsApp Business account?"
      )
    ) {
      startDisconnectTransition(async () => {
        await disconnectWhatsAppAction();
      });
    }
  };

  // Page layout: Sidebar is always rendered on all pages (connected or disconnected).
  // For WhatsApp-dependent pages when not connected, the centered "Please Connect WhatsApp" card is shown.
  return (
    <div
      className={`min-h-screen flex bg-slate-50 text-slate-900 selection:bg-emerald-500 selection:text-white ${
        noPadding ? "h-screen max-h-screen overflow-hidden" : ""
      }`}
    >
      {/* Sidebar Component - displayed on all pages */}
      <Sidebar
        user={user}
        credential={credential}
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        onDisconnect={handleDisconnect}
        isDisconnecting={isDisconnecting}
        hasActivePlan={effectiveHasPlan}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navbar */}
        <Navbar
          variant="dashboard"
          user={user}
          title={title}
          subtitle={subtitle}
          onMenuClick={() => setIsMobileMenuOpen(true)}
          isConnecting={isConnecting}
          isDisconnecting={isDisconnecting}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapse}
          onDisconnect={handleDisconnect}
          isConnected={isConnected}
          hasActivePlan={effectiveHasPlan}
        />

        {/* Persistent Dunning & Soft Suspension Alerts */}
        <DunningBanner />

        {/* Error Alert Banner */}
        {!dismissBanner && errorParam && (() => {
          const isCollision =
            errorParam.includes("active on personal WhatsApp") ||
            errorParam.includes("3441069") ||
            errorParam.includes("3441070") ||
            errorParam.includes("Delete Account");

          return (
            <div className="p-4 sm:px-6">
              <div
                className={`flex items-start justify-between p-4 rounded-2xl border shadow-sm animate-in fade-in slide-in-from-top-2 ${
                  isCollision
                    ? "bg-amber-50/90 border-amber-300 text-amber-950"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shrink-0 mt-0.5 ${
                      isCollision ? "bg-amber-600" : "bg-red-500"
                    }`}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        fillRule="evenodd"
                        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div className="space-y-1.5">
                    <p className="font-bold text-sm">
                      {isCollision
                        ? "Phone Number Active on WhatsApp App (Action Required)"
                        : "WhatsApp Connection Failed"}
                    </p>
                    <p className="text-xs leading-relaxed opacity-90 max-w-2xl">
                      {errorParam}
                    </p>
                    {isCollision && (
                      <div className="mt-2 text-xs bg-amber-100/70 border border-amber-300/80 rounded-xl p-3 space-y-1 text-amber-900">
                        <p className="font-semibold">How to resolve:</p>
                        <ol className="list-decimal list-inside space-y-0.5 pl-1">
                          <li>Open the WhatsApp or WhatsApp Business app on your mobile phone.</li>
                          <li>Go to <strong>Settings &rarr; Account &rarr; Delete Account</strong>.</li>
                          <li>Confirm deletion, wait 1–2 minutes, and then click <strong>Connect with WhatsApp</strong> again.</li>
                        </ol>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissBanner(true)}
                  className={`text-xs font-semibold px-2 py-1 cursor-pointer transition-colors ${
                    isCollision
                      ? "text-amber-800 hover:text-amber-950"
                      : "text-red-700 hover:text-red-900"
                  }`}
                  aria-label="Dismiss banner"
                >
                  ✕
                </button>
              </div>
            </div>
          );
        })()}

        {/* Feedback Banner */}
        {!dismissBanner && statusParam === "connected" && (
          <div className="p-4 sm:px-6">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                <p className="font-semibold text-xs 2xl:text-sm">
                  WhatsApp Business Account successfully linked!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDismissBanner(true)}
                className="text-emerald-700 hover:text-emerald-900 text-xs font-semibold px-2 py-0.5 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Page Content: Disconnected Centered Card OR Normal Page Children */}
        {!isConnected && !allowDisconnected ? (
          <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 overflow-y-auto">
            <div className="relative w-full max-w-lg my-auto animate-in fade-in zoom-in-95 duration-200">
              <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-8 sm:p-12 text-center">
                <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-[#25D366] text-white shadow-md shadow-[#25D366]/20">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="w-10 h-10"
                    >
                      <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                    </svg>
                  </div>
                </div>

                {!effectiveHasPlan ? (
                  <>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs 2xl:text-sm font-semibold mb-4 border transition-colors bg-rose-50 border-rose-200 text-rose-800">
                      <span className="h-2 w-2 rounded-full bg-rose-500" />
                      <span>Not Connected &bull; Subscription Plan Required</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl 2xl:text-4xl font-bold tracking-tight text-slate-900">
                      Please Connect WhatsApp
                    </h1>
                    <p className="mt-2 text-sm 2xl:text-base text-slate-500 max-w-sm mx-auto">
                      Can&apos;t access WhatsApp features without an active subscription plan.
                      Please choose a subscription plan to unlock WhatsApp messaging, broadcast campaigns, live chat, and Meta Cloud API integration.
                    </p>

                    <div className="mt-8 space-y-3">
                      <Link
                        href="/plans"
                        className="group w-full flex items-center justify-center gap-2 rounded-2xl bg-[#008069] hover:bg-[#00705c] text-white font-bold py-4 text-base 2xl:text-lg shadow-lg shadow-[#008069]/25 transition-all duration-200 active:scale-[0.99] cursor-pointer"
                      >
                        <span>Choose a Subscription Plan</span>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="w-5 h-5 transition-transform group-hover:translate-x-1"
                        >
                          <path
                            fillRule="evenodd"
                            d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </Link>

                      <Link
                        href="/dashboard"
                        className="block text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors py-1 text-center"
                      >
                        Return to Dashboard
                      </Link>
                    </div>
                  </>
                ) : isPreviouslyConnected ? (
                  <>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs 2xl:text-sm font-semibold mb-4 border transition-colors bg-amber-50 border-amber-200 text-amber-800">
                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                      <span>Disconnected &bull; Reconnection Available</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl 2xl:text-4xl font-bold tracking-tight text-slate-900">
                      Reconnect WhatsApp Account
                    </h1>
                    <p className="mt-2 text-sm 2xl:text-base text-slate-500 max-w-sm mx-auto">
                      Your WhatsApp Business Account (WABA: <span className="font-mono font-semibold">{credential?.wabaId}</span>)
                      was previously connected. Click below to restore live messaging, chats, and automated flows.
                    </p>

                    <div className="mt-8 space-y-3">
                      <ConnectWhatsAppButton
                        variant="primary"
                        hasActivePlan={effectiveHasPlan}
                        forceOAuth={true}
                        className="w-full py-4 text-base 2xl:text-lg"
                      >
                        <svg
                          className="w-5 h-5 fill-current shrink-0 mr-1.5"
                          viewBox="0 0 24 24"
                        >
                          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                        </svg>
                        <span>Connect via Facebook OAuth</span>
                      </ConnectWhatsAppButton>

                      <ConnectWhatsAppButton
                        variant="secondary"
                        hasActivePlan={effectiveHasPlan}
                        previouslyConnected={true}
                        className="w-full py-3 text-sm bg-white !text-slate-700 hover:!bg-slate-100 border border-slate-300"
                      >
                        <span>Quick Restore Saved Account</span>
                      </ConnectWhatsAppButton>

                      <Link
                        href="/dashboard"
                        className="block text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors py-1 text-center"
                      >
                        Return to Dashboard
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs 2xl:text-sm font-semibold mb-4 border transition-colors bg-amber-50 border-amber-200 text-amber-800">
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      <span>Not Connected</span>
                    </div>

                    <h1 className="text-2xl sm:text-3xl 2xl:text-4xl font-bold tracking-tight text-slate-900">
                      Please Connect WhatsApp
                    </h1>
                    <p className="mt-2 text-sm 2xl:text-base text-slate-500 max-w-sm mx-auto">
                      Connect your WhatsApp Business Account via Facebook to unlock
                      live chats, messaging, campaigns, and audience features.
                    </p>

                    <div className="mt-8 space-y-3">
                      <ConnectWhatsAppButton
                        variant="primary"
                        hasActivePlan={effectiveHasPlan}
                        previouslyConnected={false}
                        className="w-full py-4 text-base 2xl:text-lg"
                      />

                      <Link
                        href="/dashboard"
                        className="block text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors py-1 text-center"
                      >
                        Return to Dashboard
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </main>
        ) : (
          <main
            className={`flex-1 overflow-hidden ${
              noPadding
                ? "p-0 h-[calc(100vh-4rem)] min-h-0 flex flex-col"
                : "p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto"
            }`}
          >
            {children}
          </main>
        )}
      </div>
    </div>
  );
}
