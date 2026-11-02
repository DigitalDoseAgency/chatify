"use client";

import { Suspense } from "react";
import { AuthSplitShell } from "../_components/AuthSplitShell";

/**
 * Registration Page
 * Post-signup redirects to: targetPlan ? `/plans?select=${encodeURIComponent(targetPlan)}` : "/plans"
 */

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full flex items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        </div>
      }
    >
      <AuthSplitShell initialMode="register" />
    </Suspense>
  );
}
