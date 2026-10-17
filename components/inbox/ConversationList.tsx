"use client";

import React from "react";
import { ConversationItemData } from "./types";
import { ConversationItem } from "./ConversationItem";
import { ArrowPathIcon, SearchIcon, XMarkIcon } from "./icons";

interface ConversationListProps {
  conversations: ConversationItemData[];
  selectedId?: number | null;
  onSelect: (conv: ConversationItemData) => void;
  onDeleteConversation?: (conv: ConversationItemData) => void;
  search: string;
  onSearchChange: (search: string) => void;
  activeFilter: "all" | "unread" | "contacts";
  onFilterChange: (filter: "all" | "unread" | "contacts") => void;
  loading?: boolean;
  onRefresh?: () => void;
}

export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  selectedId,
  onSelect,
  onDeleteConversation,
  search,
  onSearchChange,
  activeFilter,
  onFilterChange,
  loading = false,
  onRefresh,
}) => {
  const filtered = conversations.filter((c) => {
    if (activeFilter === "unread" && c.unreadCount === 0) return false;
    if (activeFilter === "contacts" && !c.contactId && !c.contactName) return false;
    if (!search.trim()) return true;

    const term = search.toLowerCase().trim();
    const cleanTermDigits = term.replace(/\D/g, "");
    const cleanPhoneDigits = c.customerPhoneNumber.replace(/\D/g, "");
    const name = (c.contactName || "").toLowerCase();
    const msg = (c.message || "").toLowerCase();
    const cat = (c.contactCategory || "").toLowerCase();

    return (
      (cleanTermDigits.length > 0 && cleanPhoneDigits.includes(cleanTermDigits)) ||
      c.customerPhoneNumber.toLowerCase().includes(term) ||
      name.includes(term) ||
      msg.includes(term) ||
      cat.includes(term)
    );
  });

  const totalUnread = conversations.reduce((acc, c) => acc + (c.unreadCount > 0 ? 1 : 0), 0);
  const totalContacts = conversations.reduce(
    (acc, c) => acc + (c.contactId || c.contactName ? 1 : 0),
    0
  );

  return (
    <div className="w-full flex flex-col h-full bg-white select-none">
      {/* Search & Header Bar */}
      <div className="p-3.5 border-b border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Chats
            </h2>
            <span className="text-xs text-slate-600 font-semibold px-2 py-0.5 bg-slate-100 rounded-full">
              {conversations.length}
            </span>
            {totalUnread > 0 && (
              <span className="px-2 py-0.5 text-xs bg-emerald-100 text-emerald-800 font-bold rounded-full">
                {totalUnread} unread
              </span>
            )}
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              title="Refresh conversations"
              aria-label="Refresh conversations"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ArrowPathIcon
                className={`w-4 h-4 ${loading ? "animate-spin text-emerald-600" : ""}`}
              />
            </button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search name, phone, or message..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200/80 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-slate-800 placeholder:text-slate-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer transition-colors"
              title="Clear search"
            >
              <XMarkIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Segmented Filter Control */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100/80 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => onFilterChange("all")}
            className={`py-1 rounded-lg transition-all cursor-pointer text-center truncate ${
              activeFilter === "all"
                ? "bg-white text-slate-900 shadow-xs font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => onFilterChange("unread")}
            className={`py-1 rounded-lg transition-all cursor-pointer text-center truncate ${
              activeFilter === "unread"
                ? "bg-white text-emerald-700 shadow-xs font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Unread{totalUnread > 0 ? ` (${totalUnread})` : ""}
          </button>
          <button
            type="button"
            onClick={() => onFilterChange("contacts")}
            className={`py-1 rounded-lg transition-all cursor-pointer text-center truncate ${
              activeFilter === "contacts"
                ? "bg-white text-emerald-700 shadow-xs font-bold"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Contacts
          </button>
        </div>
      </div>

      {/* Conversation List Items */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100/60">
        {loading && conversations.length === 0 ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="flex items-center gap-3 animate-pulse py-1">
                <div className="w-11 h-11 rounded-full bg-slate-200 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 bg-slate-200 rounded w-28" />
                  <div className="h-3 bg-slate-200 rounded w-48" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            {search ? (
              <p>No conversations matching &ldquo;{search}&rdquo;</p>
            ) : activeFilter === "unread" ? (
              <div className="space-y-1">
                <p className="font-semibold text-slate-600">All caught up!</p>
                <p>No unread conversations</p>
              </div>
            ) : activeFilter === "contacts" ? (
              <div className="space-y-1">
                <p className="font-semibold text-slate-600">No contacts saved</p>
                <p>Add contacts in the Contacts page to chat with them here</p>
              </div>
            ) : (
              <p>No active conversations yet.</p>
            )}
          </div>
        ) : (
          filtered.map((conv) => (
            <ConversationItem
              key={conv.id}
              conversation={conv}
              isSelected={selectedId === conv.id}
              onSelect={onSelect}
              onDelete={onDeleteConversation}
            />
          ))
        )}
      </div>
    </div>
  );
};
