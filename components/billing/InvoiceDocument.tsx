"use client";

import React from "react";

export interface InvoiceDocumentProps {
  invoice: {
    id: string;
    providerInvoiceId: string;
    amountDue: string | number;
    amountPaid: string | number;
    currency?: string;
    status: string;
    hostedInvoiceUrl?: string | null;
    invoicePdfUrl?: string | null;
    paidAt?: string | Date | null;
    createdAt: string | Date;
  };
  customer?: {
    name?: string;
    businessName?: string;
    email?: string;
    phone?: string;
    address?: string;
  } | null;
  plan?: {
    name?: string;
    price?: string | number;
    billingCycle?: string;
    description?: string | null;
  } | null;
  subscription?: {
    id?: string;
    providerSubscriptionId?: string;
  } | null;
  showActions?: boolean;
}

/**
 * Converts a numerical amount in Indian Rupees to its English word representation
 */
export function numberToWordsINR(num: number): string {
  if (isNaN(num) || num <= 0) return "Zero Rupees Only";
  const whole = Math.floor(num);
  const paise = Math.round((num - whole) * 100);

  const a = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function convertSection(n: number): string {
    if (n === 0) return "";
    if (n < 20) return a[n] + " ";
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? " " + a[n % 10] : "") + " ";
    return a[Math.floor(n / 100)] + " Hundred " + (n % 100 !== 0 ? convertSection(n % 100) : "");
  }

  let words = "";
  const crores = Math.floor(whole / 10000000);
  let remainder = whole % 10000000;
  const lakhs = Math.floor(remainder / 100000);
  remainder = remainder % 100000;
  const thousands = Math.floor(remainder / 1000);
  remainder = remainder % 1000;
  const hundreds = remainder;

  if (crores > 0) words += convertSection(crores) + "Crore ";
  if (lakhs > 0) words += convertSection(lakhs) + "Lakh ";
  if (thousands > 0) words += convertSection(thousands) + "Thousand ";
  if (hundreds > 0) words += convertSection(hundreds);

  words = words.trim();
  if (!words) words = "Zero";

  let result = words + " Rupees";
  if (paise > 0) {
    result += " and " + convertSection(paise).trim() + " Paise";
  }
  return result + " Only";
}

export function InvoiceDocument({
  invoice,
  customer,
  plan,
  subscription,
  showActions = true,
}: InvoiceDocumentProps) {
  const numericPaid = parseFloat(String(invoice.amountPaid || invoice.amountDue || "0")) || 0;
  const isVerification = numericPaid === 2.0;
  const isPaid = invoice.status === "paid";

  const invoiceNumber =
    invoice.providerInvoiceId && invoice.providerInvoiceId.length > 5
      ? `INV-${invoice.providerInvoiceId.replace(/^inv_/, "").toUpperCase()}`
      : `INV-2026-${invoice.id.slice(0, 8).toUpperCase()}`;

  const createdDate = new Date(invoice.createdAt).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const paidDate = invoice.paidAt
    ? new Date(invoice.paidAt).toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : createdDate;

  const planTitle = isVerification
    ? "e-Mandate Account Verification"
    : plan?.name || "Chatify SaaS Subscription";

  const billingCycle = isVerification
    ? "One-time"
    : plan?.billingCycle || "Monthly";

  return (
    <div className="invoice-printable bg-white text-slate-800 rounded-xl border border-slate-200/90 shadow-sm max-w-2xl w-full mx-auto p-6 sm:p-8 relative">
      {/* Header Info Bar */}
      {showActions && (
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold text-slate-600">
              Payment Receipt
            </span>
          </div>
          {(invoice.invoicePdfUrl || invoice.hostedInvoiceUrl) && (
            <a
              href={invoice.invoicePdfUrl || invoice.hostedInvoiceUrl || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer border border-slate-200"
            >
              <span>Gateway Receipt</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          )}
        </div>
      )}

      {/* 1. Simple Clean Header with Brand Logo */}
      <div className="flex items-center justify-between pb-6 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Chatify Logo"
            className="h-10 w-10 object-contain shadow-xs shrink-0"
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-slate-800 tracking-tight">
                Chatify
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              WhatsApp Business Platform
            </p>
          </div>
        </div>

        <div className="text-right">
          <h1 className="text-xl font-bold text-slate-800 tracking-tight">
            INVOICE
          </h1>
          <p className="text-xs font-mono font-medium text-[#008069]">
            {invoiceNumber}
          </p>
        </div>
      </div>

      {/* 2. Short Details Grid (2 Columns: Billed To & Payment Info) */}
      <div className="grid grid-cols-2 gap-6 py-5 border-b border-slate-100 text-xs">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Billed To
          </span>
          <p className="font-semibold text-slate-800 text-sm">
            {customer?.businessName || customer?.name || "Valued Subscriber"}
          </p>
          {customer?.name && customer?.businessName && (
            <p className="text-slate-600 text-[11px] mt-0.5">{customer.name}</p>
          )}
          {customer?.email && (
            <p className="text-slate-500 text-[11px] mt-0.5">{customer.email}</p>
          )}
          {customer?.phone && (
            <p className="text-slate-500 text-[11px]">{customer.phone}</p>
          )}
        </div>

        <div className="text-right space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Invoice Details
          </span>
          <p className="text-slate-600 text-xs">
            <span className="text-slate-400">Date:</span> {createdDate}
          </p>
          {invoice.paidAt && (
            <p className="text-slate-600 text-xs">
              <span className="text-slate-400">Paid:</span> {paidDate}
            </p>
          )}
          <div className="pt-1">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                isPaid
                  ? "bg-emerald-50 text-[#008069] border border-emerald-200"
                  : "bg-amber-50 text-amber-700 border border-amber-200"
              }`}
            >
              {isPaid && (
                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                </svg>
              )}
              {isPaid ? "Paid" : invoice.status}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Short & Clean Line Item Table */}
      <div className="py-5 border-b border-slate-100">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
              <th className="pb-2 font-bold">Item Description</th>
              <th className="pb-2 text-center w-24">Cycle</th>
              <th className="pb-2 text-right w-28">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50 text-slate-700">
            <tr>
              <td className="py-3">
                <p className="font-semibold text-slate-800 text-sm">{planTitle}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isVerification
                    ? "Upfront e-mandate authentication setup charge"
                    : "WhatsApp Cloud API access & automated messaging"}
                </p>
              </td>
              <td className="py-3 text-center text-slate-500 capitalize">{billingCycle}</td>
              <td className="py-3 text-right font-bold text-slate-800 text-sm">
                ₹{numericPaid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 4. Total Amount Box */}
      <div className="flex items-center justify-between py-4 border-b border-slate-100">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
            Amount in Words
          </span>
          <p className="text-xs font-medium text-slate-600 italic">
            {numberToWordsINR(numericPaid)}
          </p>
        </div>

        <div className="text-right">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Total Paid
          </span>
          <p className="text-xl font-bold text-[#008069]">
            ₹{numericPaid.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* 5. Minimal Stamp, QR Code & Simple Footer */}
      <div className="pt-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/invoice-qr.svg"
            alt="Invoice Verification QR Code"
            className="w-12 h-12 rounded-md border border-slate-200 p-0.5 bg-white"
          />
          <div className="text-[10px] text-slate-400 leading-tight">
            <span className="font-semibold text-slate-600 block">Digital Receipt</span>
            <p>Ref: {invoice.providerInvoiceId}</p>
          </div>
        </div>

        <div>
          {isPaid && (
            <img
              src="/paid-stamp.svg"
              alt="Chatify Verified Paid Stamp"
              className="w-20 h-20 object-contain transform -rotate-6"
            />
          )}
        </div>
      </div>

      {/* Short Note */}
      <div className="pt-4 text-center text-[10px] text-slate-400">
        <p>Thank you for choosing Chatify! &bull; billing@chatify.io</p>
      </div>
    </div>
  );
}
