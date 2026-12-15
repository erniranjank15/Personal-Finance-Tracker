"use client";

import React, { useState } from "react";
import { FolderPlus, Layers, PlusCircle } from "lucide-react";
import { CurrencyCode, CustomCategory, MainCategoryKey } from "@/types/finance";
import { CATEGORY_COLOR_PRESETS, CURRENCIES } from "@/lib/finance";

interface CategoryManagerCardProps {
  currency: CurrencyCode;
  customCategories: CustomCategory[];
  onAddMainCategory: (name: string, color: string, amount: number) => void;
  onAddSubCategory: (
    parentId: MainCategoryKey | string,
    name: string,
    amount: number
  ) => void;
}

export default function CategoryManagerCard({
  currency,
  customCategories,
  onAddMainCategory,
  onAddSubCategory,
}: CategoryManagerCardProps) {
  const [activeTab, setActiveTab] = useState<"main" | "sub">("sub");

  // Add Main Category form
  const [mainName, setMainName] = useState("");
  const [mainColor, setMainColor] = useState(CATEGORY_COLOR_PRESETS[0].hex);
  const [mainAmount, setMainAmount] = useState("");

  // Add Sub-Category form
  const [parentCategory, setParentCategory] = useState<string>("needs");
  const [subName, setSubName] = useState("");
  const [subAmount, setSubAmount] = useState("");

  const symbol = CURRENCIES[currency]?.symbol || "₹";

  const handleMainSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = mainName.trim();
    if (!trimmed) return;
    const amt = mainAmount.trim() === "" ? 0 : Math.max(0, parseFloat(mainAmount) || 0);
    onAddMainCategory(trimmed, mainColor, amt);
    setMainName("");
    setMainAmount("");
  };

  const handleSubSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = subName.trim();
    if (!trimmed) return;
    const amt = subAmount.trim() === "" ? 0 : Math.max(0, parseFloat(subAmount) || 0);
    onAddSubCategory(parentCategory, trimmed, amt);
    setSubName("");
    setSubAmount("");
  };

  return (
    <div className="glass-card p-6 border-violet-500/25 bg-gradient-to-br from-slate-800/85 to-slate-900/85">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-500 flex items-center justify-center text-white shadow-lg shadow-violet-500/30">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">
              Custom Main & Sub-Categories
            </h3>
            <p className="text-xs text-slate-400">
              Create your own main budget tabs or add custom sub-tabs under any category.
            </p>
          </div>
        </div>

        <div className="flex bg-slate-950/60 p-1 rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab("sub")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "sub"
                ? "bg-indigo-500 text-white shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            + Add Sub-Category
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("main")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === "main"
                ? "bg-violet-500 text-white shadow"
                : "text-slate-400 hover:text-white"
            }`}
          >
            + Add Main Category
          </button>
        </div>
      </div>

      {activeTab === "sub" ? (
        <form
          onSubmit={handleSubSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Parent Main Category
            </label>
            <select
              value={parentCategory}
              onChange={(e) => setParentCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
            >
              <optgroup label="Built-in Main Categories" className="bg-slate-900">
                <option value="needs">Needs</option>
                <option value="growth">Growth</option>
                <option value="lifestyle">Lifestyle</option>
                <option value="protection">Protection</option>
              </optgroup>
              {customCategories.length > 0 && (
                <optgroup label="Custom Main Categories" className="bg-slate-900">
                  {customCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="md:col-span-4 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Sub-Category Name
            </label>
            <input
              type="text"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="e.g. House Rent, SIP, Gym"
              maxLength={40}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-2 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Initial Amount
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-sm font-bold text-cyan-400">
                {symbol}
              </span>
              <input
                type="number"
                value={subAmount}
                onChange={(e) => setSubAmount(e.target.value)}
                placeholder="0"
                min="0"
                step="any"
                className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-white text-sm font-semibold shadow-lg shadow-indigo-500/25 hover:opacity-95 transition"
            >
              <PlusCircle className="w-4 h-4" /> Add Sub
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleMainSubmit}
          className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Main Category Name
            </label>
            <input
              type="text"
              value={mainName}
              onChange={(e) => setMainName(e.target.value)}
              placeholder="e.g. Family Support, Side Hustle"
              maxLength={40}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-violet-500"
            />
          </div>

          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Accent Color
            </label>
            <div className="flex items-center gap-2 py-2 px-3 rounded-xl bg-slate-950/70 border border-white/15">
              {CATEGORY_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.label}
                  onClick={() => setMainColor(preset.hex)}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    mainColor === preset.hex
                      ? "ring-2 ring-white scale-110"
                      : "opacity-70 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              ))}
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400">
              Initial Amount (Optional)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-3 text-sm font-bold text-cyan-400">
                {symbol}
              </span>
              <input
                type="number"
                value={mainAmount}
                onChange={(e) => setMainAmount(e.target.value)}
                placeholder="0"
                min="0"
                step="any"
                className="w-full pl-7 pr-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/15 text-sm font-semibold text-white outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-violet-500/25 hover:opacity-95 transition"
            >
              <FolderPlus className="w-4 h-4" /> Add Main
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
