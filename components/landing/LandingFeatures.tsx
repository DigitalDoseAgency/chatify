import React from "react";

export default function LandingFeatures() {
  const features = [
    {
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <path d="m3 11 18-5v12L3 14v-3z" />
          <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
        </svg>
      ),
      badge: "High Throughput",
      title: "Broadcast Marketing Campaigns",
      description:
        "Dispatch personalized bulk campaigns to thousands of contacts with Meta-approved templates. Smart rate-limiting ensures 100% compliance with Meta policies and 98% open rates.",
      highlights: [
        "Dynamic personalization variables",
        "Granular Sent/Delivered/Read analytics",
        "Scheduled & automated broadcasts",
      ],
      color: "emerald",
    },
    {
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
      badge: "Real-Time Collaboration",
      title: "Multi-Agent Shared Live Chat",
      description:
        "Manage all customer conversations through a single WhatsApp Business number. Assign team members, send quick replies, leave internal notes, and record audio voice notes.",
      highlights: [
        "Live 24-hour service window timer",
        "Canned quick responses & snippets",
        "Audio voice notes & PTT waveforms",
      ],
      color: "teal",
    },
    {
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M7 7h10" />
          <path d="M7 12h10" />
          <path d="M7 17h10" />
        </svg>
      ),
      badge: "No-Code Canvas",
      title: "Visual Drag & Drop Flow Builder",
      description:
        "Automate 24/7 customer journeys with interactive buttons, list menus, carousels, and branching decision trees. Connect Click to WhatsApp (CTWA) ads seamlessly.",
      highlights: [
        "Interactive reply buttons & lists",
        "Click to WhatsApp (CTWA) triggers",
        "Intelligent context & session memory",
      ],
      color: "blue",
    },
    {
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
      badge: "Audience CRM",
      title: "Smart Contact Segmentation",
      description:
        "Store custom attributes, tag VIP customers, and segment audiences for precision retargeting. Instant 1-click CSV import and export with full validation.",
      highlights: [
        "Custom fields & demographic tags",
        "Automated opt-out compliance (STOP/UNSUBSCRIBE)",
        "Bulk CSV importer with error checks",
      ],
      color: "amber",
    },
    {
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <circle cx="8" cy="21" r="1" />
          <circle cx="19" cy="21" r="1" />
          <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
        </svg>
      ),
      badge: "WhatsApp Commerce",
      title: "Product Catalog & In-Chat Orders",
      description:
        "Connect your Meta Catalog to showcase products, send interactive collection messages, and enable customers to browse items and check out right inside WhatsApp.",
      highlights: [
        "Direct Meta Catalog synchronization",
        "Interactive product cards & collections",
        "Native WhatsApp cart & checkout",
      ],
      color: "violet",
    },
    {
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      ),
      badge: "Direct Meta Cloud API",
      title: "Enterprise Reliability & Green Tick",
      description:
        "Direct connection to official Meta Cloud API without expensive middleman aggregators. Get official Green Tick verified badge guidance and scale to unlimited daily tiers.",
      highlights: [
        "Zero per-message platform markup",
        "Meta Verified Green Tick assistance",
        "Encrypted data privacy & SLA uptime",
      ],
      color: "emerald",
    },
  ];

  return (
    <section id="features" className="py-20 sm:py-28 bg-white border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Enterprise Features
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Everything You Need to Dominate WhatsApp Conversational Commerce
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Built from the ground up for modern marketing teams, support centers, and high-growth brands using the official Meta WhatsApp Cloud API.
          </p>
        </div>

        {/* 6 Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {features.map((feature, idx) => (
            <div
              key={idx}
              className="group relative rounded-3xl bg-slate-50/70 p-7 sm:p-8 border border-slate-200/80 hover:bg-white hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 text-[#075e54] flex items-center justify-center shadow-xs group-hover:bg-[#075e54] group-hover:text-white group-hover:border-transparent transition-all duration-200">
                    {feature.icon}
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100/60 text-emerald-800 border border-emerald-200/60">
                    {feature.badge}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-slate-900 mb-2.5 group-hover:text-[#075e54] transition-colors">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  {feature.description}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200/60 space-y-2">
                {feature.highlights.map((highlight, hIdx) => (
                  <div key={hIdx} className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span>{highlight}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
