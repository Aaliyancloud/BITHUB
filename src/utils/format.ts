import { jsPDF } from 'jspdf';

export function formatPkr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'PKR —';
  }
  return `PKR ${Number(amount).toLocaleString('en-PK')}`;
}

export function format24To12(time24: string): string {
  if (!time24) return '';
  const match = time24.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return time24;
  let h = parseInt(match[1], 10);
  const m = match[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

export function formatPktDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PK', {
      timeZone: 'Asia/Karachi',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${intl}${query}`;
}

export interface ReportExportPayload {
  period: string;
  dateRange: { from: string; to: string };
  summary: {
    orderCount: number;
    totalRevenue: number;
    avgOrderValue: number;
    totalExpenses: number;
    knownFoodCogs: number;
    estimatedProfit: number;
    profitExact: boolean;
    foodCostCoverage: {
      costedLines: number;
      totalLines: number;
      hasAnyFoodCosts: boolean;
    };
  };
  bestSelling: Array<{ product_name: string; quantity_sold: number; revenue: number }>;
  categoryPerformance: Array<{ category_name: string; items_sold: number; revenue: number }>;
  paymentBreakdown: Array<{ method: string; status: string; count: number; total: number }>;
}

export function exportReportPdf(report: ReportExportPayload): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 52;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('BITE HUB — Financial & Operations Report', 44, y);
  y += 22;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 90, 90);
  doc.text(`Adda Parmat, BWP Road, near PSO Pump, Lodhran  |  Period: ${report.period.toUpperCase()} (${report.dateRange.from} to ${report.dateRange.to})`, 44, y);
  y += 26;

  doc.setDrawColor(212, 175, 55);
  doc.line(44, y, 550, y);
  y += 22;

  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Executive Financial Summary', 44, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const summaryRows = [
    `Total Valid Orders: ${report.summary.orderCount}`,
    `Total Revenue: ${formatPkr(report.summary.totalRevenue)}`,
    `Average Order Value: ${formatPkr(report.summary.avgOrderValue)}`,
    `Total Recorded Expenses: ${formatPkr(report.summary.totalExpenses)}`,
    `Recorded Product Food Costs: ${formatPkr(report.summary.knownFoodCogs)} (${report.summary.foodCostCoverage.costedLines}/${report.summary.foodCostCoverage.totalLines} order lines costed)`,
    `${report.summary.profitExact ? 'Net Profit' : 'Estimated Profit (Partial — missing some item food costs)'}: ${formatPkr(report.summary.estimatedProfit)}`,
  ];
  for (const row of summaryRows) {
    doc.text(row, 48, y);
    y += 16;
  }

  y += 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Best-Selling Menu Items', 44, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  if (report.bestSelling.length === 0) {
    doc.text('No completed/active sales recorded for this period.', 48, y);
    y += 16;
  } else {
    for (const item of report.bestSelling) {
      if (y > 760) {
        doc.addPage();
        y = 50;
      }
      doc.text(`${item.product_name}  —  Qty: ${item.quantity_sold}  |  Revenue: ${formatPkr(item.revenue)}`, 48, y);
      y += 15;
    }
  }

  y += 14;
  if (y > 720) {
    doc.addPage();
    y = 50;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Category Performance', 44, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  if (report.categoryPerformance.length === 0) {
    doc.text('No category sales recorded.', 48, y);
    y += 16;
  } else {
    for (const cat of report.categoryPerformance) {
      doc.text(`${cat.category_name}  —  Items: ${cat.items_sold}  |  Revenue: ${formatPkr(cat.revenue)}`, 48, y);
      y += 15;
    }
  }

  doc.save(`bitehub-report-${report.period}-${report.dateRange.to}.pdf`);
}
