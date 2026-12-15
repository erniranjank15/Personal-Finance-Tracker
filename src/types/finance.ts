export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";

export type SubFundKey =
  | "travel"
  | "medical"
  | "other_needs"
  | "ef"
  | "in"
  | "learn"
  | "clothes"
  | "grooming"
  | "other_ls"
  | "ins"
  | "debt";

export type MainCategoryKey = "needs" | "growth" | "lifestyle" | "protection";

export type FundKey = SubFundKey | MainCategoryKey | (string & {});

export interface Allocations {
  travel: number;
  medical: number;
  other_needs: number;
  ef: number;
  in: number;
  learn: number;
  clothes: number;
  grooming: number;
  other_ls: number;
  ins: number;
  debt: number;
}

export interface CustomSubCategory {
  id: string;
  name: string;
  amount: number;
}

export interface CustomCategory {
  id: string;
  name: string;
  color: string;
  amount: number; // Used when subItems is empty; otherwise sum of subItems
  subItems: CustomSubCategory[];
}

export type CustomSubItemsMap = Record<MainCategoryKey, CustomSubCategory[]>;

export interface TransferLogEntry {
  id: number;
  type: "transfer" | "manual";
  from?: FundKey;
  fromName?: string;
  to?: FundKey;
  toName?: string;
  target?: FundKey | "cash";
  targetName?: string;
  oldAmount?: number;
  newAmount?: number;
  diff?: number;
  amount: number;
  currency: CurrencyCode;
  note: string;
  date: string;
}

export interface CalculationRecord {
  id: number;
  label?: string;
  income: number;
  currency: CurrencyCode;
  cashInHand: number;
  allocations: Allocations;
  customCategories: CustomCategory[];
  customSubItems: CustomSubItemsMap;
  transferLogs: TransferLogEntry[];
  date: string;
}

export type ReminderRepeat = "once" | "monthly";

export interface FinanceReminder {
  id: number;
  title: string;
  category: FundKey | "general";
  amount?: number;
  dueDateTime: string;
  repeat: ReminderRepeat;
  note?: string;
  completed: boolean;
  notified?: boolean;
  createdAt: string;
}

export interface AppState {
  activeCalculationId: number | null;
  income: number;
  cashInHand: number;
  currency: CurrencyCode;
  allocations: Allocations | null;
  customCategories: CustomCategory[];
  customSubItems: CustomSubItemsMap;
  transferLogs: TransferLogEntry[];
  history: CalculationRecord[];
  reminders: FinanceReminder[];
}

export interface ToastMessage {
  id: number;
  message: string;
  type: "success" | "danger" | "info";
}
