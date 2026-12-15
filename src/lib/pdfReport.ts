import { jsPDF } from "jspdf";
import autoTable, { RowInput } from "jspdf-autotable";
import { AppState } from "@/types/finance";
import {
  CURRENCIES,
  formatCurrency,
  getCustomCategoryTotal,
  getFundAmount,
  normalizeAllocations,
  normalizeCustomSubItems,
} from "@/lib/finance";

export function sanitizeTextForPdf(text: string | undefined): string {
  if (!text) return "";
  return String(text)
    .replace(/₹\s?/g, "Rs. ")
    .replace(/[\u00B9\u00B2\u00B3\u2070-\u2079]/g, "")
    .replace(/[^\x20-\x7E\s]/g, "");
}

export function formatPdfCurrency(
  amount: number,
  currency: AppState["currency"]
): string {
  const val = Number(amount) || 0;
  const formatted = val.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (currency === "INR") {
    return `Rs. ${formatted}`;
  }
  const sym = (CURRENCIES[currency] && CURRENCIES[currency].symbol) || "$";
  return `${sym} ${formatted}`;
}

function downloadPdfBlob(
  blob: Blob,
  fileName: string,
  onSuccess: (msg: string) => void
) {
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(blobUrl);
  }, 2000);
  onSuccess("PDF Financial Report downloaded to your Downloads folder!");
}

export async function generatePdfReport(
  state: AppState,
  onToast: (msg: string, type: "success" | "danger" | "info") => void
) {
  if (!state.income || !state.allocations) {
    onToast(
      "Please enter income and calculate before generating report",
      "danger"
    );
    return;
  }

  try {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const colorText: [number, number, number] = [30, 41, 59];
    const colorMuted: [number, number, number] = [100, 116, 139];

    const alloc = normalizeAllocations(state.allocations, state.income);
    const customCats = Array.isArray(state.customCategories)
      ? state.customCategories
      : [];
    const customSubs = normalizeCustomSubItems(state.customSubItems);

    const needs = getFundAmount(alloc, "needs", customCats, customSubs);
    const growth = getFundAmount(alloc, "growth", customCats, customSubs);
    const lifestyle = getFundAmount(alloc, "lifestyle", customCats, customSubs);
    const protection = getFundAmount(
      alloc,
      "protection",
      customCats,
      customSubs
    );
    const customTotal = customCats.reduce(
      (sum, c) => sum + getCustomCategoryTotal(c),
      0
    );

    const totalAllocated = needs + growth + lifestyle + protection + customTotal;
    const income = state.income;
    const cash = Number(state.cashInHand) || 0;

    // 1. Header Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 90, "F");
    doc.setFillColor(99, 102, 241);
    doc.rect(0, 0, pageWidth, 4, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text("NK Finance Planner", 40, 42);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    doc.text(
      "Comprehensive Budget Allocation & Liquid Cash Report",
      40,
      62
    );

    const dateStr = new Date().toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    doc.text(`Generated: ${dateStr}`, pageWidth - 40, 42, { align: "right" });
    doc.text(`Base Currency: ${state.currency}`, pageWidth - 40, 62, {
      align: "right",
    });

    // 2. Summary KPI Cards
    const kpiY = 108;
    const cardWidth = (pageWidth - 80 - 30) / 4;
    const cardHeight = 60;

    const kpis: {
      label: string;
      val: string;
      color: [number, number, number];
    }[] = [
      {
        label: "MONTHLY INCOME",
        val: formatPdfCurrency(income, state.currency),
        color: [79, 70, 229],
      },
      {
        label: "TOTAL ALLOCATED",
        val: formatPdfCurrency(totalAllocated, state.currency),
        color: [16, 185, 129],
      },
      {
        label: "CASH IN HAND",
        val: formatPdfCurrency(cash, state.currency),
        color: [6, 182, 212],
      },
      {
        label: "ALLOCATION RATIO",
        val: `${((totalAllocated / income) * 100).toFixed(1)}%`,
        color: [245, 158, 11],
      },
    ];

    kpis.forEach((kpi, idx) => {
      const cardX = 40 + idx * (cardWidth + 10);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(cardX, kpiY, cardWidth, cardHeight, 6, 6, "F");
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(1);
      doc.roundedRect(cardX, kpiY, cardWidth, cardHeight, 6, 6, "S");

      doc.setFontSize(7.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...colorMuted);
      doc.text(kpi.label, cardX + 12, kpiY + 20);

      doc.setFontSize(12);
      doc.setTextColor(...kpi.color);
      doc.text(kpi.val, cardX + 12, kpiY + 44);
    });

    // 3. High-Resolution Donut/Pie Chart on Canvas
    const chartY = 185;
    const chartBoxWidth = pageWidth - 80;
    const chartBoxHeight = 185;

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(40, chartY, chartBoxWidth, chartBoxHeight, 6, 6, "F");
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(40, chartY, chartBoxWidth, chartBoxHeight, 6, 6, "S");

    const pieCanvas = document.createElement("canvas");
    pieCanvas.width = chartBoxWidth * 2;
    pieCanvas.height = chartBoxHeight * 2;
    const ctx = pieCanvas.getContext("2d");

    if (ctx) {
      ctx.scale(2, 2);

      const slices = [
        { label: "Needs", value: needs, color: "#3b82f6" },
        { label: "Growth", value: growth, color: "#10b981" },
        { label: "Lifestyle", value: lifestyle, color: "#f59e0b" },
        { label: "Protection", value: protection, color: "#ec4899" },
        ...customCats.map((cat) => ({
          label: cat.name,
          value: getCustomCategoryTotal(cat),
          color: cat.color || "#8b5cf6",
        })),
      ];

      const totalSliceVal = slices.reduce((sum, s) => sum + s.value, 0) || 1;
      const centerX = 110;
      const centerY = 92;
      const radius = 68;
      let startAngle = -Math.PI / 2;

      slices.forEach((slice) => {
        const sliceAngle = (slice.value / totalSliceVal) * 2 * Math.PI;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, startAngle, startAngle + sliceAngle);
        ctx.closePath();
        ctx.fillStyle = slice.color;
        ctx.fill();
        startAngle += sliceAngle;
      });

      ctx.beginPath();
      ctx.arc(centerX, centerY, 36, 0, 2 * Math.PI);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 11px Arial, sans-serif";
      ctx.fillStyle = "#0f172a";
      ctx.fillText("Budget", centerX, centerY - 6);
      ctx.font = "normal 10px Arial, sans-serif";
      ctx.fillStyle = "#64748b";
      ctx.fillText("Split", centerX, centerY + 8);

      const legendX1 = 220;
      const legendX2 = 375;
      let legY1 = 36;
      let legY2 = 36;

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";

      slices.slice(0, 8).forEach((slice, idx) => {
        const isLeft = idx % 2 === 0;
        const lx = isLeft ? legendX1 : legendX2;
        const ly = isLeft ? legY1 : legY2;
        const pct = ((slice.value / totalSliceVal) * 100).toFixed(1);

        ctx.fillStyle = slice.color;
        ctx.beginPath();
        ctx.arc(lx + 5, ly - 4, 5, 0, 2 * Math.PI);
        ctx.fill();

        ctx.font = "bold 11px Arial, sans-serif";
        ctx.fillStyle = "#1e293b";
        const shortLabel =
          slice.label.length > 14
            ? `${slice.label.slice(0, 13)}…`
            : slice.label;
        ctx.fillText(`${shortLabel} (${pct}%)`, lx + 15, ly);

        ctx.font = "600 10.5px Arial, sans-serif";
        ctx.fillStyle = slice.color;
        ctx.fillText(
          `${formatCurrency(slice.value, state.currency)}`,
          lx + 15,
          ly + 15
        );

        if (isLeft) legY1 += 40;
        else legY2 += 40;
      });

      const pieImgData = pieCanvas.toDataURL("image/png");
      doc.addImage(pieImgData, "PNG", 40, chartY, chartBoxWidth, chartBoxHeight);
    }

    // 4. Detailed Tab & Sub-Tab Allocation Table
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...colorText);
    doc.text("Tab & Sub-Tab Allocation Breakdown", 40, 395);

    const pctStr = (v: number) => `${((v / income) * 100).toFixed(1)}%`;

    const tableBody: RowInput[] = [
      [
        {
          content: "Needs (Total)",
          styles: {
            fontStyle: "bold",
            fillColor: [239, 246, 255],
            textColor: [30, 64, 175],
          },
        },
        {
          content: "Main Category",
          styles: { fontStyle: "bold", fillColor: [239, 246, 255] },
        },
        {
          content: formatPdfCurrency(needs, state.currency),
          styles: {
            fontStyle: "bold",
            fillColor: [239, 246, 255],
            textColor: [30, 64, 175],
          },
        },
        {
          content: pctStr(needs),
          styles: { fontStyle: "bold", fillColor: [239, 246, 255] },
        },
      ],
      [
        "   • Travel",
        "Needs Sub-Tab",
        formatPdfCurrency(alloc.travel, state.currency),
        pctStr(alloc.travel),
      ],
      [
        "   • Medical",
        "Needs Sub-Tab",
        formatPdfCurrency(alloc.medical, state.currency),
        pctStr(alloc.medical),
      ],
      [
        "   • Other Needs",
        "Needs Sub-Tab",
        formatPdfCurrency(alloc.other_needs, state.currency),
        pctStr(alloc.other_needs),
      ],
      ...customSubs.needs.map((s) => [
        `   • ${sanitizeTextForPdf(s.name)}`,
        "Needs Custom Sub-Tab",
        formatPdfCurrency(s.amount, state.currency),
        pctStr(s.amount),
      ]),
      [
        {
          content: "Growth (Total)",
          styles: {
            fontStyle: "bold",
            fillColor: [236, 253, 245],
            textColor: [6, 95, 70],
          },
        },
        {
          content: "Main Category",
          styles: { fontStyle: "bold", fillColor: [236, 253, 245] },
        },
        {
          content: formatPdfCurrency(growth, state.currency),
          styles: {
            fontStyle: "bold",
            fillColor: [236, 253, 245],
            textColor: [6, 95, 70],
          },
        },
        {
          content: pctStr(growth),
          styles: { fontStyle: "bold", fillColor: [236, 253, 245] },
        },
      ],
      [
        "   • Emergency Fund",
        "Growth Sub-Tab",
        formatPdfCurrency(alloc.ef, state.currency),
        pctStr(alloc.ef),
      ],
      [
        "   • Investments",
        "Growth Sub-Tab",
        formatPdfCurrency(alloc.in, state.currency),
        pctStr(alloc.in),
      ],
      [
        "   • Learning & Skills",
        "Growth Sub-Tab",
        formatPdfCurrency(alloc.learn, state.currency),
        pctStr(alloc.learn),
      ],
      ...customSubs.growth.map((s) => [
        `   • ${sanitizeTextForPdf(s.name)}`,
        "Growth Custom Sub-Tab",
        formatPdfCurrency(s.amount, state.currency),
        pctStr(s.amount),
      ]),
      [
        {
          content: "Lifestyle (Total)",
          styles: {
            fontStyle: "bold",
            fillColor: [254, 243, 199],
            textColor: [146, 64, 14],
          },
        },
        {
          content: "Main Category",
          styles: { fontStyle: "bold", fillColor: [254, 243, 199] },
        },
        {
          content: formatPdfCurrency(lifestyle, state.currency),
          styles: {
            fontStyle: "bold",
            fillColor: [254, 243, 199],
            textColor: [146, 64, 14],
          },
        },
        {
          content: pctStr(lifestyle),
          styles: { fontStyle: "bold", fillColor: [254, 243, 199] },
        },
      ],
      [
        "   • Clothes",
        "Lifestyle Sub-Tab",
        formatPdfCurrency(alloc.clothes, state.currency),
        pctStr(alloc.clothes),
      ],
      [
        "   • Grooming",
        "Lifestyle Sub-Tab",
        formatPdfCurrency(alloc.grooming, state.currency),
        pctStr(alloc.grooming),
      ],
      [
        "   • Other Lifestyle",
        "Lifestyle Sub-Tab",
        formatPdfCurrency(alloc.other_ls, state.currency),
        pctStr(alloc.other_ls),
      ],
      ...customSubs.lifestyle.map((s) => [
        `   • ${sanitizeTextForPdf(s.name)}`,
        "Lifestyle Custom Sub-Tab",
        formatPdfCurrency(s.amount, state.currency),
        pctStr(s.amount),
      ]),
      [
        {
          content: "Protection (Total)",
          styles: {
            fontStyle: "bold",
            fillColor: [253, 242, 248],
            textColor: [157, 23, 77],
          },
        },
        {
          content: "Main Category",
          styles: { fontStyle: "bold", fillColor: [253, 242, 248] },
        },
        {
          content: formatPdfCurrency(protection, state.currency),
          styles: {
            fontStyle: "bold",
            fillColor: [253, 242, 248],
            textColor: [157, 23, 77],
          },
        },
        {
          content: pctStr(protection),
          styles: { fontStyle: "bold", fillColor: [253, 242, 248] },
        },
      ],
      [
        "   • Insurance",
        "Protection Sub-Tab",
        formatPdfCurrency(alloc.ins, state.currency),
        pctStr(alloc.ins),
      ],
      [
        "   • Debt Repayment",
        "Protection Sub-Tab",
        formatPdfCurrency(alloc.debt, state.currency),
        pctStr(alloc.debt),
      ],
      ...customSubs.protection.map((s) => [
        `   • ${sanitizeTextForPdf(s.name)}`,
        "Protection Custom Sub-Tab",
        formatPdfCurrency(s.amount, state.currency),
        pctStr(s.amount),
      ]),
    ];

    customCats.forEach((cat) => {
      const catTotal = getCustomCategoryTotal(cat);
      tableBody.push([
        {
          content: `${sanitizeTextForPdf(cat.name)} (Total)`,
          styles: {
            fontStyle: "bold",
            fillColor: [243, 244, 246],
            textColor: [55, 65, 81],
          },
        },
        {
          content: "Custom Main Category",
          styles: { fontStyle: "bold", fillColor: [243, 244, 246] },
        },
        {
          content: formatPdfCurrency(catTotal, state.currency),
          styles: {
            fontStyle: "bold",
            fillColor: [243, 244, 246],
            textColor: [55, 65, 81],
          },
        },
        {
          content: pctStr(catTotal),
          styles: { fontStyle: "bold", fillColor: [243, 244, 246] },
        },
      ]);
      cat.subItems.forEach((sub) => {
        tableBody.push([
          `   • ${sanitizeTextForPdf(sub.name)}`,
          `${sanitizeTextForPdf(cat.name)} Sub-Tab`,
          formatPdfCurrency(sub.amount, state.currency),
          pctStr(sub.amount),
        ]);
      });
    });

    autoTable(doc, {
      startY: 408,
      head: [
        [
          "Category / Sub-Tab",
          "Level",
          "Allocated Amount",
          "% of Monthly Income",
        ],
      ],
      body: tableBody,
      margin: { left: 40, right: 40 },
      theme: "grid",
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: "bold",
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59],
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    // 5. Recent Activity & Transfer Notes
    const autoDoc = doc as jsPDF & { lastAutoTable?: { finalY: number } };
    let lastY = (autoDoc.lastAutoTable?.finalY ?? 650) + 22;

    if (state.transferLogs && state.transferLogs.length > 0) {
      if (lastY > pageHeight - 130) {
        doc.addPage();
        lastY = 40;
      }

      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...colorText);
      doc.text("Recent Activity & Transfer Notes", 40, lastY);

      const logRows = state.transferLogs.slice(0, 8).map((entry) => {
        const noteVal = sanitizeTextForPdf(
          entry.note ||
            (entry.type === "manual"
              ? "Manual allocation"
              : "Fund re-allocation")
        );
        if (entry.type === "manual") {
          return [
            entry.date,
            `Set ${sanitizeTextForPdf(entry.targetName)}`,
            formatPdfCurrency(entry.amount, entry.currency || state.currency),
            noteVal,
          ];
        }
        return [
          entry.date,
          `${sanitizeTextForPdf(entry.fromName)} -> ${sanitizeTextForPdf(
            entry.toName
          )}`,
          formatPdfCurrency(entry.amount, entry.currency || state.currency),
          noteVal,
        ];
      });

      autoTable(doc, {
        startY: lastY + 10,
        head: [["Date / Time", "Action / Route", "Amount", "Note / Reason"]],
        body: logRows,
        margin: { left: 40, right: 40 },
        theme: "striped",
        headStyles: {
          fillColor: [79, 70, 229],
          textColor: [255, 255, 255],
          fontSize: 8,
        },
        bodyStyles: {
          fontSize: 7.5,
        },
      });
    }

    // Footer
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `NK Finance Planner • Page ${i} of ${totalPages}`,
        pageWidth / 2,
        pageHeight - 20,
        { align: "center" }
      );
    }

    const fileName = `NK_Finance_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
    const pdfBlob = doc.output("blob");
    downloadPdfBlob(pdfBlob, fileName, (msg) => onToast(msg, "success"));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    onToast(`Error generating PDF: ${msg}`, "danger");
  }
}
