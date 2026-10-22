import React from "react";
import Link from "next/link";

export default function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-slate-200/80 text-slate-600 pt-16 pb-12 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-slate-100">
          {/* Brand & Mission Column */}
          <div className="lg:col-span-6 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <img
                src="/logo.png"
                alt="Chatify Logo"
                className="h-8 w-8 rounded-xl object-cover bg-white shadow-xs group-hover:scale-105 transition-transform"
              />
              <span className="font-extrabold text-xl text-slate-900 tracking-tight group-hover:text-[#075e54] transition-colors">
                Chatify
              </span>
            </Link>

            <p className="text-slate-500 text-sm leading-relaxed max-w-sm">
              The modern WhatsApp Business platform designed for fast-growing
              teams. Connect with customers, broadcast campaigns, and automate
              support with zero message markup.
            </p>
          </div>

          {/* Product Links */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Product
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <a
                  href="/#features"
                  className="text-slate-600 hover:text-emerald-700 transition-colors inline-block"
                >
                  Features
                </a>
              </li>
              <li>
                <a
                  href="/#solutions"
                  className="text-slate-600 hover:text-emerald-700 transition-colors inline-block"
                >
                  Solutions
                </a>
              </li>
              <li>
                <a
                  href="/#how-it-works"
                  className="text-slate-600 hover:text-emerald-700 transition-colors inline-block"
                >
                  How It Works
                </a>
              </li>
              <li>
                <a
                  href="/#pricing"
                  className="text-slate-600 hover:text-emerald-700 transition-colors inline-block"
                >
                  Pricing Plans
                </a>
              </li>
            </ul>
          </div>

          {/* Support & Account */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Account
            </h3>
            <ul className="space-y-3 text-sm">
              <li>
                <a
                  href="/#faq"
                  className="text-slate-600 hover:text-emerald-700 transition-colors inline-block"
                >
                  Help &amp; FAQ
                </a>
              </li>
              <li>
                <Link
                  href="/login"
                  className="text-slate-600 hover:text-emerald-700 transition-colors inline-block"
                >
                  Sign In
                </Link>
              </li>
              <li>
                <Link
                  href="/register"
                  className="text-emerald-600 hover:text-emerald-700 font-semibold transition-colors inline-flex items-center gap-1 group"
                >
                  <span>Get Started Free</span>
                  <span className="group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Clean Sub-Footer Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 text-center sm:text-left">
          <p>&copy; {currentYear} Chatify. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link
              href="/privacy-policy"
              className="text-slate-500 hover:text-emerald-700 transition-colors underline-offset-4 hover:underline font-medium"
            >
              Privacy Policy
            </Link>
            <span>&bull;</span>
            <Link
              href="/refund-policy"
              className="text-slate-500 hover:text-emerald-700 transition-colors underline-offset-4 hover:underline font-medium"
            >
              Refund Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
