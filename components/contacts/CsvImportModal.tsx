"use client";

import React, { useState, useRef, useTransition, useEffect } from "react";
import { importContactsCsvAction } from "@/app/(dashboard)/contacts/actions";
import { normalizePhoneNumber } from "@/lib/validations/contacts";

export interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (stats: { added: number; updated: number; total: number }) => void;
}

interface ParsedContact {
  phoneNumber: string;
  name: string;
  category: string;
  company: string;
  location: string;
  age: string;
  gender: "male" | "female" | "other" | null;
  isValid: boolean;
  validationError?: string;
}

export default function CsvImportModal({
  isOpen,
  onClose,
  onSuccess,
}: CsvImportModalProps) {
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    total: number;
    added: number;
    updated: number;
    invalid: number;
  } | null>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const csvContent =
      "phone_number,name,category,company,location,age,gender\n" +
      "+919876543210,Rahul Sharma,VIP,TechCorp,Mumbai,32,male\n" +
      "+14155552671,Sarah Miller,Lead,Nova Digital,San Francisco,28,female\n" +
      "+447700900077,James Brown,Retail,RetailHub,London,45,other\n";

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "whatsapp_contacts_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const parseCsvText = (text: string) => {
    setError(null);
    setImportSummary(null);

    const lines = text
      .split(/\r\n|\n|\r/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length < 2) {
      setError("The CSV file must contain a header row and at least one contact row.");
      setParsedRows([]);
      return;
    }

    const firstLine = lines[0];
    const separator = firstLine.includes(";") ? ";" : ",";

    const parseCsvLine = (line: string): string[] => {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;

      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === separator && !inQuotes) {
          result.push(current.trim().replace(/^["']|["']$/g, ""));
          current = "";
        } else {
          current += char;
        }
      }
      result.push(current.trim().replace(/^["']|["']$/g, ""));
      return result;
    };

    const headers = parseCsvLine(firstLine).map((h) =>
      h.toLowerCase().replace(/[\s\-_]/g, "")
    );

    const phoneIndex = headers.findIndex((h) =>
      ["phonenumber", "phone", "mobile", "contact", "number", "tel"].includes(h)
    );

    if (phoneIndex === -1) {
      setError("Could not find a 'phone_number' column in CSV. Please verify column headers.");
      setParsedRows([]);
      return;
    }

    const nameIndex = headers.findIndex((h) =>
      ["name", "fullname", "contactname"].includes(h)
    );
    const firstNameIndex = headers.findIndex((h) =>
      ["firstname", "first", "fname"].includes(h)
    );
    const lastNameIndex = headers.findIndex((h) =>
      ["lastname", "last", "lname"].includes(h)
    );
    const categoryIndex = headers.findIndex((h) =>
      ["category", "segment", "group"].includes(h)
    );
    const companyIndex = headers.findIndex((h) =>
      ["company", "organization", "org", "business"].includes(h)
    );
    const locationIndex = headers.findIndex((h) =>
      ["location", "city", "country", "address"].includes(h)
    );
    const ageIndex = headers.findIndex((h) => ["age"].includes(h));
    const genderIndex = headers.findIndex((h) => ["gender", "sex"].includes(h));

    const seenPhones = new Set<string>();
    const rows: ParsedContact[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const rawPhone = (cols[phoneIndex] || "").trim();
      if (!rawPhone) continue;

      const norm = normalizePhoneNumber(rawPhone, "IN");
      const isDuplicateInFile = norm.digitsOnly ? seenPhones.has(norm.digitsOnly) : false;
      if (norm.digitsOnly) seenPhones.add(norm.digitsOnly);

      const fName = firstNameIndex !== -1 ? cols[firstNameIndex] || "" : "";
      const lName = lastNameIndex !== -1 ? cols[lastNameIndex] || "" : "";
      let cName = nameIndex !== -1 ? cols[nameIndex] || "" : "";
      if (!cName && (fName || lName)) {
        cName = `${fName} ${lName}`.trim();
      }

      let cGender: "male" | "female" | "other" | null = null;
      if (genderIndex !== -1 && cols[genderIndex]) {
        const g = cols[genderIndex].toLowerCase().trim();
        if (g === "male" || g === "m") cGender = "male";
        else if (g === "female" || g === "f") cGender = "female";
        else if (g === "other" || g === "o") cGender = "other";
      }

      const isValid = norm.isValid && !isDuplicateInFile;
      let validationError: string | undefined;
      if (!norm.isValid) validationError = "Invalid phone format";
      else if (isDuplicateInFile) validationError = "Duplicate number in file";

      rows.push({
        phoneNumber: norm.e164 || rawPhone,
        name: cName,
        category: categoryIndex !== -1 ? cols[categoryIndex] || "" : "",
        company: companyIndex !== -1 ? cols[companyIndex] || "" : "",
        location: locationIndex !== -1 ? cols[locationIndex] || "" : "",
        age: ageIndex !== -1 ? cols[ageIndex] || "" : "",
        gender: cGender,
        isValid,
        validationError,
      });
    }

    setParsedRows(rows);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setError("Please select a valid .csv file.");
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCsvText(text);
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please drop a valid .csv file.");
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCsvText(text);
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (!validRows.length) {
      setError("No valid contact rows to import.");
      return;
    }

    startTransition(async () => {
      const payload = validRows.map((r) => ({
        phoneNumber: r.phoneNumber,
        name: r.name || null,
        category: r.category || null,
        company: r.company || null,
        location: r.location || null,
        age: r.age ? parseInt(r.age, 10) : null,
        gender: r.gender,
      }));

      const res = await importContactsCsvAction(payload);
      if (!res.success) {
        setError(res.error || "Failed to import contacts.");
      } else {
        const stats = {
          total: parsedRows.length,
          added: res.data?.added || 0,
          updated: res.data?.updated || 0,
          invalid: parsedRows.length - validRows.length,
        };
        setImportSummary(stats);
        if (onSuccess) {
          onSuccess({
            added: stats.added,
            updated: stats.updated,
            total: stats.total,
          });
        }
      }
    });
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.length - validCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Import Contacts (CSV)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload customer phone lists for broadcast campaigns
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-3.5 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 shrink-0 text-red-500"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                clipRule="evenodd"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {/* Import Summary */}
        {importSummary ? (
          <div className="mt-5 space-y-5 text-center py-2">
            <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-5 h-5"
              >
                <path
                  fillRule="evenodd"
                  d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                  clipRule="evenodd"
                />
              </svg>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Import Complete
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Audience directory successfully updated
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2.5 max-w-md mx-auto text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-400 font-medium text-[11px]">Total</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {importSummary.total}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-100">
                <div className="text-emerald-700 font-semibold text-[11px]">Added</div>
                <div className="text-sm font-bold text-emerald-800 mt-0.5">
                  {importSummary.added}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-600 font-medium text-[11px]">Updated</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">
                  {importSummary.updated}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="text-slate-400 font-medium text-[11px]">Skipped</div>
                <div className="text-sm font-bold text-slate-600 mt-0.5">
                  {importSummary.invalid}
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white font-medium text-xs shadow-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* File Upload & Preview */
          <div className="mt-3.5 space-y-3.5">
            {/* Template Download Bar */}
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
              <span className="text-slate-500 text-[11px]">
                Columns: phone_number, name, category, company, location, age, gender
              </span>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer shrink-0"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-3.5 h-3.5 text-emerald-600"
                >
                  <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" />
                  <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
                </svg>
                <span>Sample CSV</span>
              </button>
            </div>

            {/* Drop Zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 border border-dashed rounded-lg text-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-[#075e54] bg-emerald-50/50"
                  : "border-slate-200 hover:border-emerald-500 bg-slate-50/50 hover:bg-emerald-50/20"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-2 border border-emerald-200/60">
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
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
              </div>
              <p className="text-xs font-medium text-slate-900">
                {fileName ? fileName : "Click to select a CSV file, or drag and drop here"}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Standard UTF-8 CSV with phone_number column
              </p>
            </div>

            {/* Preview Section */}
            {parsedRows.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      Parsed ({parsedRows.length} rows)
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {validCount} valid
                    </span>
                    {invalidCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-red-50 text-red-800 border border-red-200">
                        {invalidCount} invalid
                      </span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-48 overflow-y-auto text-xs">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 text-slate-500 font-semibold sticky top-0 border-b border-slate-200 text-[11px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Phone</th>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Company</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {parsedRows.slice(0, 50).map((row, idx) => (
                        <tr
                          key={idx}
                          className={row.isValid ? "hover:bg-slate-50/60" : "bg-red-50/30"}
                        >
                          <td className="py-2 px-3">
                            {row.isValid ? (
                              <span className="text-emerald-700 font-bold">✓</span>
                            ) : (
                              <span
                                className="text-red-600 font-medium text-[11px]"
                                title={row.validationError}
                              >
                                ✕ {row.validationError}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono text-[11px]">
                            {row.phoneNumber}
                          </td>
                          <td className="py-2 px-3">{row.name || "—"}</td>
                          <td className="py-2 px-3">{row.category || "—"}</td>
                          <td className="py-2 px-3">{row.company || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedRows.length > 50 && (
                  <p className="text-[11px] text-slate-400 text-center">
                    Showing first 50 rows of {parsedRows.length} records.
                  </p>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={isPending || validCount === 0}
                className="px-4 py-1.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white font-medium text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isPending ? "Importing..." : `Import ${validCount} Contacts`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
