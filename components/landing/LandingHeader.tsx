"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type SessionUser } from "@/lib/auth";
import { logoutUser } from "@/lib/auth-actions";
import { cleanupSessionData } from "@/lib/store";

export interface LandingHeaderProps {
  user?: SessionUser | null;
  dashboardHref?: string;
}

export interface SolutionSubOption {
  name: string;
  href: string;
  description: string;
  icon: React.ReactNode;
  iconBg: string;
}

export const SOLUTIONS_BY_TEAM: SolutionSubOption[] = [
  {
    name: "Marketing",
    href: "/solutions?tab=marketing",
    description:
      "Promotional campaigns, broadcast catalogs & customer retargeting",
    iconBg: "bg-purple-50 text-purple-600 border-purple-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m3 11 18-5v12L3 14v-3z" />
        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
      </svg>
    ),
  },
  {
    name: "Sales & CRM",
    href: "/solutions?tab=sales",
    description:
      "Instant Click-to-WhatsApp ads, lead routing & qualification pipelines",
    iconBg: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
  },
  {
    name: "Customer Support",
    href: "/solutions?tab=support",
    description:
      "24/7 automated FAQ bots, multi-agent shared inbox & ticket routing",
    iconBg: "bg-blue-50 text-blue-700 border-blue-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
      </svg>
    ),
  },
];

export const SOLUTIONS_BY_INDUSTRY: SolutionSubOption[] = [
  {
    name: "E-commerce",
    href: "/solutions?tab=e-commerce",
    description:
      "Abandoned cart recovery, order dispatch alerts & automated COD verification",
    iconBg: "bg-teal-50 text-teal-700 border-teal-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },
  {
    name: "Healthcare",
    href: "/solutions?tab=healthcare",
    description:
      "Automated doctor appointments, consultation bookings & lab report delivery",
    iconBg: "bg-emerald-50 text-[#075e54] border-emerald-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 5v14" />
        <path d="M5 12h14" />
      </svg>
    ),
  },
  {
    name: "E-learning",
    href: "/solutions?tab=e-learning",
    description:
      "Course enrollment alerts, webinar links & automated student reminders",
    iconBg: "bg-amber-50 text-amber-700 border-amber-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
  },
  {
    name: "Marketing Agency",
    href: "/solutions?tab=marketing-agency",
    description:
      "Multi-client workspace management, client analytics & agency broadcasts",
    iconBg: "bg-rose-50 text-rose-700 border-rose-200/80",
    icon: (
      <svg
        className="w-4 h-4 fill-none stroke-current"
        viewBox="0 0 24 24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect width="20" height="14" x="2" y="7" rx="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    ),
  },
];

export default function LandingHeader({
  user,
  dashboardHref = "/dashboard",
}: LandingHeaderProps) {
  const pathname = usePathname() || "";
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSolutionsOpen, setIsSolutionsOpen] = useState(false);
  const [isMobileSolutionsOpen, setIsMobileSolutionsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const solutionsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const navItems = [
    {
      name: "Home",
      href: "/",
      isActive: pathname === "/",
    },
    {
      name: "Features",
      href: "/features",
      isActive: pathname === "/features" || pathname.startsWith("/features/"),
    },
    {
      name: "Solutions",
      href: "/solutions",
      isActive: pathname === "/solutions" || pathname.startsWith("/solutions/"),
    },
    {
      name: "Pricing",
      href: "/pricing",
      isActive: pathname === "/pricing" || pathname.startsWith("/pricing/"),
    },
    {
      name: "Onboarding",
      href: "/onboarding",
      isActive:
        pathname === "/onboarding" || pathname.startsWith("/onboarding/"),
    },
  ];

  const handleSolutionsEnter = () => {
    if (solutionsTimeoutRef.current) clearTimeout(solutionsTimeoutRef.current);
    setIsSolutionsOpen(true);
  };

  const handleSolutionsLeave = () => {
    solutionsTimeoutRef.current = setTimeout(() => {
      setIsSolutionsOpen(false);
    }, 150);
  };

  useEffect(() => {
    return () => {
      if (solutionsTimeoutRef.current)
        clearTimeout(solutionsTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsSolutionsOpen(false);
    setIsMobileSolutionsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsSolutionsOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      cleanupSessionData();
      await logoutUser();
    } catch {
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="fixed top-3 sm:top-5 inset-x-0 z-50 flex justify-center px-3 sm:px-6 lg:px-8 pointer-events-none">
      <div
        className={`w-full max-w-7xl bg-white border pointer-events-auto transition-all duration-200 ${
          isMobileMenuOpen ? "rounded-3xl" : "rounded-full"
        } ${
          isScrolled
            ? "border-slate-200 shadow-md shadow-slate-900/5 py-2 sm:py-2.5"
            : "border-slate-200/80 shadow-sm shadow-slate-900/5 py-2.5 sm:py-3"
        } px-4 sm:px-6 lg:px-8`}
      >
        <div className="flex items-center justify-between gap-4">
          {/* Left: Logo */}
          <div className="flex-1 flex items-center justify-start">
            <Link href="/" className="flex items-center gap-2.5 group shrink-0">
              <img
                src="/logo.png"
                alt="Chatify Logo"
                className="h-9 w-9 object-contain group-hover:scale-105 transition-transform shrink-0"
              />
              <span className="font-extrabold text-2xl text-slate-900 tracking-tight leading-none group-hover:text-[#075e54] transition-colors">
                Chatify
              </span>
            </Link>
          </div>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center justify-center gap-1 xl:gap-2 shrink-0">
            {navItems.map((item) =>
              item.name === "Solutions" ? (
                <div
                  key={item.name}
                  className="relative"
                  onMouseEnter={handleSolutionsEnter}
                  onMouseLeave={handleSolutionsLeave}
                >
                  <button
                    type="button"
                    onClick={() => setIsSolutionsOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm transition-all duration-150 cursor-pointer ${
                      item.isActive || isSolutionsOpen
                        ? "font-semibold text-[#075e54] bg-emerald-50"
                        : "font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
                    }`}
                    aria-expanded={isSolutionsOpen}
                    aria-haspopup="true"
                  >
                    <span>{item.name}</span>
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isSolutionsOpen
                          ? "rotate-180 text-[#075e54]"
                          : "text-slate-400"
                      }`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </button>

                  {/* Solutions Mega Dropdown Popover */}
                  {isSolutionsOpen && (
                    <div className="absolute top-full left-1/2 -translate-x-1/2 pt-2.5 z-50">
                      <div className="w-[680px] rounded-2xl bg-white border border-slate-200/90 shadow-2xl p-5 text-left">
                        <div className="grid grid-cols-2 gap-6">
                          {/* Left Column: By Team */}
                          <div className="space-y-3">
                            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                By Team
                              </span>
                              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                                3 Roles
                              </span>
                            </div>
                            <div className="space-y-1">
                              {SOLUTIONS_BY_TEAM.map((sub) => (
                                <Link
                                  key={sub.name}
                                  href={sub.href}
                                  onClick={() => setIsSolutionsOpen(false)}
                                  className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors group cursor-pointer"
                                >
                                  <div
                                    className={`w-9 h-9 rounded-xl ${sub.iconBg} border flex items-center justify-center shrink-0 text-base shadow-2xs group-hover:scale-105 transition-transform`}
                                  >
                                    {sub.icon}
                                  </div>
                                  <div>
                                    <div className="text-xs font-bold text-slate-900 group-hover:text-[#075e54] transition-colors leading-tight">
                                      {sub.name}
                                    </div>
                                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                                      {sub.description}
                                    </p>
                                  </div>
                                </Link>
                              ))}
                            </div>

                            {/* Left Column Bottom Balance Card */}
                            <div className="pt-1.5">
                              <Link
                                href="/solutions#department-section"
                                onClick={() => setIsSolutionsOpen(false)}
                                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50/70 border border-slate-200/60 transition-colors group"
                              >
                                <span className="text-[11px] font-semibold text-slate-600 group-hover:text-[#075e54]">
                                  Need custom department logic?
                                </span>
                                <span className="text-[11px] font-bold text-[#075e54]">
                                  View Suite ➔
                                </span>
                              </Link>
                            </div>
                          </div>

                          {/* Right Column: By Industry */}
                          <div className="space-y-3 border-l border-slate-100 pl-6">
                            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                By Industry
                              </span>
                              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                                4 Verticals
                              </span>
                            </div>
                            <div className="space-y-1">
                              {SOLUTIONS_BY_INDUSTRY.map((sub) => (
                                <Link
                                  key={sub.name}
                                  href={sub.href}
                                  onClick={() => setIsSolutionsOpen(false)}
                                  className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors group cursor-pointer"
                                >
                                  <div
                                    className={`w-9 h-9 rounded-xl ${sub.iconBg} border flex items-center justify-center shrink-0 text-base shadow-2xs group-hover:scale-105 transition-transform`}
                                  >
                                    {sub.icon}
                                  </div>
                                  <div>
                                    <div className="text-xs font-bold text-slate-900 group-hover:text-[#075e54] transition-colors leading-tight">
                                      {sub.name}
                                    </div>
                                    <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                                      {sub.description}
                                    </p>
                                  </div>
                                </Link>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Dropdown Bottom Banner */}
                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#25d366]" />
                            <span>Official Meta Cloud API • Zero Per-Message Markup</span>
                          </div>
                          <Link
                            href="/solutions"
                            onClick={() => setIsSolutionsOpen(false)}
                            className="font-bold text-[#075e54] hover:text-[#064e46] hover:underline inline-flex items-center gap-1"
                          >
                            <span>Explore All Solutions</span>
                            <span>➔</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`px-3.5 py-1.5 rounded-full text-sm transition-all duration-150 ${
                    item.isActive
                      ? "font-semibold text-[#075e54] bg-emerald-50"
                      : "font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/70"
                  }`}
                >
                  <span>{item.name}</span>
                </Link>
              ),
            )}
          </nav>

          {/* Right: Desktop Actions */}
          <div className="flex-1 hidden lg:flex items-center justify-end gap-3">
            {user ? (
              /* Logged In State */
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100/80 border border-slate-200">
                  <div className="h-6 w-6 rounded-full bg-[#075e54] text-white flex items-center justify-center font-bold text-xs uppercase shadow-xs">
                    {user.username.slice(0, 2)}
                  </div>
                  <span className="text-xs font-semibold text-slate-800 max-w-[110px] truncate">
                    {user.username}
                  </span>
                </div>

                <Link
                  href={dashboardHref}
                  className="inline-flex items-center gap-2 px-4.5 py-2 rounded-full text-sm font-semibold bg-[#075e54] text-white hover:bg-[#064e46] shadow-xs transition-all duration-150 active:scale-[0.98]"
                >
                  <span>Dashboard</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-emerald-300"
                  >
                    <path
                      fillRule="evenodd"
                      d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  title="Sign out of portal"
                  className="p-2 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-4 h-4"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" x2="9" y1="12" y2="12" />
                  </svg>
                </button>
              </div>
            ) : (
              /* Logged Out State: Login text link + Get Started Free pill button */
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-full text-sm font-semibold text-slate-700 hover:text-[#075e54] hover:bg-slate-100/70 transition-colors"
                >
                  Login
                </Link>

                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-sm font-semibold bg-[#075e54] text-white hover:bg-[#064e46] shadow-xs transition-all duration-150 active:scale-[0.98]"
                >
                  <span>Get Started Free</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-emerald-200"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Right: Menu Button & Quick CTA */}
          <div className="flex lg:hidden items-center justify-end gap-2 shrink-0">
            {!user && (
              <Link
                href="/register"
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#075e54] text-white shadow-xs hover:bg-[#064e46]"
              >
                Get Started
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-2 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Toggle Navigation Menu"
            >
              {isMobileMenuOpen ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-6 h-6"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-6 h-6"
                >
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {isMobileMenuOpen && (
          <div className="lg:hidden mt-3 pt-3 border-t border-slate-100 pb-2 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex flex-col space-y-1">
              {navItems.map((item) =>
                item.name === "Solutions" ? (
                  <div key={item.name} className="flex flex-col">
                    <div className="flex items-center justify-between">
                      <Link
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex-1 px-3.5 py-2 rounded-xl text-sm transition-colors ${
                          item.isActive
                            ? "font-semibold text-[#075e54] bg-emerald-50"
                            : "font-medium text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setIsMobileSolutionsOpen((prev) => !prev)
                        }
                        className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
                        aria-label="Toggle Solutions Sub-options"
                      >
                        <svg
                          className={`w-4 h-4 transition-transform ${
                            isMobileSolutionsOpen
                              ? "rotate-180 text-[#075e54]"
                              : ""
                          }`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2.5"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </button>
                    </div>

                    {isMobileSolutionsOpen && (
                      <div className="pl-3 pr-2 py-2 space-y-3 bg-slate-50 rounded-xl my-1 border border-slate-100 text-left">
                        {/* By Team */}
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1">
                            By Team
                          </div>
                          <div className="space-y-0.5">
                            {SOLUTIONS_BY_TEAM.map((sub) => (
                              <Link
                                key={sub.name}
                                href={sub.href}
                                onClick={() => {
                                  setIsMobileMenuOpen(false);
                                  setIsMobileSolutionsOpen(false);
                                }}
                                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#075e54] hover:bg-white transition-colors"
                              >
                                <div
                                  className={`w-7 h-7 rounded-lg ${sub.iconBg} border flex items-center justify-center shrink-0 shadow-2xs`}
                                >
                                  {sub.icon}
                                </div>
                                <div className="text-left">
                                  <div>{sub.name}</div>
                                  <div className="text-[10px] text-slate-400 font-normal line-clamp-1">
                                    {sub.description}
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>

                        {/* By Industry */}
                        <div className="pt-2 border-t border-slate-200/60">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1">
                            By Industry
                          </div>
                          <div className="space-y-0.5">
                            {SOLUTIONS_BY_INDUSTRY.map((sub) => (
                              <Link
                                key={sub.name}
                                href={sub.href}
                                onClick={() => {
                                  setIsMobileMenuOpen(false);
                                  setIsMobileSolutionsOpen(false);
                                }}
                                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#075e54] hover:bg-white transition-colors"
                              >
                                <div
                                  className={`w-7 h-7 rounded-lg ${sub.iconBg} border flex items-center justify-center shrink-0 shadow-2xs`}
                                >
                                  {sub.icon}
                                </div>
                                <div className="text-left">
                                  <div>{sub.name}</div>
                                  <div className="text-[10px] text-slate-400 font-normal line-clamp-1">
                                    {sub.description}
                                  </div>
                                </div>
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`px-3.5 py-2 rounded-xl text-sm transition-colors ${
                      item.isActive
                        ? "font-semibold text-[#075e54] bg-emerald-50"
                        : "font-medium text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.name}
                  </Link>
                ),
              )}

              <div className="pt-3 mt-1 border-t border-slate-100 flex flex-col gap-2">
                {user ? (
                  <>
                    <div className="px-3.5 py-2 rounded-xl bg-slate-50 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {user.username}
                      </span>
                      <button
                        type="button"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="text-xs text-red-600 font-semibold hover:underline cursor-pointer"
                      >
                        Sign Out
                      </button>
                    </div>

                    <Link
                      href={dashboardHref}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-sm font-bold bg-[#075e54] text-white text-center shadow-xs hover:bg-[#064e46]"
                    >
                      <span>Go to Dashboard</span>
                    </Link>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/login"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="w-full py-2.5 rounded-full text-sm font-semibold text-slate-700 hover:bg-slate-50 text-center border border-slate-200"
                    >
                      Login
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="w-full py-2.5 rounded-full text-sm font-semibold bg-[#075e54] text-white hover:bg-[#064e46] text-center shadow-xs"
                    >
                      Get Started Free
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
