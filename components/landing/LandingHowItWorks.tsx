import React from "react";

export default function LandingHowItWorks() {
  const steps = [
    {
      step: "01",
      title: "Connect Meta WABA in 2 Minutes",
      description:
        "Link your official WhatsApp Business Account directly through Meta's Embedded Signup. Verify your phone number via OTP with zero downtime.",
      badge: "Instant Setup",
    },
    {
      step: "02",
      title: "Build Templates & Automations",
      description:
        "Design rich interactive message templates with buttons and media, get Meta API approvals in minutes, and configure automated chatbot flows.",
      badge: "No-Code Builder",
    },
    {
      step: "03",
      title: "Broadcast & Convert in Real Time",
      description:
        "Dispatch personalized campaigns with intelligent queue rate-limiting. Let your team collaborate in a shared live inbox and track conversions in real time.",
      badge: "Live Telemetry",
    },
  ];

  return (
    <section id="how-it-works" className="py-20 sm:py-28 bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Simple 3-Step Onboarding
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            From Zero to Official WhatsApp Cloud API in Minutes
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            No complex developer setups or lengthy enterprise verification queues. Start engaging customers right away.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((item, idx) => (
            <div
              key={idx}
              className="relative p-8 rounded-3xl bg-slate-50/70 border border-slate-200/80 hover:bg-white hover:border-emerald-300 hover:shadow-lg transition-all duration-300"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="text-3xl font-black text-[#075e54]">
                  {item.step}
                </span>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                  {item.badge}
                </span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
