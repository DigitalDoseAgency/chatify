"use client";

import { useState, useTransition, useMemo, useEffect, useCallback, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { loginUser } from "@/app/(auth)/login/actions";
import { registerUser } from "@/app/(auth)/register/actions";
import { useAuthStore, cleanupSessionData } from "@/lib/store";

interface AuthSplitShellProps {
  initialMode: "login" | "register";
}

export function AuthSplitShell({ initialMode }: AuthSplitShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Mode state: 'login' | 'register'
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [isInitialMount, setIsInitialMount] = useState(true);

  // Disable initial animation flash when landing directly on a route
  useEffect(() => {
    const timer = setTimeout(() => setIsInitialMount(false), 60);
    return () => clearTimeout(timer);
  }, []);

  // Sync mode with browser history and URL popstate
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== "undefined") {
        const path = window.location.pathname;
        if (path.includes("/register")) {
          setMode("register");
        } else if (path.includes("/login")) {
          setMode("login");
        }
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const switchMode = useCallback(
    (newMode: "login" | "register") => {
      if (newMode === mode) return;
      setMode(newMode);
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("expired");
        const currentParams = url.searchParams.toString();
        const targetPath = newMode === "register" ? "/register" : "/login";
        const targetUrl = currentParams ? `${targetPath}?${currentParams}` : targetPath;
        window.history.pushState({ mode: newMode }, "", targetUrl);
      }
    },
    [mode]
  );

  // ==========================================
  // LOGIN FORM STATE & HANDLERS
  // ==========================================
  const isExpiredParam = searchParams?.get("expired") === "true";
  const [showExpiredNotice, setShowExpiredNotice] = useState(false);
  const hasHandledExpiredRef = useRef(false);

  const [loginPending, startLoginTransition] = useTransition();
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginSuccess, setLoginSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (isExpiredParam && !hasHandledExpiredRef.current) {
      hasHandledExpiredRef.current = true;
      setShowExpiredNotice(true);
      cleanupSessionData();

      // Clean up URL parameter so refreshing, switching tabs, or re-navigating does not display it again
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("expired");
        const cleanQuery = url.searchParams.toString();
        const cleanUrl = url.pathname + (cleanQuery ? `?${cleanQuery}` : "") + url.hash;
        window.history.replaceState({}, "", cleanUrl);
      }
    }
  }, [isExpiredParam]);

  const handleLoginSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setShowExpiredNotice(false);
    setLoginError(null);
    setLoginSuccess(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    const planParam = searchParams?.get("plan");
    if (planParam) {
      formData.set("plan", planParam);
    }

    startLoginTransition(async () => {
      const result = await loginUser(formData);
      if (!result.success) {
        setLoginError(result.error || "Login failed. Please check your credentials.");
      } else {
        if (result.user) {
          useAuthStore.getState().setUser(result.user);
        }
        setLoginSuccess("Login successful! Redirecting...");
        const destination =
          result.redirectTo ||
          (result.user?.role === "admin"
            ? "/admin"
            : result.user?.role === "agent"
            ? "/agent"
            : "/dashboard");
        router.replace(destination);
      }
    });
  };

  // ==========================================
  // REGISTER FORM STATE & HANDLERS
  // ==========================================
  const targetPlan = searchParams?.get("plan") || searchParams?.get("select");
  const [registerPending, startRegisterTransition] = useTransition();
  const [role, setRole] = useState<"business" | "user">("business");
  const [regUsername, setRegUsername] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState<string | null>(null);

  const passwordStrength = useMemo(() => {
    if (!regPassword) return { score: 0, label: "", color: "", text: "" };
    let score = 0;
    if (regPassword.length >= 6) score += 1;
    if (regPassword.length >= 10) score += 1;
    if (/[A-Z]/.test(regPassword)) score += 1;
    if (/[0-9]/.test(regPassword)) score += 1;
    if (/[^A-Za-z0-9]/.test(regPassword)) score += 1;

    if (score <= 2) return { score: 1, label: "Weak", color: "bg-red-500", text: "text-red-500" };
    if (score <= 3) return { score: 2, label: "Fair", color: "bg-amber-500", text: "text-amber-500" };
    if (score <= 4) return { score: 3, label: "Good", color: "bg-emerald-500", text: "text-emerald-600" };
    return { score: 4, label: "Strong", color: "bg-teal-500", text: "text-teal-600" };
  }, [regPassword]);

  const isPasswordMatch = regConfirmPassword.length > 0 && regPassword === regConfirmPassword;
  const isPasswordMismatch = regConfirmPassword.length > 0 && regPassword !== regConfirmPassword;

  const handleRegisterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setRegisterError(null);
    setRegisterSuccess(null);

    if (!regPhone.trim()) {
      setRegisterError("Please enter your phone number.");
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegisterError("Passwords do not match. Please check and try again.");
      return;
    }

    if (regPassword.length < 8) {
      setRegisterError("Password must be at least 8 characters long.");
      return;
    }

    const form = e.currentTarget;
    const formData = new FormData(form);
    formData.set("role", role);

    startRegisterTransition(async () => {
      const result = await registerUser(formData);
      if (!result.success) {
        setRegisterError(result.error || "Registration failed. Please try again.");
      } else {
        if (result.user) {
          useAuthStore.getState().setUser(result.user);
        }
        setRegisterSuccess("Account created successfully! Taking you to plans...");
        const redirectUrl = targetPlan
          ? `/plans?select=${encodeURIComponent(targetPlan)}`
          : "/plans";
        router.replace(redirectUrl);
      }
    });
  };

  return (
    <div className="min-h-screen w-full bg-white text-slate-900 relative overflow-hidden flex flex-col justify-center">
      {/* Embedded CSS for Floating 3D Orbs (Strictly Solid Theme Colors with Blur, No Gradients) */}
      <style>{`
        @keyframes gentleFloatOrb {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-14px) scale(1.02); }
        }
        @keyframes gentleFloatOrbReverse {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(12px) scale(0.98); }
        }
        .anim-orb-1 {
          animation: gentleFloatOrb 7s ease-in-out infinite;
        }
        .anim-orb-2 {
          animation: gentleFloatOrbReverse 8s ease-in-out infinite;
        }
      `}</style>

      {/* ========================================================================= */}
      {/* MOBILE & TABLET VIEW (< lg) */}
      {/* ========================================================================= */}
      <div className="lg:hidden w-full min-h-screen flex flex-col bg-white">
        {/* Mobile Header Banner */}
        <div className="bg-[#f0faf5] border-b border-emerald-100 p-6 flex flex-col items-center text-center relative overflow-hidden">
          {/* Subtle Ambient Orbs for Mobile */}
          <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-emerald-200/40 blur-xl" />
          <div className="pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full bg-[#128c7e]/20 blur-xl" />

          <Link href="/" className="relative z-10 flex items-center gap-2.5 mb-3 group">
            <img
              src="/logo.png"
              alt="Chatify Logo"
              className="h-9 w-9 object-contain group-hover:scale-105 transition-transform shrink-0"
            />
            <span className="text-xl font-bold text-slate-900 tracking-tight">Chatify</span>
          </Link>

          <h2 className="relative z-10 text-lg font-extrabold text-slate-900">
            {mode === "login" ? "Sign In to Workspace" : "Create Business Account"}
          </h2>
          <p className="relative z-10 text-xs text-slate-600 mt-1 max-w-xs">
            {mode === "login"
              ? "Access customer chats, campaigns, and team workflows."
              : "Connect your official WhatsApp Business number in minutes."}
          </p>

          {/* Segmented Pill Toggle for Mobile */}
          <div className="relative z-10 mt-4 inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-300/80 shadow-xs">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`px-5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-[#075e54] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("register")}
              className={`px-5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === "register"
                  ? "bg-[#075e54] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        {/* Mobile Form Body */}
        <div className="p-6 sm:p-8 flex-1 flex flex-col justify-center">
          {mode === "login" ? (
            <div className="max-w-md w-full mx-auto space-y-5 animate-in fade-in duration-300">
              {showExpiredNotice && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="text-amber-600 font-bold">⚠</span>
                    <span>Your session has expired. Please sign in again.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExpiredNotice(false)}
                    className="text-amber-700 hover:text-amber-900 font-bold text-sm leading-none ml-1 cursor-pointer"
                    aria-label="Dismiss notice"
                  >
                    ×
                  </button>
                </div>
              )}
              {loginError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-800 flex items-start gap-2.5">
                  <span className="text-red-600 font-bold">✕</span>
                  <span>{loginError}</span>
                </div>
              )}
              {loginSuccess && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-800 flex items-center gap-2.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>{loginSuccess}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="mobile-login-username"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5"
                  >
                    Username or Email
                  </label>
                  <input
                    id="mobile-login-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Enter your username or email"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="mobile-login-password"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showLoginPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <input
                    id="mobile-login-password"
                    name="password"
                    type={showLoginPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your security password"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginPending}
                  className="w-full rounded-xl bg-[#075e54] hover:bg-[#064e46] active:scale-[0.99] text-white py-3 text-sm font-bold tracking-wide transition-all shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loginPending ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <span>&rarr;</span>
                    </>
                  )}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="font-bold text-[#075e54] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-md w-full mx-auto space-y-4 animate-in fade-in duration-300">
              {registerError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2.5">
                  <span className="text-red-600 font-bold">✕</span>
                  <span>{registerError}</span>
                </div>
              )}
              {registerSuccess && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span>{registerSuccess}</span>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {/* Role Switch */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Account Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRole("business")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        role === "business"
                          ? "border-[#075e54] bg-emerald-50/70 ring-2 ring-[#075e54]/20"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-900">Business</div>
                      <div className="text-[10px] text-slate-500">Official WABA & Campaigns</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("user")}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        role === "user"
                          ? "border-[#075e54] bg-emerald-50/70 ring-2 ring-[#075e54]/20"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-900">User / Agent</div>
                      <div className="text-[10px] text-slate-500">Portal Member Access</div>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="mobile-reg-username"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Username
                  </label>
                  <input
                    id="mobile-reg-username"
                    name="username"
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="e.g. acme_sales"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mobile-reg-email"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="mobile-reg-email"
                    name="email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="mobile-reg-phone"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Phone Number
                  </label>
                  <input
                    id="mobile-reg-phone"
                    name="phoneNumber"
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="mobile-reg-pwd"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                    >
                      Password
                    </label>
                    <input
                      id="mobile-reg-pwd"
                      name="password"
                      type={showRegPassword ? "text" : "password"}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 8 chars"
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="mobile-reg-conf-pwd"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                    >
                      Confirm
                    </label>
                    <input
                      id="mobile-reg-conf-pwd"
                      name="confirmPassword"
                      type={showRegConfirmPassword ? "text" : "password"}
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Repeat"
                      className={`w-full rounded-xl bg-slate-50 border px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:outline-none ${
                        isPasswordMismatch
                          ? "border-red-400"
                          : isPasswordMatch
                          ? "border-emerald-500"
                          : "border-slate-300 focus:border-[#075e54]"
                      }`}
                    />
                  </div>
                </div>

                {regPassword && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Strength:</span>
                      <span className={`font-semibold ${passwordStrength.text}`}>
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 h-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-full rounded-full transition-all duration-300 ${
                            step <= passwordStrength.score ? passwordStrength.color : "bg-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={registerPending}
                  className="w-full rounded-xl bg-[#075e54] hover:bg-[#064e46] active:scale-[0.99] text-white py-3 text-sm font-bold tracking-wide transition-all shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
                >
                  {registerPending ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <span>&rarr;</span>
                    </>
                  )}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="font-bold text-[#075e54] hover:underline cursor-pointer"
                >
                  Sign in here
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* DESKTOP VIEW (>= lg): FULL-PAGE SLIDING SWAP LAYOUT */}
      {/* ========================================================================= */}
      <div className="hidden lg:block w-full min-h-screen relative overflow-hidden bg-white">
        {/* Underlying Split Grid (50% Left / 50% Right) */}
        <div className="w-full min-h-screen grid grid-cols-2">
          {/* ========================================== */}
          {/* LEFT SLOT: Sign Up Console (Revealed when Showcase is on Right) */}
          {/* ========================================== */}
          <div
            className={`w-full min-h-screen flex flex-col justify-center px-10 xl:px-16 py-10 transition-all duration-500 overflow-y-auto ${
              mode === "register"
                ? "opacity-100 pointer-events-auto z-10"
                : "opacity-0 pointer-events-none z-0"
            }`}
          >
            <div className="max-w-md w-full mx-auto space-y-5 my-auto">
              <div className="text-center">
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
                  Create Your Account
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Launch multi-agent chat, templates, and high-volume broadcasts.
                </p>
              </div>

              {registerError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2.5">
                  <span className="text-red-600 font-bold text-sm">✕</span>
                  <span>{registerError}</span>
                </div>
              )}

              {registerSuccess && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2.5">
                  <span className="text-emerald-600 font-bold text-sm">✓</span>
                  <span>{registerSuccess}</span>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {/* Account Type Selection */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Account Type
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setRole("business")}
                      className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        role === "business"
                          ? "border-[#075e54] bg-emerald-50/70 ring-2 ring-[#075e54]/20"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100/80"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-0.5">
                        <span className="font-bold text-xs text-slate-900">Business</span>
                        {role === "business" && (
                          <span className="h-2 w-2 rounded-full bg-emerald-600" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 leading-tight">
                        Manage WABA &amp; send campaigns
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole("user")}
                      className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        role === "user"
                          ? "border-[#075e54] bg-emerald-50/70 ring-2 ring-[#075e54]/20"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100/80"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-0.5">
                        <span className="font-bold text-xs text-slate-900">User</span>
                        {role === "user" && (
                          <span className="h-2 w-2 rounded-full bg-emerald-600" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 leading-tight">
                        Standard portal team access
                      </span>
                    </button>
                  </div>
                </div>

                {/* Username */}
                <div>
                  <label
                    htmlFor="reg-username"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Username
                  </label>
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    autoComplete="username"
                    placeholder="e.g. acme_store"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="name@company.com"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                {/* Phone Number */}
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Phone Number
                  </label>
                  <input
                    id="reg-phone"
                    name="phoneNumber"
                    type="tel"
                    required
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                {/* Passwords in 2 Columns */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="reg-password"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showRegPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      id="reg-password"
                      name="password"
                      type={showRegPassword ? "text" : "password"}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Min 8 chars"
                      className="w-full rounded-xl bg-slate-50 border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="reg-confirm-password"
                        className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700"
                      >
                        Confirm
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)}
                        className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showRegConfirmPassword ? "Hide" : "Show"}
                      </button>
                    </div>
                    <input
                      id="reg-confirm-password"
                      name="confirmPassword"
                      type={showRegConfirmPassword ? "text" : "password"}
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Repeat"
                      className={`w-full rounded-xl bg-slate-50 border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                        isPasswordMismatch
                          ? "border-red-300 focus:border-red-500 focus:ring-red-500/20"
                          : isPasswordMatch
                          ? "border-emerald-400 focus:border-emerald-600 focus:ring-emerald-500/20"
                          : "border-slate-300 focus:border-[#075e54] focus:ring-[#075e54]/20"
                      }`}
                    />
                  </div>
                </div>

                {regPassword && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Strength:</span>
                      <span className={`font-semibold ${passwordStrength.text}`}>
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1 h-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-full rounded-full transition-all duration-300 ${
                            step <= passwordStrength.score ? passwordStrength.color : "bg-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={registerPending}
                  className="w-full rounded-xl bg-[#075e54] hover:bg-[#064e46] active:scale-[0.99] text-white py-3.5 text-sm font-bold tracking-wide transition-all shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
                >
                  {registerPending ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <span>&rarr;</span>
                    </>
                  )}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className="font-bold text-[#075e54] hover:text-[#064e46] underline underline-offset-4 cursor-pointer"
                >
                  Sign in here
                </button>
              </div>
            </div>
          </div>

          {/* ========================================== */}
          {/* RIGHT SLOT: Sign In Console (Revealed when Showcase is on Left) */}
          {/* ========================================== */}
          <div
            className={`w-full min-h-screen flex flex-col justify-center px-10 xl:px-16 py-10 transition-all duration-500 overflow-y-auto ${
              mode === "login"
                ? "opacity-100 pointer-events-auto z-10"
                : "opacity-0 pointer-events-none z-0"
            }`}
          >
            <div className="max-w-md w-full mx-auto space-y-6 my-auto">
              <div className="text-center">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                  Sign In to Chatify
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Manage live chats, automated workflows, and broadcast campaigns.
                </p>
              </div>

              {showExpiredNotice && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="text-amber-600 font-bold text-sm">⚠</span>
                    <span>Your session has expired. Please sign in again.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowExpiredNotice(false)}
                    className="text-amber-700 hover:text-amber-900 font-bold text-sm leading-none ml-1 cursor-pointer"
                    aria-label="Dismiss notice"
                  >
                    ×
                  </button>
                </div>
              )}

              {loginError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-800 flex items-start gap-2.5">
                  <span className="text-red-600 font-bold text-sm">✕</span>
                  <span>{loginError}</span>
                </div>
              )}

              {loginSuccess && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-800 flex items-center gap-2.5">
                  <span className="text-emerald-600 font-bold text-sm">✓</span>
                  <span>{loginSuccess}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="desktop-login-username"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5"
                  >
                    Username or Email
                  </label>
                  <input
                    id="desktop-login-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="Enter your username or email"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="desktop-login-password"
                      className="block text-xs font-bold uppercase tracking-wider text-slate-700"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showLoginPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <input
                    id="desktop-login-password"
                    name="password"
                    type={showLoginPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your security password"
                    className="w-full rounded-xl bg-slate-50 border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#075e54] focus:ring-2 focus:ring-[#075e54]/20 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loginPending}
                  className="w-full rounded-xl bg-[#075e54] hover:bg-[#064e46] active:scale-[0.99] text-white py-3.5 text-sm font-bold tracking-wide transition-all shadow-md cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loginPending ? (
                    <>
                      <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <span>&rarr;</span>
                    </>
                  )}
                </button>
              </form>

              <div className="pt-6 border-t border-slate-200 text-center text-xs text-slate-600">
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => switchMode("register")}
                  className="font-bold text-[#075e54] hover:text-[#064e46] underline underline-offset-4 cursor-pointer"
                >
                  Create an account
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SLIDING BRAND SHOWCASE PANEL (Smoothly Glides Left & Right) */}
        {/* ========================================================================= */}
        <div
          className={`absolute top-0 bottom-0 left-0 w-1/2 h-full z-20 bg-[#f0faf5] p-10 xl:p-16 flex flex-col justify-between overflow-hidden shadow-2xl ${
            mode === "login"
              ? "border-r border-emerald-100/90"
              : "border-l border-emerald-100/90"
          } ${
            isInitialMount
              ? ""
              : "transition-transform duration-700 ease-in-out [transition-timing-function:cubic-bezier(0.4,0,0.2,1)]"
          }`}
          style={{
            transform: mode === "login" ? "translateX(0%)" : "translateX(100%)",
          }}
        >
          {/* Layered Translucent Floating Orbs in Brand Theme Colors (No Gradients) */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {/* Top-Right Orb */}
            <div className="anim-orb-1 absolute -top-16 -right-16 h-88 w-88 rounded-full bg-emerald-200/50 border border-white/60 backdrop-blur-2xl shadow-xl" />

            {/* Center Emerald Orb */}
            <div className="anim-orb-2 absolute top-36 right-12 h-52 w-52 rounded-full bg-[#128c7e]/25 border border-white/70 backdrop-blur-xl shadow-2xl" />

            {/* Accent Glowing Orb */}
            <div className="anim-orb-1 absolute top-56 right-24 h-32 w-32 rounded-full bg-[#25d366]/35 border border-white/60 backdrop-blur-md shadow-lg" />

            {/* Bottom-Right Soft Orb */}
            <div className="anim-orb-2 absolute -bottom-14 -right-10 h-72 w-72 rounded-full bg-emerald-300/30 border border-white/50 backdrop-blur-2xl" />

            {/* Left Subtle Sphere */}
            <div className="anim-orb-1 absolute top-1/2 -left-8 h-28 w-28 rounded-full bg-[#25d366]/20 border border-white/60 backdrop-blur-lg" />
          </div>

          {/* Top: Brand Mark & Identity */}
          <Link href="/" className="relative z-10 flex items-center gap-2.5 group">
            <img
              src="/logo.png"
              alt="Chatify Logo"
              className="h-9 w-9 object-contain group-hover:scale-105 transition-transform shrink-0"
            />
            <span className="text-xl font-bold text-slate-900 tracking-tight">Chatify</span>
          </Link>

          {/* Center Area: Contextual Headline, Pointwise Features & Social Proof */}
          <div className="relative z-10 my-auto py-8 max-w-lg w-full">
            {mode === "login" ? (
              <div className="space-y-5 animate-in fade-in duration-500">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                  Take control of your conversations, one chat at a time
                </h2>

                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-slate-950 font-bold text-xs mt-0.5 shadow-xs">
                      ✓
                    </span>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                        Shared Team Inbox
                      </span>
                      <span className="text-xs text-slate-600 leading-normal block mt-0.5">
                        Multiple agents can view, assign, and reply to customer chats from one official WhatsApp number.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-slate-950 font-bold text-xs mt-0.5 shadow-xs">
                      ✓
                    </span>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                        Broadcast Campaigns
                      </span>
                      <span className="text-xs text-slate-600 leading-normal block mt-0.5">
                        Send high-throughput promotions, catalog updates, and alerts to opted-in customer lists.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-slate-950 font-bold text-xs mt-0.5 shadow-xs">
                      ✓
                    </span>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                        Automated Workflows &amp; Bots
                      </span>
                      <span className="text-xs text-slate-600 leading-normal block mt-0.5">
                        Provide instant 24/7 automated replies, FAQ guidance, and direct catalog orders without delays.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Social Proof Card */}
                <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-white/90 p-3.5 shadow-xs flex items-center gap-3 max-w-sm">
                  <div className="flex -space-x-2 overflow-hidden shrink-0">
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-[#075e54] text-white flex items-center justify-center font-bold text-[10px]">
                      JD
                    </div>
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-[#128c7e] text-white flex items-center justify-center font-bold text-[10px]">
                      AK
                    </div>
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-[#25d366] text-slate-950 flex items-center justify-center font-bold text-[10px]">
                      PS
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-slate-900 leading-tight">
                      5 Million+ messages
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Join thousands of teams scaling WhatsApp every day.
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-5 animate-in fade-in duration-500">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                  Launch &amp; scale your business on WhatsApp Cloud API
                </h2>

                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-slate-950 font-bold text-xs mt-0.5 shadow-xs">
                      ✓
                    </span>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                        Official Meta Cloud API
                      </span>
                      <span className="text-xs text-slate-600 leading-normal block mt-0.5">
                        Direct connection to Meta servers with high deliverability, verified sender branding, and zero bans.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-slate-950 font-bold text-xs mt-0.5 shadow-xs">
                      ✓
                    </span>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                        Multi-User Collaboration
                      </span>
                      <span className="text-xs text-slate-600 leading-normal block mt-0.5">
                        Onboard your support and sales team members with role-based access, assignments, and quick notes.
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-slate-950 font-bold text-xs mt-0.5 shadow-xs">
                      ✓
                    </span>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block leading-tight">
                        High-Converting Broadcasts
                      </span>
                      <span className="text-xs text-slate-600 leading-normal block mt-0.5">
                        Schedule rich media templates with interactive buttons, dynamic variables, and real-time open tracking.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Social Proof Card */}
                <div className="rounded-2xl bg-white/80 backdrop-blur-md border border-white/90 p-3.5 shadow-xs flex items-center gap-3 max-w-sm">
                  <div className="flex -space-x-2 overflow-hidden shrink-0">
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-[#075e54] text-white flex items-center justify-center font-bold text-[10px]">
                      MK
                    </div>
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-[#128c7e] text-white flex items-center justify-center font-bold text-[10px]">
                      SR
                    </div>
                    <div className="inline-block h-8 w-8 rounded-full ring-2 ring-white bg-[#25d366] text-slate-950 flex items-center justify-center font-bold text-[10px]">
                      TL
                    </div>
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-slate-900 leading-tight">
                      Free Trial Access
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Explore features without friction. Upgrade or cancel anytime.
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
