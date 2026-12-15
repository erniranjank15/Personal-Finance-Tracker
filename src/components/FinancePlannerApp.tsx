"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpFromLine,
  ArrowUpRight,
  Banknote,
  BellRing,
  Calculator,
  Check,
  Coins,
  CreditCard,
  Eraser,
  FileDown,
  FolderKanban,
  GraduationCap,
  HeartPulse,
  History,
  Home,
  PiggyBank,
  Plane,
  RotateCcw,
  Scissors,
  Send,
  Shield,
  Shirt,
  ShoppingBasket,
  Sliders,
  Sparkles,
  Sprout,
  StickyNote,
  Stethoscope,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import {
  AppState,
  CalculationRecord,
  CurrencyCode,
  CustomCategory,
  CustomSubItemsMap,
  FinanceReminder,
  FundKey,
  MainCategoryKey,
  ToastMessage,
  TransferLogEntry,
} from "@/types/finance";
import {
  CURRENCIES,
  STORAGE_KEY,
  createDefaultAllocations,
  createEmptyCustomSubItems,
  formatCurrency,
  getCustomCategoryTotal,
  getDynamicCategoryName,
  getFundAmount,
  getFundSelectGroups,
  getInitialState,
  getReminderStatus,
  normalizeAllocations,
  normalizeCustomSubItems,
  setFundAmountAll,
} from "@/lib/finance";
import { generatePdfReport } from "@/lib/pdfReport";
import DashboardChart, { ChartSlice } from "@/components/DashboardChart";
import CategoryManagerCard from "@/components/CategoryManagerCard";
import RemindersPanel from "@/components/RemindersPanel";

export default function FinancePlannerApp() {
  const [state, setState] = useState<AppState>(getInitialState);
  const [hydrated, setHydrated] = useState(false);

  // Main Input Form
  const [incomeInput, setIncomeInput] = useState("");
  const [calcLabelInput, setCalcLabelInput] = useState("");

  // Cash Form
  const [cashAction, setCashAction] = useState<"set" | "add" | "deduct">("set");
  const [cashAmountInput, setCashAmountInput] = useState("");
  const [cashNoteInput, setCashNoteInput] = useState("");

  // Transfer Form
  const [transferFrom, setTransferFrom] = useState<FundKey>("needs");
  const [transferTo, setTransferTo] = useState<FundKey>("ins");
  const [transferAmountInput, setTransferAmountInput] = useState("");
  const [transferNoteInput, setTransferNoteInput] = useState("");

  // Manual Editor Form
  const [manualTarget, setManualTarget] = useState<FundKey>("needs");
  const [manualAmountInput, setManualAmountInput] = useState("");
  const [manualNoteInput, setManualNoteInput] = useState("");

  // Modals & Toasts
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");

  const toastIdRef = useRef(1);

  const showToast = useCallback(
    (message: string, type: ToastMessage["type"] = "info") => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  // Load state from LocalStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const parsedHistory: CalculationRecord[] = Array.isArray(parsed.history)
          ? parsed.history.map((item: Partial<CalculationRecord>) => ({
              id: item.id || Date.now(),
              label: item.label,
              income: Number(item.income) || 0,
              currency: (item.currency as CurrencyCode) || "INR",
              cashInHand: Number(item.cashInHand) || 0,
              allocations: normalizeAllocations(
                item.allocations,
                Number(item.income) || 0
              ),
              customCategories: Array.isArray(item.customCategories)
                ? item.customCategories
                : [],
              customSubItems: normalizeCustomSubItems(item.customSubItems),
              transferLogs: Array.isArray(item.transferLogs)
                ? item.transferLogs
                : [],
              date: item.date || new Date().toLocaleString(),
            }))
          : [];

        const income = Number(parsed.income) || 0;
        const activeId =
          parsed.activeCalculationId ||
          (parsedHistory.length > 0 ? parsedHistory[0].id : null);

        const loadedState: AppState = {
          activeCalculationId: activeId,
          income,
          cashInHand: Number(parsed.cashInHand) || 0,
          currency: (parsed.currency as CurrencyCode) || "INR",
          allocations:
            income > 0
              ? normalizeAllocations(parsed.allocations, income)
              : null,
          customCategories: Array.isArray(parsed.customCategories)
            ? parsed.customCategories
            : [],
          customSubItems: normalizeCustomSubItems(parsed.customSubItems),
          transferLogs: Array.isArray(parsed.transferLogs)
            ? parsed.transferLogs
            : [],
          history: parsedHistory,
          reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        };

        setState(loadedState);
        if (income > 0) {
          setIncomeInput(String(income));
        }
      }
    } catch (err) {
      console.error("Failed to load state:", err);
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
    setHydrated(true);
  }, []);

  // Persist to LocalStorage whenever state changes (after hydration)
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error("Failed to save state:", err);
    }
  }, [state, hydrated]);

  // Reminder polling every 30 seconds for due notifications
  useEffect(() => {
    if (!hydrated) return;

    const checkDueReminders = () => {
      const now = new Date();
      let hasUpdates = false;
      const newlyDue: FinanceReminder[] = [];

      const updatedReminders = state.reminders.map((rem) => {
        if (rem.completed || rem.notified) return rem;
        const due = new Date(rem.dueDateTime);
        if (!Number.isNaN(due.getTime()) && due.getTime() <= now.getTime()) {
          hasUpdates = true;
          newlyDue.push(rem);
          return { ...rem, notified: true };
        }
        return rem;
      });

      if (hasUpdates) {
        setState((prev) => ({ ...prev, reminders: updatedReminders }));
        newlyDue.forEach((rem) => {
          showToast(`Reminder Due: ${rem.title}`, "info");
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification("NK Finance Planner Reminder", {
              body: rem.amount
                ? `${rem.title} — ${formatCurrency(rem.amount, state.currency)}`
                : rem.title,
            });
          }
        });
      }
    };

    checkDueReminders();
    const interval = setInterval(checkDueReminders, 30000);
    return () => clearInterval(interval);
  }, [hydrated, state.reminders, state.currency, showToast]);

  // Helper to sync active calculation changes into its matching history record
  const withSyncedHistory = (nextState: AppState): AppState => {
    if (!nextState.activeCalculationId) return nextState;
    const updatedHistory = nextState.history.map((item) => {
      if (item.id !== nextState.activeCalculationId) return item;
      return {
        ...item,
        income: nextState.income,
        currency: nextState.currency,
        cashInHand: nextState.cashInHand,
        allocations: nextState.allocations
          ? { ...nextState.allocations }
          : item.allocations,
        customCategories: nextState.customCategories.map((c) => ({
          ...c,
          subItems: c.subItems.map((s) => ({ ...s })),
        })),
        customSubItems: {
          needs: nextState.customSubItems.needs.map((s) => ({ ...s })),
          growth: nextState.customSubItems.growth.map((s) => ({ ...s })),
          lifestyle: nextState.customSubItems.lifestyle.map((s) => ({ ...s })),
          protection: nextState.customSubItems.protection.map((s) => ({ ...s })),
        },
        transferLogs: [...nextState.transferLogs],
      };
    });
    return { ...nextState, history: updatedHistory };
  };

  // --- Handlers ---
  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    const rawVal = parseFloat(incomeInput);
    if (Number.isNaN(rawVal) || rawVal <= 0) {
      showToast("Please enter a valid income amount greater than 0", "danger");
      return;
    }

    const recordId = Date.now();
    const freshAlloc = createDefaultAllocations(rawVal);
    const label = calcLabelInput.trim() || undefined;

    const newRecord: CalculationRecord = {
      id: recordId,
      label,
      income: rawVal,
      currency: state.currency,
      cashInHand: state.cashInHand,
      allocations: { ...freshAlloc },
      customCategories: state.customCategories.map((c) => ({
        ...c,
        amount: 0,
        subItems: c.subItems.map((s) => ({ ...s, amount: 0 })),
      })),
      customSubItems: {
        needs: state.customSubItems.needs.map((s) => ({ ...s, amount: 0 })),
        growth: state.customSubItems.growth.map((s) => ({ ...s, amount: 0 })),
        lifestyle: state.customSubItems.lifestyle.map((s) => ({
          ...s,
          amount: 0,
        })),
        protection: state.customSubItems.protection.map((s) => ({
          ...s,
          amount: 0,
        })),
      },
      transferLogs: [],
      date: new Date().toLocaleString(),
    };

    setState((prev) => ({
      ...prev,
      activeCalculationId: recordId,
      income: rawVal,
      allocations: freshAlloc,
      customCategories: newRecord.customCategories,
      customSubItems: newRecord.customSubItems,
      transferLogs: [],
      history: [newRecord, ...prev.history].slice(0, 10),
    }));

    setCalcLabelInput("");
    showToast("Calculation updated & saved to LocalStorage!", "success");
  };

  const handleCurrencyChange = (newCurrency: CurrencyCode) => {
    setState((prev) =>
      withSyncedHistory({
        ...prev,
        currency: newCurrency,
      })
    );
  };

  const handleResetInput = () => {
    setIncomeInput("");
    setCalcLabelInput("");
    setState((prev) => ({
      ...prev,
      activeCalculationId: null,
      income: 0,
      allocations: null,
      transferLogs: [],
    }));
    showToast("Form input reset", "info");
  };

  const handleCashTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(cashAmountInput);
    if (Number.isNaN(amountVal) || amountVal < 0) {
      showToast(
        "Please enter a valid cash amount greater than or equal to 0",
        "danger"
      );
      return;
    }

    const prevCash = Number(state.cashInHand) || 0;
    let newCash = prevCash;
    let actionDesc = "";

    if (cashAction === "set") {
      newCash = amountVal;
      actionDesc = `Cash in hand set to ${formatCurrency(
        newCash,
        state.currency
      )}`;
    } else if (cashAction === "add") {
      newCash = prevCash + amountVal;
      actionDesc = `Added ${formatCurrency(
        amountVal,
        state.currency
      )} to Cash in hand`;
    } else {
      if (amountVal > prevCash) {
        showToast(
          `Cannot deduct ${formatCurrency(
            amountVal,
            state.currency
          )}! Current cash available: ${formatCurrency(
            prevCash,
            state.currency
          )}`,
          "danger"
        );
        return;
      }
      newCash = Math.max(0, prevCash - amountVal);
      actionDesc = `Spent/Deducted ${formatCurrency(
        amountVal,
        state.currency
      )} from Cash in hand`;
    }

    const noteText = cashNoteInput.trim();
    const logEntry: TransferLogEntry = {
      id: Date.now(),
      type: "manual",
      target: "cash",
      targetName: "Cash in Hand",
      oldAmount: prevCash,
      newAmount: newCash,
      diff: newCash - prevCash,
      amount: newCash,
      currency: state.currency,
      note: noteText ? `${actionDesc} (${noteText})` : actionDesc,
      date: new Date().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setState((prev) =>
      withSyncedHistory({
        ...prev,
        cashInHand: newCash,
        transferLogs: [logEntry, ...prev.transferLogs].slice(0, 25),
      })
    );

    setCashAmountInput("");
    setCashNoteInput("");
    showToast(actionDesc, "success");
  };

  const handleFundTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.income || !state.allocations) {
      showToast("Please calculate budget first", "danger");
      return;
    }
    if (transferFrom === transferTo) {
      showToast(
        "Please select two different categories/sub-funds to transfer",
        "danger"
      );
      return;
    }

    const transferAmount = parseFloat(transferAmountInput);
    if (Number.isNaN(transferAmount) || transferAmount <= 0) {
      showToast("Please enter a valid transfer amount greater than 0", "danger");
      return;
    }

    const availableAmount = getFundAmount(
      state.allocations,
      transferFrom,
      state.customCategories,
      state.customSubItems
    );

    if (transferAmount > availableAmount + 0.0001) {
      const fromName = getDynamicCategoryName(
        transferFrom,
        state.customCategories,
        state.customSubItems
      );
      showToast(
        `Insufficient funds in ${fromName}! Available: ${formatCurrency(
          availableAmount,
          state.currency
        )}`,
        "danger"
      );
      return;
    }

    const afterDeduct = setFundAmountAll(
      state.allocations,
      state.customCategories,
      state.customSubItems,
      transferFrom,
      Math.max(0, availableAmount - transferAmount)
    );

    const currentTo = getFundAmount(
      afterDeduct.allocations,
      transferTo,
      afterDeduct.customCategories,
      afterDeduct.customSubItems
    );

    const afterAdd = setFundAmountAll(
      afterDeduct.allocations,
      afterDeduct.customCategories,
      afterDeduct.customSubItems,
      transferTo,
      currentTo + transferAmount
    );

    const fromName = getDynamicCategoryName(
      transferFrom,
      state.customCategories,
      state.customSubItems
    );
    const toName = getDynamicCategoryName(
      transferTo,
      state.customCategories,
      state.customSubItems
    );

    const logEntry: TransferLogEntry = {
      id: Date.now(),
      type: "transfer",
      from: transferFrom,
      fromName,
      to: transferTo,
      toName,
      amount: transferAmount,
      currency: state.currency,
      note: transferNoteInput.trim() || "No note provided",
      date: new Date().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setState((prev) =>
      withSyncedHistory({
        ...prev,
        allocations: afterAdd.allocations,
        customCategories: afterAdd.customCategories,
        customSubItems: afterAdd.customSubItems,
        transferLogs: [logEntry, ...prev.transferLogs].slice(0, 25),
      })
    );

    setTransferAmountInput("");
    setTransferNoteInput("");
    showToast(
      `Transferred ${formatCurrency(
        transferAmount,
        state.currency
      )} from ${fromName} to ${toName}!`,
      "success"
    );
  };

  const handleManualAllocation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!state.income || !state.allocations) {
      showToast("Please calculate budget first", "danger");
      return;
    }

    const rawVal = manualAmountInput.trim();
    const noteText = manualNoteInput.trim();
    const oldAmount = getFundAmount(
      state.allocations,
      manualTarget,
      state.customCategories,
      state.customSubItems
    );

    const newAmount = rawVal === "" ? oldAmount : parseFloat(rawVal);
    if (Number.isNaN(newAmount) || newAmount < 0) {
      showToast(
        "Please enter a valid positive amount or leave empty to keep current",
        "danger"
      );
      return;
    }

    const targetName = getDynamicCategoryName(
      manualTarget,
      state.customCategories,
      state.customSubItems
    );

    if (rawVal === "" && !noteText) {
      showToast(
        `No change made for ${targetName} (Current: ${formatCurrency(
          oldAmount,
          state.currency
        )})`,
        "info"
      );
      return;
    }

    const updated = setFundAmountAll(
      state.allocations,
      state.customCategories,
      state.customSubItems,
      manualTarget,
      newAmount
    );

    const diff = newAmount - oldAmount;
    let defaultNote = "";
    if (rawVal === "") {
      defaultNote = `Note attached: ${formatCurrency(newAmount, state.currency)}`;
    } else if (diff === 0) {
      defaultNote = `Amount verified at ${formatCurrency(
        newAmount,
        state.currency
      )}`;
    } else if (diff > 0) {
      defaultNote = `Set to ${formatCurrency(
        newAmount,
        state.currency
      )} (+${formatCurrency(diff, state.currency)})`;
    } else {
      defaultNote = `Set to ${formatCurrency(
        newAmount,
        state.currency
      )} (${formatCurrency(diff, state.currency)})`;
    }

    const logEntry: TransferLogEntry = {
      id: Date.now(),
      type: "manual",
      target: manualTarget,
      targetName,
      oldAmount,
      newAmount,
      diff,
      amount: newAmount,
      currency: state.currency,
      note: noteText || defaultNote,
      date: new Date().toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setState((prev) =>
      withSyncedHistory({
        ...prev,
        allocations: updated.allocations,
        customCategories: updated.customCategories,
        customSubItems: updated.customSubItems,
        transferLogs: [logEntry, ...prev.transferLogs].slice(0, 25),
      })
    );

    setManualAmountInput("");
    setManualNoteInput("");
    if (rawVal !== "") {
      showToast(
        `${targetName} updated to ${formatCurrency(newAmount, state.currency)}!`,
        "success"
      );
    } else {
      showToast(`Note logged for ${targetName}!`, "success");
    }
  };

  const handleResetAllocations = () => {
    if (state.income <= 0) return;
    setState((prev) =>
      withSyncedHistory({
        ...prev,
        allocations: createDefaultAllocations(prev.income),
      })
    );
    showToast("Reset to standard 50/30/10/10 allocations!", "info");
  };

  const handleAddMainCategory = (
    name: string,
    color: string,
    amount: number
  ) => {
    const newCat: CustomCategory = {
      id: `custom_cat_${Date.now()}`,
      name,
      color,
      amount,
      subItems: [],
    };
    setState((prev) =>
      withSyncedHistory({
        ...prev,
        customCategories: [...prev.customCategories, newCat],
      })
    );
    showToast(`Added main category "${name}"!`, "success");
  };

  const handleDeleteMainCategory = (catId: string) => {
    setState((prev) =>
      withSyncedHistory({
        ...prev,
        customCategories: prev.customCategories.filter((c) => c.id !== catId),
      })
    );
    if (transferFrom === catId) setTransferFrom("needs");
    if (transferTo === catId) setTransferTo("ins");
    if (manualTarget === catId) setManualTarget("needs");
    showToast("Custom main category removed", "info");
  };

  const handleAddSubCategory = (
    parentId: MainCategoryKey | string,
    name: string,
    amount: number
  ) => {
    const newSub = {
      id: `custom_sub_${Date.now()}`,
      name,
      amount,
    };

    if (
      parentId === "needs" ||
      parentId === "growth" ||
      parentId === "lifestyle" ||
      parentId === "protection"
    ) {
      setState((prev) =>
        withSyncedHistory({
          ...prev,
          customSubItems: {
            ...prev.customSubItems,
            [parentId]: [...prev.customSubItems[parentId], newSub],
          },
        })
      );
    } else {
      setState((prev) =>
        withSyncedHistory({
          ...prev,
          customCategories: prev.customCategories.map((cat) =>
            cat.id === parentId
              ? { ...cat, subItems: [...cat.subItems, newSub] }
              : cat
          ),
        })
      );
    }
    showToast(`Added sub-category "${name}"!`, "success");
  };

  const handleDeleteSubCategory = (
    parentId: MainCategoryKey | string,
    subId: string
  ) => {
    if (
      parentId === "needs" ||
      parentId === "growth" ||
      parentId === "lifestyle" ||
      parentId === "protection"
    ) {
      setState((prev) =>
        withSyncedHistory({
          ...prev,
          customSubItems: {
            ...prev.customSubItems,
            [parentId]: prev.customSubItems[parentId].filter(
              (s) => s.id !== subId
            ),
          },
        })
      );
    } else {
      setState((prev) =>
        withSyncedHistory({
          ...prev,
          customCategories: prev.customCategories.map((cat) =>
            cat.id === parentId
              ? {
                  ...cat,
                  subItems: cat.subItems.filter((s) => s.id !== subId),
                }
              : cat
          ),
        })
      );
    }
    if (transferFrom === subId) setTransferFrom("needs");
    if (transferTo === subId) setTransferTo("ins");
    if (manualTarget === subId) setManualTarget("needs");
    showToast("Sub-category removed", "info");
  };

  const handleClearNotes = () => {
    if (state.transferLogs.length === 0) {
      showToast("Transfer log is already empty", "info");
      return;
    }
    setState((prev) =>
      withSyncedHistory({
        ...prev,
        transferLogs: [],
      })
    );
    showToast("Transfer history & notes cleared for this calculation", "danger");
  };

  const handleLoadHistoryRecord = (record: CalculationRecord) => {
    setIncomeInput(String(record.income));
    setState((prev) => ({
      ...prev,
      activeCalculationId: record.id,
      income: record.income,
      currency: record.currency || prev.currency,
      cashInHand:
        record.cashInHand !== undefined
          ? Number(record.cashInHand)
          : prev.cashInHand,
      allocations: normalizeAllocations(record.allocations, record.income),
      customCategories: Array.isArray(record.customCategories)
        ? JSON.parse(JSON.stringify(record.customCategories))
        : [],
      customSubItems: normalizeCustomSubItems(record.customSubItems),
      transferLogs: Array.isArray(record.transferLogs)
        ? JSON.parse(JSON.stringify(record.transferLogs))
        : [],
    }));
    const notesCount = record.transferLogs?.length || 0;
    showToast(
      `Loaded calculation & ${notesCount} ${
        notesCount === 1 ? "note" : "notes"
      } for ${formatCurrency(record.income, record.currency)}`,
      "info"
    );
  };

  const handleDeleteHistoryItem = (id: number) => {
    setState((prev) => ({
      ...prev,
      activeCalculationId:
        prev.activeCalculationId === id ? null : prev.activeCalculationId,
      history: prev.history.filter((h) => h.id !== id),
    }));
    showToast("Record removed from history", "info");
  };

  const handleClearHistory = () => {
    if (state.history.length === 0) {
      showToast("History is already empty", "info");
      return;
    }
    setState((prev) => ({
      ...prev,
      activeCalculationId: null,
      history: [],
    }));
    showToast("Calculation history cleared", "danger");
  };

  const handleDeleteAllData = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setState(getInitialState());
      setIncomeInput("");
      setCalcLabelInput("");
      setShowDeleteModal(false);
      showToast("All LocalStorage data deleted successfully!", "danger");
    } catch {
      showToast("Error deleting stored data", "danger");
    }
  };

  // --- Reminders Handlers ---
  const handleRequestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Browser notifications are not supported on this device", "info");
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === "granted") {
      showToast("Browser reminder notifications enabled!", "success");
    } else {
      showToast("Browser notifications were not granted", "info");
    }
  };

  const handleAddReminder = (
    rem: Omit<FinanceReminder, "id" | "completed" | "createdAt">
  ) => {
    const newRem: FinanceReminder = {
      ...rem,
      id: Date.now(),
      completed: false,
      createdAt: new Date().toLocaleString(),
    };
    setState((prev) => ({
      ...prev,
      reminders: [newRem, ...prev.reminders],
    }));
    showToast(`Reminder "${rem.title}" scheduled!`, "success");
  };

  const handleToggleReminder = (id: number) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) => {
        if (r.id !== id) return r;
        if (r.repeat === "monthly" && !r.completed) {
          const nextDate = new Date(r.dueDateTime);
          if (!Number.isNaN(nextDate.getTime())) {
            nextDate.setMonth(nextDate.getMonth() + 1);
            const pad = (n: number) => String(n).padStart(2, "0");
            const nextStr = `${nextDate.getFullYear()}-${pad(
              nextDate.getMonth() + 1
            )}-${pad(nextDate.getDate())}T${pad(nextDate.getHours())}:${pad(
              nextDate.getMinutes()
            )}`;
            return { ...r, dueDateTime: nextStr, notified: false };
          }
        }
        return { ...r, completed: !r.completed };
      }),
    }));
    showToast("Reminder status updated", "info");
  };

  const handleDeleteReminder = (id: number) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
    showToast("Reminder deleted", "info");
  };

  // --- Computed Values ---
  const symbol = CURRENCIES[state.currency]?.symbol || "₹";
  const selectGroups = getFundSelectGroups(
    state.customCategories,
    state.customSubItems
  );

  const alloc = state.allocations;
  const needs = alloc
    ? getFundAmount(alloc, "needs", state.customCategories, state.customSubItems)
    : 0;
  const growth = alloc
    ? getFundAmount(
        alloc,
        "growth",
        state.customCategories,
        state.customSubItems
      )
    : 0;
  const lifestyle = alloc
    ? getFundAmount(
        alloc,
        "lifestyle",
        state.customCategories,
        state.customSubItems
      )
    : 0;
  const protection = alloc
    ? getFundAmount(
        alloc,
        "protection",
        state.customCategories,
        state.customSubItems
      )
    : 0;
  const customTotal = state.customCategories.reduce(
    (s, c) => s + getCustomCategoryTotal(c),
    0
  );

  const totalAllocated = needs + growth + lifestyle + protection + customTotal;
  const totalPct = state.income > 0 ? (totalAllocated / state.income) * 100 : 0;

  const chartSlices: ChartSlice[] = [
    { id: "needs", label: "Needs", value: needs, color: "#3b82f6" },
    { id: "growth", label: "Growth", value: growth, color: "#10b981" },
    { id: "lifestyle", label: "Lifestyle", value: lifestyle, color: "#f59e0b" },
    {
      id: "protection",
      label: "Protection",
      value: protection,
      color: "#ec4899",
    },
    ...state.customCategories.map((c) => ({
      id: c.id,
      label: c.name,
      value: getCustomCategoryTotal(c),
      color: c.color || "#8b5cf6",
    })),
  ];

  const barSum = Math.max(0.0001, totalAllocated);

  const dueReminders = state.reminders.filter((r) => {
    const st = getReminderStatus(r);
    return st === "overdue" || st === "due_today";
  });

  const transferFromBalance = getFundAmount(
    alloc,
    transferFrom,
    state.customCategories,
    state.customSubItems
  );
  const transferToBalance = getFundAmount(
    alloc,
    transferTo,
    state.customCategories,
    state.customSubItems
  );
  const manualCurrentBalance = getFundAmount(
    alloc,
    manualTarget,
    state.customCategories,
    state.customSubItems
  );

  return (
    <main className="mx-auto w-full max-w-[960px] px-4 py-8 flex flex-col gap-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 p-3.5 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
              NK Finance Planner
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 font-medium">
              50 / 30 / 10 / 10 Smart Budget & Custom Categories
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => generatePdfReport(state, showToast)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition"
          >
            <FileDown className="w-4 h-4" /> Download PDF
          </button>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold shadow-lg shadow-red-500/20 hover:-translate-y-0.5 transition"
          >
            <Trash2 className="w-4 h-4" /> Delete Data
          </button>
        </div>
      </header>

      {/* Active Due/Overdue Reminder Banner */}
      {dueReminders.length > 0 && (
        <div className="glass-card p-4 border-amber-400/40 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BellRing className="w-5 h-5 text-amber-400 animate-pulse flex-shrink-0" />
            <div>
              <p className="text-sm font-bold text-amber-200">
                You have {dueReminders.length} due/overdue finance{" "}
                {dueReminders.length === 1 ? "reminder" : "reminders"}:
              </p>
              <p className="text-xs text-amber-300/90">
                {dueReminders.map((r) => r.title).join(" • ")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Input & Currency Card */}
      <section className="glass-card p-6 bg-gradient-to-br from-slate-800/90 to-slate-900/80">
        <form
          onSubmit={handleCalculate}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4 flex flex-col gap-1.5">
            <label
              htmlFor="income-input"
              className="text-xs font-semibold text-slate-400"
            >
              Monthly Income
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-lg font-bold text-cyan-400">
                {symbol}
              </span>
              <input
                id="income-input"
                type="number"
                value={incomeInput}
                onChange={(e) => setIncomeInput(e.target.value)}
                placeholder="e.g. 50000"
                min="0"
                step="any"
                className="w-full pl-9 pr-4 py-3 rounded-xl bg-slate-950/70 border border-white/15 text-base font-semibold text-white outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/25"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label
              htmlFor="calc-label-input"
              className="text-xs font-semibold text-slate-400"
            >
              Calculation Label (Optional)
            </label>
            <input
              id="calc-label-input"
              type="text"
              value={calcLabelInput}
              onChange={(e) => setCalcLabelInput(e.target.value)}
              placeholder="e.g. Nov Salary"
              maxLength={40}
              className="w-full px-3.5 py-3 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-2 flex flex-col gap-1.5">
            <label
              htmlFor="currency-select"
              className="text-xs font-semibold text-slate-400"
            >
              Currency
            </label>
            <select
              id="currency-select"
              value={state.currency}
              onChange={(e) =>
                handleCurrencyChange(e.target.value as CurrencyCode)
              }
              className="w-full px-3.5 py-3 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500 cursor-pointer"
            >
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                <option key={code} value={code} className="bg-slate-900">
                  {CURRENCIES[code].label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2.5">
            <button
              type="submit"
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition"
            >
              <Calculator className="w-4 h-4" /> Calculate
            </button>
            <button
              type="button"
              onClick={handleResetInput}
              title="Reset current inputs"
              className="flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-semibold text-white transition"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>
        </form>
      </section>

      {/* Dynamic Results Section */}
      {state.income > 0 && alloc && (
        <section className="flex flex-col gap-6">
          {/* Summary Banner */}
          <div className="glass-card p-6 bg-gradient-to-r from-indigo-500/15 to-cyan-500/15 border-indigo-400/30 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Monthly Income
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                {formatCurrency(state.income, state.currency)}
              </h2>
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Allocated
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-cyan-400 mt-1">
                {formatCurrency(totalAllocated, state.currency)}
              </h2>
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Separate Cash in Hand
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-emerald-400 mt-1">
                {formatCurrency(state.cashInHand, state.currency)}
              </h2>
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Allocation Status
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-cyan-400 mt-1">
                {totalPct.toFixed(1)}% Allocated
              </h2>
            </div>
          </div>

          {/* Progress Bar + Interactive Dashboard Chart */}
          <div className="glass-card p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-white">
                Budget Allocation Overview
              </h3>
              <span className="text-xs font-bold text-emerald-400 bg-emerald-500/15 px-3 py-1 rounded-full">
                {totalPct.toFixed(1)}% Budgeted
              </span>
            </div>

            <div className="flex h-3.5 w-full bg-slate-950/70 rounded-full overflow-hidden gap-0.5">
              {chartSlices.map((slice) => (
                <div
                  key={slice.id}
                  title={`${slice.label}: ${formatCurrency(
                    slice.value,
                    state.currency
                  )}`}
                  style={{
                    width: `${(slice.value / barSum) * 100}%`,
                    backgroundColor: slice.color,
                  }}
                  className="h-full transition-all duration-500"
                />
              ))}
            </div>

            <DashboardChart slices={chartSlices} currency={state.currency} />
          </div>

          {/* Separate Cash in Hand Card */}
          <div className="glass-card p-6 border-emerald-500/30 bg-gradient-to-br from-slate-800/90 to-emerald-950/20 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/30">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Separate Cash in Hand / Liquid Reserves
                  </h3>
                  <p className="text-xs text-slate-400">
                    Track physical cash, emergency stash, or unallocated funds outside monthly budget.
                  </p>
                </div>
              </div>
              <div className="px-4 py-2 rounded-xl bg-slate-950/60 border border-emerald-500/25 text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Current Cash
                </span>
                <span className="text-lg font-extrabold text-emerald-400">
                  {formatCurrency(state.cashInHand, state.currency)}
                </span>
              </div>
            </div>

            <form
              onSubmit={handleCashTransaction}
              className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
            >
              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  Action
                </label>
                <select
                  value={cashAction}
                  onChange={(e) =>
                    setCashAction(e.target.value as "set" | "add" | "deduct")
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-emerald-400"
                >
                  <option value="set" className="bg-slate-900">
                    Set Exact Amount
                  </option>
                  <option value="add" className="bg-slate-900">
                    Add Cash (+)
                  </option>
                  <option value="deduct" className="bg-slate-900">
                    Spend / Deduct (-)
                  </option>
                </select>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  Amount
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm font-bold text-cyan-400">
                    {symbol}
                  </span>
                  <input
                    type="number"
                    value={cashAmountInput}
                    onChange={(e) => setCashAmountInput(e.target.value)}
                    placeholder="e.g. 500"
                    min="0"
                    step="any"
                    required
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              <div className="md:col-span-4 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  Note / Source (Optional)
                </label>
                <input
                  type="text"
                  value={cashNoteInput}
                  onChange={(e) => setCashNoteInput(e.target.value)}
                  placeholder="e.g. ATM withdrawal or Petty cash"
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-medium text-white outline-none focus:border-emerald-400"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-white text-sm font-semibold shadow-lg shadow-emerald-500/25 hover:opacity-95 transition"
                >
                  Update Cash
                </button>
              </div>
            </form>
          </div>

          {/* Transfer Funds Card */}
          <div className="glass-card p-6 border-indigo-500/25 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
                  <ArrowRightLeft className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Move Funds Between Allocations & Sub-Tabs
                  </h3>
                  <p className="text-xs text-slate-400">
                    Transfer money between any main category or sub-category with calculation-specific notes.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetAllocations}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset to Default
              </button>
            </div>

            <form
              onSubmit={handleFundTransfer}
              className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
            >
              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5">
                  <ArrowUpFromLine className="w-3.5 h-3.5" /> Transfer From
                </label>
                <select
                  value={transferFrom}
                  onChange={(e) => setTransferFrom(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
                >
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
                <span className="text-xs font-semibold text-cyan-400">
                  Available: {formatCurrency(transferFromBalance, state.currency)}
                </span>
              </div>

              <div className="hidden md:flex md:col-span-1 justify-center pt-8 text-cyan-400">
                <ArrowRight className="w-5 h-5" />
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5">
                  <ArrowDownToLine className="w-3.5 h-3.5" /> Transfer To
                </label>
                <select
                  value={transferTo}
                  onChange={(e) => setTransferTo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
                >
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
                <span className="text-xs font-semibold text-cyan-400">
                  Current: {formatCurrency(transferToBalance, state.currency)}
                </span>
              </div>

              <div className="md:col-span-2 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" /> Amount
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm font-bold text-cyan-400">
                    {symbol}
                  </span>
                  <input
                    type="number"
                    value={transferAmountInput}
                    onChange={(e) => setTransferAmountInput(e.target.value)}
                    placeholder="e.g. 100"
                    min="0.01"
                    step="any"
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex gap-1.5">
                  {[0.25, 0.5, 1].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() =>
                        setTransferAmountInput(
                          String(
                            Math.max(
                              0,
                              Math.floor(transferFromBalance * pct * 100) / 100
                            )
                          )
                        )
                      }
                      className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-indigo-500/30 border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white transition"
                    >
                      {pct === 1 ? "Max" : `${pct * 100}%`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400 inline-flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5" /> Note / Purpose
                </label>
                <div className="flex flex-col sm:flex-row md:flex-col gap-2">
                  <input
                    type="text"
                    value={transferNoteInput}
                    onChange={(e) => setTransferNoteInput(e.target.value)}
                    placeholder="e.g. Medical insurance"
                    maxLength={120}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-medium text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/25 hover:opacity-95 transition"
                  >
                    <Send className="w-4 h-4" /> Move Money
                  </button>
                </div>
              </div>
            </form>

            {/* Isolated Transfer Notes & Audit Log */}
            <div className="pt-4 border-t border-white/10 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <History className="w-4 h-4 text-cyan-400" />
                  <h4>Transfer History & Notes (Active Calculation)</h4>
                </div>
                <button
                  type="button"
                  onClick={handleClearNotes}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/15 text-xs font-semibold transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear Log
                </button>
              </div>

              {state.transferLogs.length === 0 ? (
                <p className="text-center text-sm text-slate-500 italic py-4">
                  No fund transfers recorded for this calculation yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2 max-h-64 overflow-y-auto custom-scrollbar pr-1">
                  {state.transferLogs.map((entry) => {
                    const formattedAmt = formatCurrency(
                      entry.amount,
                      entry.currency || state.currency
                    );
                    return (
                      <div
                        key={entry.id}
                        className="px-4 py-3 rounded-xl bg-slate-950/60 border border-white/5 hover:border-indigo-500/30 transition flex flex-col gap-1"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                          {entry.type === "manual" ? (
                            <>
                              <span className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-500/25 text-cyan-300 border border-indigo-400/40">
                                Manual Set
                              </span>
                              <span className="text-white">
                                {entry.targetName}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
                              <span
                                className={`ml-auto font-extrabold ${
                                  (entry.diff ?? 0) >= 0
                                    ? "text-emerald-400"
                                    : "text-red-400"
                                }`}
                              >
                                {formattedAmt}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="text-white">
                                {entry.fromName}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
                              <span className="text-white">{entry.toName}</span>
                              <span className="ml-auto font-extrabold text-cyan-400">
                                {formattedAmt}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <p className="text-slate-400 italic flex items-center gap-1.5">
                            <StickyNote className="w-3 h-3 text-indigo-400" />
                            {entry.note}
                          </p>
                          <span className="text-slate-500 text-[11px]">
                            {entry.date}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Manual Allocation Editor */}
          <div className="glass-card p-6 border-cyan-500/25 flex flex-col gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center text-white shadow-lg shadow-cyan-500/30">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  Manual Allocation Editor
                </h3>
                <p className="text-xs text-slate-400">
                  Directly set the exact amount in any tab or sub-tab (Amount and Note are both optional).
                </p>
              </div>
            </div>

            <form
              onSubmit={handleManualAllocation}
              className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
            >
              <div className="md:col-span-4 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  Select Tab / Sub-Tab
                </label>
                <select
                  value={manualTarget}
                  onChange={(e) => setManualTarget(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-cyan-400"
                >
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
                <span className="text-xs font-semibold text-cyan-400">
                  Current:{" "}
                  {formatCurrency(manualCurrentBalance, state.currency)}
                </span>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  Set Amount (Optional)
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-sm font-bold text-cyan-400">
                    {symbol}
                  </span>
                  <input
                    type="number"
                    value={manualAmountInput}
                    onChange={(e) => setManualAmountInput(e.target.value)}
                    placeholder="Keep current or enter"
                    min="0"
                    step="any"
                    className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  Reason / Note (Optional)
                </label>
                <input
                  type="text"
                  value={manualNoteInput}
                  onChange={(e) => setManualNoteInput(e.target.value)}
                  placeholder="e.g. Fixed rent increase"
                  maxLength={120}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-medium text-white outline-none focus:border-cyan-400"
                />
              </div>

              <div className="md:col-span-2 md:pt-6">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-cyan-500/25 hover:opacity-95 transition"
                >
                  <Check className="w-4 h-4" /> Set Amount
                </button>
              </div>
            </form>
          </div>

          {/* Custom Main & Sub-Category Builder */}
          <CategoryManagerCard
            currency={state.currency}
            customCategories={state.customCategories}
            onAddMainCategory={handleAddMainCategory}
            onAddSubCategory={handleAddSubCategory}
          />

          {/* Breakdown Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Needs Card */}
            <div className="glass-card p-6 relative overflow-hidden border-l-4 border-l-blue-500 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                    <Home className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Needs</h3>
                    <span className="text-xs font-semibold text-slate-400">
                      {((needs / state.income) * 100).toFixed(1)}% of Income
                    </span>
                  </div>
                </div>
                <span className="text-xl font-extrabold text-white">
                  {formatCurrency(needs, state.currency)}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Essential expenses like travel, medical, rent, and utilities.
              </p>
              <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Plane className="w-4 h-4 text-slate-400" /> Travel
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.travel, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Stethoscope className="w-4 h-4 text-slate-400" /> Medical
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.medical, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <ShoppingBasket className="w-4 h-4 text-slate-400" /> Other Needs
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.other_needs, state.currency)}
                  </span>
                </div>
                {state.customSubItems.needs.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm"
                  >
                    <span className="flex items-center gap-2 text-blue-200">
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />{" "}
                      {sub.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">
                        {formatCurrency(sub.amount, state.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubCategory("needs", sub.id)}
                        title="Remove custom sub-category"
                        className="text-slate-400 hover:text-red-400 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Growth Card */}
            <div className="glass-card p-6 relative overflow-hidden border-l-4 border-l-emerald-500 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Growth</h3>
                    <span className="text-xs font-semibold text-slate-400">
                      {((growth / state.income) * 100).toFixed(1)}% of Income
                    </span>
                  </div>
                </div>
                <span className="text-xl font-extrabold text-white">
                  {formatCurrency(growth, state.currency)}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Building wealth, personal development, and future security.
              </p>
              <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <PiggyBank className="w-4 h-4 text-slate-400" /> Emergency Fund
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.ef, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Sprout className="w-4 h-4 text-slate-400" /> Investments
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.in, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <GraduationCap className="w-4 h-4 text-slate-400" /> Learning & Skills
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.learn, state.currency)}
                  </span>
                </div>
                {state.customSubItems.growth.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm"
                  >
                    <span className="flex items-center gap-2 text-emerald-200">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />{" "}
                      {sub.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">
                        {formatCurrency(sub.amount, state.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteSubCategory("growth", sub.id)
                        }
                        title="Remove custom sub-category"
                        className="text-slate-400 hover:text-red-400 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Lifestyle Card */}
            <div className="glass-card p-6 relative overflow-hidden border-l-4 border-l-amber-500 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Utensils className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Lifestyle</h3>
                    <span className="text-xs font-semibold text-slate-400">
                      {((lifestyle / state.income) * 100).toFixed(1)}% of Income
                    </span>
                  </div>
                </div>
                <span className="text-xl font-extrabold text-white">
                  {formatCurrency(lifestyle, state.currency)}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Dining out, clothes, grooming, hobbies, and personal enjoyment.
              </p>
              <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Shirt className="w-4 h-4 text-slate-400" /> Clothes
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.clothes, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Scissors className="w-4 h-4 text-slate-400" /> Grooming
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.grooming, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <Sparkles className="w-4 h-4 text-slate-400" /> Other Lifestyle
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.other_ls, state.currency)}
                  </span>
                </div>
                {state.customSubItems.lifestyle.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-sm"
                  >
                    <span className="flex items-center gap-2 text-amber-200">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />{" "}
                      {sub.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">
                        {formatCurrency(sub.amount, state.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteSubCategory("lifestyle", sub.id)
                        }
                        title="Remove custom sub-category"
                        className="text-slate-400 hover:text-red-400 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Protection Card */}
            <div className="glass-card p-6 relative overflow-hidden border-l-4 border-l-pink-500 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-pink-500/20 text-pink-400 flex items-center justify-center">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Protection</h3>
                    <span className="text-xs font-semibold text-slate-400">
                      {((protection / state.income) * 100).toFixed(1)}% of Income
                    </span>
                  </div>
                </div>
                <span className="text-xl font-extrabold text-white">
                  {formatCurrency(protection, state.currency)}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Securing assets and managing debt obligations.
              </p>
              <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <HeartPulse className="w-4 h-4 text-slate-400" /> Insurance
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.ins, state.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm">
                  <span className="flex items-center gap-2 text-slate-200">
                    <CreditCard className="w-4 h-4 text-slate-400" /> Debt Repayment
                  </span>
                  <span className="font-bold text-white">
                    {formatCurrency(alloc.debt, state.currency)}
                  </span>
                </div>
                {state.customSubItems.protection.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-pink-500/10 border border-pink-500/20 text-sm"
                  >
                    <span className="flex items-center gap-2 text-pink-200">
                      <Sparkles className="w-3.5 h-3.5 text-pink-400" />{" "}
                      {sub.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">
                        {formatCurrency(sub.amount, state.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteSubCategory("protection", sub.id)
                        }
                        title="Remove custom sub-category"
                        className="text-slate-400 hover:text-red-400 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Custom Main Category Cards */}
            {state.customCategories.map((cat) => {
              const catTotal = getCustomCategoryTotal(cat);
              return (
                <div
                  key={cat.id}
                  style={{ borderLeftColor: cat.color || "#8b5cf6" }}
                  className="glass-card p-6 relative overflow-hidden border-l-4 flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                        style={{
                          backgroundColor: `${cat.color || "#8b5cf6"}33`,
                          color: cat.color || "#8b5cf6",
                        }}
                      >
                        <FolderKanban className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-white">
                            {cat.name}
                          </h3>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                            Custom
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-slate-400">
                          {((catTotal / state.income) * 100).toFixed(1)}% of Income
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-extrabold text-white">
                        {formatCurrency(catTotal, state.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteMainCategory(cat.id)}
                        title="Delete custom main category"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {cat.subItems.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Custom main fund. Add sub-categories above or transfer funds directly.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
                      {cat.subItems.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/45 text-sm"
                        >
                          <span className="flex items-center gap-2 text-slate-200">
                            <Sparkles
                              className="w-3.5 h-3.5"
                              style={{ color: cat.color || "#8b5cf6" }}
                            />
                            {sub.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">
                              {formatCurrency(sub.amount, state.currency)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteSubCategory(cat.id, sub.id)
                              }
                              title="Remove sub-category"
                              className="text-slate-400 hover:text-red-400 transition"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Custom Finance Reminders & Notifications */}
      <RemindersPanel
        reminders={state.reminders}
        currency={state.currency}
        customCategories={state.customCategories}
        customSubItems={state.customSubItems}
        notificationPermission={notificationPermission}
        onRequestNotificationPermission={handleRequestNotificationPermission}
        onAddReminder={handleAddReminder}
        onToggleReminder={handleToggleReminder}
        onDeleteReminder={handleDeleteReminder}
      />

      {/* Saved Calculations History */}
      <section className="glass-card p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-white">
            <History className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-bold">Saved Calculations</h3>
          </div>
          <button
            type="button"
            onClick={handleClearHistory}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/15 text-xs font-semibold transition"
          >
            <Eraser className="w-3.5 h-3.5" /> Clear History
          </button>
        </div>

        {state.history.length === 0 ? (
          <p className="text-center text-sm text-slate-500 italic py-6">
            No saved calculations found in LocalStorage. Enter an income above to get started!
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {state.history.map((record) => {
              const isActive = state.activeCalculationId === record.id;
              const notesCount = record.transferLogs?.length || 0;
              const formattedAmt = formatCurrency(
                record.income,
                record.currency || state.currency
              );

              return (
                <div
                  key={record.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-xl border transition ${
                    isActive
                      ? "bg-indigo-500/15 border-indigo-400/60"
                      : "bg-slate-950/50 border-white/10 hover:bg-slate-950/80"
                  }`}
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {record.label && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white/10 text-white">
                          {record.label}
                        </span>
                      )}
                      <span className="text-base font-bold text-white">
                        {formattedAmt} / month
                      </span>
                      {isActive && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/40">
                          Active
                        </span>
                      )}
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 inline-flex items-center gap-1">
                        <StickyNote className="w-3 h-3" /> {notesCount}{" "}
                        {notesCount === 1 ? "note" : "notes"}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{record.date}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleLoadHistoryRecord(record)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white transition"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" /> Load
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteHistoryItem(record.id)}
                      title="Delete record"
                      className="p-2 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/15 transition"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Delete All Data Modal */}
      {showDeleteModal && (
        <div
          onClick={() => setShowDeleteModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-800 border border-white/15 rounded-2xl p-7 max-w-md w-full text-center shadow-2xl flex flex-col items-center gap-3"
          >
            <AlertTriangle className="w-11 h-11 text-red-400" />
            <h3 className="text-xl font-bold text-white">Delete Stored Data?</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              This action will permanently delete all saved income calculations,
              custom categories, reminders, and notes from your browser&apos;s{" "}
              <strong>LocalStorage</strong>. This cannot be undone.
            </p>
            <div className="flex gap-3 w-full mt-3">
              <button
                type="button"
                onClick={handleDeleteAllData}
                className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition"
              >
                Yes, Delete All Data
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-3 rounded-xl bg-slate-800 border border-white/10 shadow-2xl text-sm font-medium text-white border-l-4 ${
              toast.type === "success"
                ? "border-l-emerald-500"
                : toast.type === "danger"
                ? "border-l-red-500"
                : "border-l-cyan-500"
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </main>
  );
}
