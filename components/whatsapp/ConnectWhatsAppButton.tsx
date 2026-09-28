"use client";

import { useTransition } from "react";
import { connectWhatsAppWithFacebookAction } from "@/lib/meta/actions";

interface ConnectWhatsAppButtonProps {
  className?: string;
  variant?: "primary" | "secondary" | "link";
  children?: React.ReactNode;
}

export default function ConnectWhatsAppButton({
  className = "",
  variant = "primary",
  children,
}: ConnectWhatsAppButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleConnect = () => {
    startTransition(async () => {
      await connectWhatsAppWithFacebookAction();
    });
  };

  const baseStyles =
    "inline-flex items-center justify-center gap-2.5 font-bold transition-all duration-200 active:scale-[0.99] cursor-pointer disabled:opacity-60";

  const variants = {
    primary:
      "rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white py-4 px-6 text-base shadow-lg shadow-[#25D366]/25",
    secondary:
      "rounded-xl bg-[#075e54] hover:bg-[#064e46] text-white py-3 px-5 text-sm shadow-sm",
    link: "text-[#25D366] hover:text-[#20bd5a] text-sm font-semibold underline-offset-4 hover:underline",
  };

  return (
    <button
      type="button"
      onClick={handleConnect}
      disabled={isPending}
      className={`${baseStyles} ${variants[variant]} ${className}`}
    >
      {isPending ? (
        <>
          <svg
            className="h-5 w-5 animate-spin text-white"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          <span>Redirecting to Facebook...</span>
        </>
      ) : children ? (
        children
      ) : (
        <>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-5 h-5"
          >
            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
          </svg>
          <span>Connect with WhatsApp</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-5 h-5 transition-transform group-hover:translate-x-1"
          >
            <path
              fillRule="evenodd"
              d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
              clipRule="evenodd"
            />
          </svg>
        </>
      )}
    </button>
  );
}
