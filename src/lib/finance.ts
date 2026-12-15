import {
  Allocations,
  AppState,
  CurrencyCode,
  CustomCategory,
  CustomSubItemsMap,
  FinanceReminder,
  FundKey,
  MainCategoryKey,
} from "@/types/finance";

export const STORAGE_KEY = "finance_planner_data_v1";

export const CURRENCIES: Record<
  CurrencyCode,
  { symbol: string; locale: string; label: string }
> = {
  INR: { symbol: "₹", locale: "en-IN", label: "INR (₹)" },
  USD: { symbol: "$", locale: "en-US", label: "USD ($)" },
  EUR: { symbol: "€", locale: "de-DE", label: "EUR (€)" },
  GBP: { symbol: "£", locale: "en-GB", label: "GBP (£)" },
};

export const CATEGORY_COLOR_PRESETS = [
  { label: "Violet", hex: "#8b5cf6" },
  { label: "Cyan", hex: "#06b6d4" },
  { label: "Rose", hex: "#f43f5e" },
  { label: "Teal", hex: "#14b8a6" },
  { label: "Orange", hex: "#f97316" },
  { label: "Indigo", hex: "#6366f1" },
];

export const ALLOCATION_NAMES: Record<string, string> = {
  needs: "Needs (Total)",
  lifestyle: "Lifestyle (Total)",
  growth: "Growth (Total)",
  protection: "Protection (Total)",
  travel: "Travel",
  medical: "Medical",
  other_needs: "Other Needs",
  ef: "Emergency Fund",
  in: "Investments",
  learn: "Learning & Skills",
  clothes: "Clothes",
  grooming: "Grooming",
  other_ls: "Other Lifestyle",
  ins: "Insurance",
  debt: "Debt Repayment",
  general: "General Finance",
};

export function createEmptyCustomSubItems(): CustomSubItemsMap {
  return {
    needs: [],
    growth: [],
    lifestyle: [],
    protection: [],
  };
}

export function normalizeCustomSubItems(
  raw?: Partial<CustomSubItemsMap> | null
): CustomSubItemsMap {
  return {
    needs: Array.isArray(raw?.needs) ? raw.needs : [],
    growth: Array.isArray(raw?.growth) ? raw.growth : [],
    lifestyle: Array.isArray(raw?.lifestyle) ? raw.lifestyle : [],
    protection: Array.isArray(raw?.protection) ? raw.protection : [],
  };
}

export function getFundSelectGroups(
  customCategories: CustomCategory[],
  customSubItems: CustomSubItemsMap
): { label: string; options: { value: FundKey; label: string }[] }[] {
  const groups: {
    label: string;
    options: { value: FundKey; label: string }[];
  }[] = [
    {
      label: "Main Categories (Totals)",
      options: [
        { value: "needs", label: "Needs (Total)" },
        { value: "growth", label: "Growth (Total)" },
        { value: "lifestyle", label: "Lifestyle (Total)" },
        { value: "protection", label: "Protection (Total)" },
        ...customCategories.map((cat) => ({
          value: cat.id,
          label: `${cat.name} (Custom Main)`,
        })),
      ],
    },
    {
      label: "Needs Sub-Tabs",
      options: [
        { value: "travel", label: "Travel" },
        { value: "medical", label: "Medical" },
        { value: "other_needs", label: "Other Needs" },
        ...customSubItems.needs.map((sub) => ({
          value: sub.id,
          label: `${sub.name} (Custom)`,
        })),
      ],
    },
    {
      label: "Growth Sub-Funds",
      options: [
        { value: "ef", label: "Emergency Fund" },
        { value: "in", label: "Investments" },
        { value: "learn", label: "Learning & Skills" },
        ...customSubItems.growth.map((sub) => ({
          value: sub.id,
          label: `${sub.name} (Custom)`,
        })),
      ],
    },
    {
      label: "Lifestyle Sub-Tabs",
      options: [
        { value: "clothes", label: "Clothes" },
        { value: "grooming", label: "Grooming" },
        { value: "other_ls", label: "Other Lifestyle" },
        ...customSubItems.lifestyle.map((sub) => ({
          value: sub.id,
          label: `${sub.name} (Custom)`,
        })),
      ],
    },
    {
      label: "Protection Sub-Funds",
      options: [
        { value: "ins", label: "Insurance" },
        { value: "debt", label: "Debt Repayment" },
        ...customSubItems.protection.map((sub) => ({
          value: sub.id,
          label: `${sub.name} (Custom)`,
        })),
      ],
    },
  ];

  customCategories.forEach((cat) => {
    if (cat.subItems.length > 0) {
      groups.push({
        label: `${cat.name} Sub-Tabs`,
        options: cat.subItems.map((sub) => ({
          value: sub.id,
          label: sub.name,
        })),
      });
    }
  });

  return groups;
}

export function getDynamicCategoryName(
  key: string,
  customCategories: CustomCategory[],
  customSubItems: CustomSubItemsMap
): string {
  if (ALLOCATION_NAMES[key]) return ALLOCATION_NAMES[key];

  for (const cat of customCategories) {
    if (cat.id === key) return cat.name;
    const sub = cat.subItems.find((s) => s.id === key);
    if (sub) return sub.name;
  }

  const mainKeys: MainCategoryKey[] = [
    "needs",
    "growth",
    "lifestyle",
    "protection",
  ];
  for (const mk of mainKeys) {
    const sub = customSubItems[mk].find((s) => s.id === key);
    if (sub) return sub.name;
  }

  return key;
}

export function formatCurrency(
  amount: number,
  currencyCode: CurrencyCode = "INR"
): string {
  const config = CURRENCIES[currencyCode] || CURRENCIES.INR;
  try {
    return new Intl.NumberFormat(config.locale, {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${config.symbol}${Number(amount).toFixed(2)}`;
  }
}

export function createDefaultAllocations(income: number): Allocations {
  return {
    travel: income * 0.15,
    medical: income * 0.15,
    other_needs: income * 0.2,
    ef: income * 0.1,
    in: income * 0.1,
    learn: income * 0.1,
    clothes: income * 0.04,
    grooming: income * 0.03,
    other_ls: income * 0.03,
    ins: income * 0.05,
    debt: income * 0.05,
  };
}

export function normalizeAllocations(
  raw: Record<string, number> | Allocations | null | undefined,
  income: number
): Allocations {
  if (!raw) return createDefaultAllocations(income);
  const rec = raw as Record<string, number>;

  let travel = rec.travel;
  let medical = rec.medical;
  let other_needs = rec.other_needs;
  if (
    travel === undefined ||
    medical === undefined ||
    other_needs === undefined
  ) {
    const needsTotal = rec.needs !== undefined ? rec.needs : income * 0.5;
    travel = needsTotal * 0.3;
    medical = needsTotal * 0.3;
    other_needs = needsTotal * 0.4;
  }

  let clothes = rec.clothes;
  let grooming = rec.grooming;
  let other_ls = rec.other_ls;
  if (
    clothes === undefined ||
    grooming === undefined ||
    other_ls === undefined
  ) {
    const lsTotal = rec.lifestyle !== undefined ? rec.lifestyle : income * 0.1;
    clothes = lsTotal * 0.4;
    grooming = lsTotal * 0.3;
    other_ls = lsTotal * 0.3;
  }

  let ef = rec.ef;
  let inVal = rec.in;
  let learn = rec.learn;
  if (ef === undefined || inVal === undefined || learn === undefined) {
    const growth = rec.growth !== undefined ? rec.growth : income * 0.3;
    ef = growth / 3;
    inVal = growth / 3;
    learn = growth / 3;
  }

  let ins = rec.ins;
  let debt = rec.debt;
  if (ins === undefined || debt === undefined) {
    const prot = rec.protection !== undefined ? rec.protection : income * 0.1;
    ins = prot / 2;
    debt = prot / 2;
  }

  return {
    travel: Number(travel) || 0,
    medical: Number(medical) || 0,
    other_needs: Number(other_needs) || 0,
    ef: Number(ef) || 0,
    in: Number(inVal) || 0,
    learn: Number(learn) || 0,
    clothes: Number(clothes) || 0,
    grooming: Number(grooming) || 0,
    other_ls: Number(other_ls) || 0,
    ins: Number(ins) || 0,
    debt: Number(debt) || 0,
  };
}

export function getCustomCategoryTotal(cat: CustomCategory): number {
  if (cat.subItems.length > 0) {
    return cat.subItems.reduce((sum, s) => sum + (s.amount || 0), 0);
  }
  return cat.amount || 0;
}

export function getFundAmount(
  allocations: Allocations | null,
  key: FundKey,
  customCategories: CustomCategory[] = [],
  customSubItems: CustomSubItemsMap = createEmptyCustomSubItems()
): number {
  if (!allocations) return 0;

  if (key === "needs") {
    const customSum = customSubItems.needs.reduce(
      (s, i) => s + (i.amount || 0),
      0
    );
    return (
      (allocations.travel || 0) +
      (allocations.medical || 0) +
      (allocations.other_needs || 0) +
      customSum
    );
  }
  if (key === "growth") {
    const customSum = customSubItems.growth.reduce(
      (s, i) => s + (i.amount || 0),
      0
    );
    return (
      (allocations.ef || 0) +
      (allocations.in || 0) +
      (allocations.learn || 0) +
      customSum
    );
  }
  if (key === "lifestyle") {
    const customSum = customSubItems.lifestyle.reduce(
      (s, i) => s + (i.amount || 0),
      0
    );
    return (
      (allocations.clothes || 0) +
      (allocations.grooming || 0) +
      (allocations.other_ls || 0) +
      customSum
    );
  }
  if (key === "protection") {
    const customSum = customSubItems.protection.reduce(
      (s, i) => s + (i.amount || 0),
      0
    );
    return (allocations.ins || 0) + (allocations.debt || 0) + customSum;
  }

  // Built-in sub-fund
  if (key in allocations) {
    return allocations[key as keyof Allocations] ?? 0;
  }

  // Custom sub-items inside built-in main categories
  const mainKeys: MainCategoryKey[] = [
    "needs",
    "growth",
    "lifestyle",
    "protection",
  ];
  for (const mk of mainKeys) {
    const found = customSubItems[mk].find((s) => s.id === key);
    if (found) return found.amount || 0;
  }

  // Custom main category or its sub-items
  for (const cat of customCategories) {
    if (cat.id === key) return getCustomCategoryTotal(cat);
    const sub = cat.subItems.find((s) => s.id === key);
    if (sub) return sub.amount || 0;
  }

  return 0;
}

export function setFundAmountAll(
  allocations: Allocations,
  customCategories: CustomCategory[],
  customSubItems: CustomSubItemsMap,
  key: FundKey,
  rawAmount: number
): {
  allocations: Allocations;
  customCategories: CustomCategory[];
  customSubItems: CustomSubItemsMap;
} {
  const nextAlloc: Allocations = { ...allocations };
  const nextCustomCats = customCategories.map((c) => ({
    ...c,
    subItems: c.subItems.map((s) => ({ ...s })),
  }));
  const nextCustomSubs: CustomSubItemsMap = {
    needs: customSubItems.needs.map((s) => ({ ...s })),
    growth: customSubItems.growth.map((s) => ({ ...s })),
    lifestyle: customSubItems.lifestyle.map((s) => ({ ...s })),
    protection: customSubItems.protection.map((s) => ({ ...s })),
  };

  const amount = Math.max(0, rawAmount);

  if (key === "needs") {
    const currentTotal = getFundAmount(
      nextAlloc,
      "needs",
      nextCustomCats,
      nextCustomSubs
    );
    if (currentTotal > 0) {
      const ratio = amount / currentTotal;
      nextAlloc.travel *= ratio;
      nextAlloc.medical *= ratio;
      nextAlloc.other_needs *= ratio;
      nextCustomSubs.needs.forEach((s) => (s.amount *= ratio));
    } else {
      nextAlloc.travel = amount * 0.3;
      nextAlloc.medical = amount * 0.3;
      nextAlloc.other_needs = amount * 0.4;
    }
  } else if (key === "growth") {
    const currentTotal = getFundAmount(
      nextAlloc,
      "growth",
      nextCustomCats,
      nextCustomSubs
    );
    if (currentTotal > 0) {
      const ratio = amount / currentTotal;
      nextAlloc.ef *= ratio;
      nextAlloc.in *= ratio;
      nextAlloc.learn *= ratio;
      nextCustomSubs.growth.forEach((s) => (s.amount *= ratio));
    } else {
      const part = amount / 3;
      nextAlloc.ef = part;
      nextAlloc.in = part;
      nextAlloc.learn = part;
    }
  } else if (key === "lifestyle") {
    const currentTotal = getFundAmount(
      nextAlloc,
      "lifestyle",
      nextCustomCats,
      nextCustomSubs
    );
    if (currentTotal > 0) {
      const ratio = amount / currentTotal;
      nextAlloc.clothes *= ratio;
      nextAlloc.grooming *= ratio;
      nextAlloc.other_ls *= ratio;
      nextCustomSubs.lifestyle.forEach((s) => (s.amount *= ratio));
    } else {
      nextAlloc.clothes = amount * 0.4;
      nextAlloc.grooming = amount * 0.3;
      nextAlloc.other_ls = amount * 0.3;
    }
  } else if (key === "protection") {
    const currentTotal = getFundAmount(
      nextAlloc,
      "protection",
      nextCustomCats,
      nextCustomSubs
    );
    if (currentTotal > 0) {
      const ratio = amount / currentTotal;
      nextAlloc.ins *= ratio;
      nextAlloc.debt *= ratio;
      nextCustomSubs.protection.forEach((s) => (s.amount *= ratio));
    } else {
      const part = amount / 2;
      nextAlloc.ins = part;
      nextAlloc.debt = part;
    }
  } else if (key in nextAlloc) {
    nextAlloc[key as keyof Allocations] = amount;
  } else {
    let updated = false;
    const mainKeys: MainCategoryKey[] = [
      "needs",
      "growth",
      "lifestyle",
      "protection",
    ];
    for (const mk of mainKeys) {
      const sub = nextCustomSubs[mk].find((s) => s.id === key);
      if (sub) {
        sub.amount = amount;
        updated = true;
        break;
      }
    }

    if (!updated) {
      for (const cat of nextCustomCats) {
        if (cat.id === key) {
          if (cat.subItems.length > 0) {
            const curTotal = getCustomCategoryTotal(cat);
            if (curTotal > 0) {
              const ratio = amount / curTotal;
              cat.subItems.forEach((s) => (s.amount *= ratio));
            } else {
              const part = amount / cat.subItems.length;
              cat.subItems.forEach((s) => (s.amount = part));
            }
          } else {
            cat.amount = amount;
          }
          break;
        }
        const sub = cat.subItems.find((s) => s.id === key);
        if (sub) {
          sub.amount = amount;
          break;
        }
      }
    }
  }

  return {
    allocations: nextAlloc,
    customCategories: nextCustomCats,
    customSubItems: nextCustomSubs,
  };
}

export function getInitialState(): AppState {
  return {
    activeCalculationId: null,
    income: 0,
    cashInHand: 0,
    currency: "INR",
    allocations: null,
    customCategories: [],
    customSubItems: createEmptyCustomSubItems(),
    transferLogs: [],
    history: [],
    reminders: [],
  };
}

export function getReminderStatus(
  reminder: FinanceReminder,
  now: Date = new Date()
): "completed" | "overdue" | "due_today" | "upcoming" {
  if (reminder.completed) return "completed";
  const due = new Date(reminder.dueDateTime);
  if (Number.isNaN(due.getTime())) return "upcoming";

  if (due.getTime() <= now.getTime()) {
    return "overdue";
  }

  const isSameDay =
    due.getFullYear() === now.getFullYear() &&
    due.getMonth() === now.getMonth() &&
    due.getDate() === now.getDate();

  return isSameDay ? "due_today" : "upcoming";
}
