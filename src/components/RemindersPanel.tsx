"use client";

import React, { useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Circle,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import {
  CurrencyCode,
  CustomCategory,
  CustomSubItemsMap,
  FinanceReminder,
  FundKey,
  ReminderRepeat,
} from "@/types/finance";
import {
  CURRENCIES,
  formatCurrency,
  getDynamicCategoryName,
  getFundSelectGroups,
  getReminderStatus,
} from "@/lib/finance";

interface RemindersPanelProps {
  reminders: FinanceReminder[];
  currency: CurrencyCode;
  customCategories: CustomCategory[];
  customSubItems: CustomSubItemsMap;
  notificationPermission: NotificationPermission | "unsupported";
  onRequestNotificationPermission: () => void;
  onAddReminder: (reminder: Omit<FinanceReminder, "id" | "completed" | "createdAt">) => void;
  onToggleReminder: (id: number) => void;
  onDeleteReminder: (id: number) => void;
}

export default function RemindersPanel({
  reminders,
  currency,
  customCategories,
  customSubItems,
  notificationPermission,
  onRequestNotificationPermission,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
}: RemindersPanelProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<FundKey | "general">("general");
  const [amount, setAmount] = useState("");
  const [dueDateTime, setDueDateTime] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000);
    d.setMinutes(0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  });
  const [repeat, setRepeat] = useState<ReminderRepeat>("once");
  const [note, setNote] = useState("");

  const symbol = CURRENCIES[currency]?.symbol || "₹";
  const selectGroups = getFundSelectGroups(customCategories, customSubItems);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDateTime) return;
    const parsedAmt = amount.trim() !== "" ? parseFloat(amount) : undefined;
    onAddReminder({
      title: title.trim(),
      category,
      amount: parsedAmt !== undefined && !Number.isNaN(parsedAmt) ? parsedAmt : undefined,
      dueDateTime,
      repeat,
      note: note.trim() || undefined,
      notified: false,
    });
    setTitle("");
    setAmount("");
    setNote("");
  };

  const dueOrOverdueCount = reminders.filter((r) => {
    const st = getReminderStatus(r);
    return st === "overdue" || st === "due_today";
  }).length;

  return (
    <section className="glass-card p-6 border-amber-500/25 bg-gradient-to-br from-slate-800/85 to-slate-900/85">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/30">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-white">
                Custom Finance Reminders & Alerts
              </h3>
              {dueOrOverdueCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40">
                  {dueOrOverdueCount} due
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Schedule bill due dates, SIP reminders, insurance renewals, or custom payment alerts.
            </p>
          </div>
        </div>

        {notificationPermission !== "unsupported" && (
          <button
            type="button"
            onClick={onRequestNotificationPermission}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
              notificationPermission === "granted"
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-white/10 text-slate-200 border-white/15 hover:bg-white/15"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            {notificationPermission === "granted"
              ? "Browser Alerts Enabled"
              : "Enable Browser Alerts"}
          </button>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end mb-5 pb-5 border-b border-white/10"
      >
        <div className="md:col-span-3 flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400">
            Reminder Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Pay Insurance / SIP"
            maxLength={60}
            required
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-amber-400"
          />
        </div>

        <div className="md:col-span-3 flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400">
            Category / Sub-Tab
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-amber-400"
          >
            <option value="general" className="bg-slate-900">
              General Finance
            </option>
            {selectGroups.map((group) => (
              <optgroup
                key={group.label}
                label={group.label}
                className="bg-slate-900 text-cyan-400"
              >
                {group.options.map((opt) => (
                  <option
                    key={opt.value}
                    value={opt.value}
                    className="bg-slate-900 text-white"
                  >
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="md:col-span-2 flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400">
            Amount (Optional)
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3 text-sm font-bold text-cyan-400">
              {symbol}
            </span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              min="0"
              step="any"
              className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400">
            Due Date & Time
          </label>
          <input
            type="datetime-local"
            value={dueDateTime}
            onChange={(e) => setDueDateTime(e.target.value)}
            required
            className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-xs font-semibold text-white outline-none focus:border-amber-400"
          />
        </div>

        <div className="md:col-span-2 flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400">Repeat</label>
          <select
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as ReminderRepeat)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-amber-400"
          >
            <option value="once" className="bg-slate-900">
              Once
            </option>
            <option value="monthly" className="bg-slate-900">
              Monthly
            </option>
          </select>
        </div>

        <div className="md:col-span-9 flex flex-col gap-1.5">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional reminder note (e.g. Auto-debit from HDFC, policy #1234)"
            maxLength={120}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-xs font-medium text-white outline-none focus:border-amber-400"
          />
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-semibold shadow-lg shadow-amber-500/25 hover:opacity-95 transition"
          >
            <Plus className="w-4 h-4" /> Add Reminder
          </button>
        </div>
      </form>

      {reminders.length === 0 ? (
        <p className="text-center text-sm text-slate-500 italic py-4">
          No custom reminders yet. Add a bill, SIP, or savings reminder above!
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 max-h-72 overflow-y-auto custom-scrollbar pr-1">
          {reminders.map((rem) => {
            const status = getReminderStatus(rem);
            const catLabel = getDynamicCategoryName(
              rem.category,
              customCategories,
              customSubItems
            );

            const statusBadge = {
              overdue: {
                text: "Overdue",
                cls: "bg-red-500/20 text-red-300 border-red-500/40",
              },
              due_today: {
                text: "Due Today",
                cls: "bg-amber-500/20 text-amber-300 border-amber-500/40",
              },
              upcoming: {
                text: "Upcoming",
                cls: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
              },
              completed: {
                text: "Completed",
                cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
              },
            }[status];

            return (
              <div
                key={rem.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border transition ${
                  rem.completed
                    ? "bg-slate-900/40 border-white/5 opacity-65"
                    : status === "overdue"
                    ? "bg-red-950/20 border-red-500/30"
                    : "bg-slate-950/55 border-white/10"
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleReminder(rem.id)}
                    title={
                      rem.repeat === "monthly" && !rem.completed
                        ? "Mark paid & schedule next month"
                        : "Toggle complete"
                    }
                    className="mt-0.5 text-slate-300 hover:text-emerald-400 transition flex-shrink-0"
                  >
                    {rem.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          rem.completed
                            ? "line-through text-slate-400"
                            : "text-white"
                        }`}
                      >
                        {rem.title}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusBadge.cls}`}
                      >
                        {statusBadge.text}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/10 text-slate-300">
                        {catLabel}
                      </span>
                      {rem.repeat === "monthly" && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 inline-flex items-center gap-1">
                          <Repeat className="w-3 h-3" /> Monthly
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="w-3.5 h-3.5 text-amber-400" />
                        {new Date(rem.dueDateTime).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {rem.amount !== undefined && (
                        <span className="font-bold text-cyan-300">
                          {formatCurrency(rem.amount, currency)}
                        </span>
                      )}
                      {rem.note && (
                        <span className="italic text-slate-400">
                          • {rem.note}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteReminder(rem.id)}
                  title="Delete reminder"
                  className="self-end sm:self-center p-2 rounded-lg text-red-400 hover:bg-red-500/15 border border-transparent hover:border-red-500/30 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
