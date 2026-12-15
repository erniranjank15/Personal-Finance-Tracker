# NK Finance Planner 💰 (Next.js)

A modern, responsive, glassmorphic personal finance web application built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**, complete with custom categories, reminder notifications, isolated per-calculation notes, LocalStorage persistence, and mobile-friendly PDF reports.

---

## 🌟 Key Features

- 🎨 **Glassmorphism UI**: Dark frosted-glass theme with ambient gradients, Tailwind CSS styling, and Lucide icons.
- 🧮 **Smart 50 / 30 / 10 / 10 Budget Allocation**:
  - **Needs (50%)**: Travel (15%), Medical (15%), Other Needs (20%)
  - **Growth (30%)**: Emergency Fund (10%), Investments (10%), Learning & Skills (10%)
  - **Lifestyle (10%)**: Clothes (4%), Grooming (3%), Other Lifestyle (3%)
  - **Protection (10%)**: Insurance (5%), Debt Repayment (5%)
- 🗂️ **Custom Main & Sub-Categories**:
  - Add your own custom main budget categories with custom accent colors.
  - Add custom sub-categories under any built-in or custom main category.
- 🔔 **Custom Finance Reminders & Notifications**:
  - Schedule reminders for bills, SIPs, insurance renewals, or custom payments with due date/time and repeat options (`Once` / `Monthly`).
  - Live **Overdue**, **Due Today**, **Upcoming**, and **Completed** status badges, in-app alert banners, and optional **Browser Push Notifications**.
- 🔄 **Fund Transfer & Manual Allocation Editor**:
  - Move money between any main category or sub-tab (including custom ones) with `25%`, `50%`, `Max` quick chips and custom transfer notes.
  - Manual Allocation Editor with optional amount and optional note.
- 📜 **Per-Calculation Isolated History & Notes**:
  - Optional custom calculation labels (e.g., `"Nov Salary"`).
  - Each saved calculation stores its own isolated allocations, custom categories, cash in hand, and transfer/activity notes.
- 💵 **Separate Cash in Hand / Liquid Reserves**:
  - Track physical wallet cash or unallocated reserves with `Set`, `Add (+)`, and `Spend/Deduct (-)` actions.
- 📊 **Interactive Dashboard Donut Chart & PDF Report**:
  - Live interactive SVG donut chart on the dashboard.
  - One-click **Download PDF** export featuring KPI summary cards, high-DPI donut chart, complete tab & sub-tab breakdown table, and recent activity notes (using `Rs.` formatting and mobile Web Share / Blob fallback).

---

## 🚀 Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📁 Project Structure

```text
Finance Planner/
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── CategoryManagerCard.tsx
│   │   ├── DashboardChart.tsx
│   │   ├── FinancePlannerApp.tsx
│   │   └── RemindersPanel.tsx
│   ├── lib/
│   │   ├── finance.ts
│   │   └── pdfReport.ts
│   └── types/
│       └── finance.ts
├── legacy/                  # Original vanilla HTML/CSS/JS version
├── package.json
├── next.config.ts
├── tailwind.config.ts
└── tsconfig.json
```
