import React from "react";
import { requireAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "./_components/ChangePasswordForm";

export const metadata = {
  title: "Set Your Permanent Password | WhatsApp Portal Admin",
  description: "Set your permanent password upon your initial sign in.",
};

export default async function AdminChangePasswordPage() {
  const currentAdmin = await requireAdmin({ allowPendingPasswordChange: true });

  // If the admin doesn't need to change password, redirect straight to admin overview
  if (!currentAdmin.mustChangePassword) {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-xl flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h1 className="text-lg font-bold text-slate-800">
            Set Your Permanent Password
          </h1>
          <p className="text-xs text-slate-500">
            Welcome to WhatsApp Portal, <span className="font-semibold text-slate-700">{currentAdmin.username}</span>. You signed in using temporary credentials. Please set your own private password to continue.
          </p>
        </div>

        <ChangePasswordForm />
      </div>
    </div>
  );
}
