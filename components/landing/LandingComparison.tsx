import React from "react";

export default function LandingComparison() {
  const metrics = [
    { label: "Average Open Rate", whatsapp: "98%", email: "20%", sms: "35%" },
    { label: "Click-Through Rate (CTR)", whatsapp: "45% – 60%", email: "2% – 5%", sms: "4% – 8%" },
    { label: "Customer Response Time", whatsapp: "< 90 Seconds", email: "6+ Hours", sms: "30+ Minutes" },
    { label: "Rich Interactivity", whatsapp: "Buttons, Lists, Catalogs", email: "Static HTML Links", sms: "Plain Text Only" },
    { label: "Two-Way Conversational", whatsapp: "Real-Time Multi-Agent", email: "No-Reply Threads", sms: "One-Way Blast" },
    { label: "Meta Official Compliance", whatsapp: "100% Verified Cloud API", email: "Spam Filters", sms: "Carrier Filtering & Delays" },
  ];

  const useCases = [
    {
      title: "E-Commerce & DTC Brands",
      description: "Recover abandoned carts, send automated shipping updates, and take orders inside WhatsApp chat.",
      metric: "+34% Cart Recovery",
    },
    {
      title: "Customer Support & Service",
      description: "Slash response times with instant multi-agent assignment, canned responses, and audio voice notes.",
      metric: "70% Faster Resolution",
    },
    {
      title: "Lead Generation & CTWA Ads",
      description: "Convert Meta Facebook and Instagram ads directly into high-intent WhatsApp conversations with pre-filled triggers.",
      metric: "3.5x Lower Cost / Lead",
    },
  ];

  return (
    <section id="solutions" className="py-20 sm:py-28 bg-slate-50/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Channel Impact
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Why Forward-Thinking Brands Are Switching to WhatsApp Cloud API
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            See how the official WhatsApp Business Platform outperforms legacy channels across every key engagement benchmark.
          </p>
        </div>

        {/* Comparison Matrix Table */}
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden mb-16">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70">
                  <th className="py-4 px-6 text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500">
                    Channel Performance
                  </th>
                  <th className="py-4 px-6 text-xs sm:text-sm font-extrabold text-[#075e54] bg-emerald-50/70 border-x border-emerald-200/60">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                      <span>Chatify WhatsApp</span>
                    </div>
                  </th>
                  <th className="py-4 px-6 text-xs sm:text-sm font-semibold text-slate-500">
                    Email Marketing
                  </th>
                  <th className="py-4 px-6 text-xs sm:text-sm font-semibold text-slate-500">
                    Traditional Bulk SMS
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {metrics.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/40 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      {row.label}
                    </td>
                    <td className="py-4 px-6 font-bold text-emerald-950 bg-emerald-50/30 border-x border-emerald-100">
                      <div className="flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span>{row.whatsapp}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-slate-500 font-medium">
                      {row.email}
                    </td>
                    <td className="py-4 px-6 text-slate-500 font-medium">
                      {row.sms}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3 Solution Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {useCases.map((item, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-xs hover:border-emerald-300 transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100/70 px-2.5 py-1 rounded-full">
                  {item.metric}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-4 mb-2">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
