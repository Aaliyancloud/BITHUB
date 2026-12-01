import { AlertTriangle, Download, FileSpreadsheet, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { BusinessSettings, ExpenseRecord } from '../../types';
import { exportReportPdf, formatPkr, formatPktDateTime, type ReportExportPayload } from '../../utils/format';

const EXPENSE_CATEGORIES = ['Ingredients', 'Utilities', 'Staff', 'Rent', 'Packaging', 'Maintenance', 'Equipment', 'Other'];

export function OwnerExpensesManager({ token }: { token: string }) {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [category, setCategory] = useState('Ingredients');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');

  const loadExpenses = useCallback(async () => {
    const params = new URLSearchParams();
    if (categoryFilter !== 'All') params.set('category', categoryFilter);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    const res = await fetch(`/api/owner/expenses?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setExpenses(data.expenses || []);
  }, [token, categoryFilter, fromDate, toDate]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0 || !description.trim()) return;
    const url = editingId ? `/api/owner/expenses/${editingId}` : '/api/owner/expenses';
    const method = editingId ? 'PUT' : 'POST';
    await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        category,
        amount: Number(amount),
        expenseDate,
        description: description.trim(),
      }),
    });
    setEditingId(null);
    setAmount('');
    setDescription('');
    loadExpenses();
  };

  const handleDelete = async (id: number) => {
    await fetch(`/api/owner/expenses/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    loadExpenses();
  };

  const totalFiltered = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Expense Ledger</h2>
          <p className="text-xs text-[#A7A7A7]">Track daily café expenses for accurate financial reporting.</p>
        </div>
        <div className="text-right">
          <span className="text-xs text-[#A7A7A7] block">Filtered Total</span>
          <span className="font-mono-num text-xl font-semibold text-[#F0D98A]">{formatPkr(totalFiltered)}</span>
        </div>
      </div>

      {/* Add / Edit Expense Form */}
      <form onSubmit={handleSubmit} className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs">
        <div>
          <label className="block text-[#A7A7A7] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[#A7A7A7] mb-1">Amount (PKR)</label>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            placeholder="e.g. 2500"
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
          />
        </div>
        <div>
          <label className="block text-[#A7A7A7] mb-1">Date</label>
          <input
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
            required
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
          />
        </div>
        <div>
          <label className="block text-[#A7A7A7] mb-1">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            placeholder="e.g. Mozzarella & flour stock"
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#D4AF37] text-[#111111] font-semibold hover:bg-[#F0D98A] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{editingId ? 'Update' : 'Add Expense'}</span>
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg bg-[#1B1B1B] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
        >
          <option value="All">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg bg-[#1B1B1B] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
        />
        <span className="text-[#A7A7A7]">to</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg bg-[#1B1B1B] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
        />
      </div>

      {/* Expense Table */}
      <div className="rounded-xl bg-[#1B1B1B] border border-[#2C2923] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-[#A7A7A7] border-b border-[#2C2923]">
              <tr>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Description</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2923]">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#A7A7A7]">
                    No expenses logged yet.
                  </td>
                </tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-[#111111]/40">
                    <td className="py-3 px-4 font-mono-num text-[#A7A7A7]">{ex.expense_date}</td>
                    <td className="py-3 px-4 text-[#F7F4EC]">{ex.category}</td>
                    <td className="py-3 px-4 text-[#F7F4EC]">{ex.description}</td>
                    <td className="py-3 px-4 font-mono-num text-right text-[#F0D98A]">{formatPkr(ex.amount)}</td>
                    <td className="py-3 px-4 text-right space-x-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(ex.id);
                          setCategory(ex.category);
                          setAmount(String(ex.amount));
                          setExpenseDate(ex.expense_date);
                          setDescription(ex.description);
                        }}
                        className="text-[#D4AF37] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ex.id)}
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function OwnerReportsManager({ token }: { token: string }) {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('monthly');
  const [report, setReport] = useState<ReportExportPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/owner/reports?period=${period}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [token, period]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDownloadCsv = async () => {
    const res = await fetch(`/api/owner/reports/export-csv?period=${period}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const csvText = await res.text();
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bitehub-report-${period}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Reports &amp; Profit Analytics</h2>
          <p className="text-xs text-[#A7A7A7]">
            Calculated directly from live BITE HUB orders, payments, food costs, and expense records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['daily', 'weekly', 'monthly', 'all'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize cursor-pointer ${
                period === p
                  ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                  : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923]'
              }`}
            >
              {p === 'all' ? 'All Time' : p}
            </button>
          ))}
          {report && (
            <>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-[#D4AF37]/40 text-xs font-semibold text-[#F0D98A] hover:bg-[#1B1B1B] cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportReportPdf(report)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#F0D98A] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Export PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {loading || !report ? (
        <p className="text-sm text-[#A7A7A7]">Generating report...</p>
      ) : (
        <div className="space-y-6">
          {/* Cost Completeness Warning */}
          {!report.summary.profitExact && (
            <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/40 flex items-start gap-3 text-xs">
              <AlertTriangle className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#F0D98A]">Estimated Profit Only (Incomplete Food Cost Data)</p>
                <p className="text-[#A7A7A7] mt-0.5">
                  {report.summary.foodCostCoverage.costedLines} of {report.summary.foodCostCoverage.totalLines} sold order lines have ingredient food costs entered in Menu Management. Revenue and expenses are exact, while profit below excludes uncosted items.
                </p>
              </div>
            </div>
          )}

          {/* Summary KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
              <span className="text-xs text-[#A7A7A7]">Total Revenue</span>
              <div className="font-mono-num text-xl font-semibold text-[#F0D98A] mt-1">
                {formatPkr(report.summary.totalRevenue)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
              <span className="text-xs text-[#A7A7A7]">Total Expenses</span>
              <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                {formatPkr(report.summary.totalExpenses)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
              <span className="text-xs text-[#A7A7A7]">
                {report.summary.profitExact ? 'Net Profit' : 'Est. Profit (Partial)'}
              </span>
              <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                {formatPkr(report.summary.estimatedProfit)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
              <span className="text-xs text-[#A7A7A7]">Valid Orders</span>
              <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                {report.summary.orderCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
              <span className="text-xs text-[#A7A7A7]">Avg Order Value</span>
              <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                {formatPkr(report.summary.avgOrderValue)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Best-Selling Products */}
            <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3">
              <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">Best-Selling Products</h3>
              {report.bestSelling.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">No orders recorded in this window.</p>
              ) : (
                <div className="divide-y divide-[#2C2923] text-xs">
                  {report.bestSelling.map((b) => (
                    <div key={b.product_name} className="py-2.5 flex justify-between gap-2">
                      <span className="text-[#F7F4EC] font-medium truncate">{b.product_name}</span>
                      <span className="font-mono-num text-[#F0D98A] shrink-0">
                        {b.quantity_sold} sold · {formatPkr(b.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Category Performance */}
            <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3">
              <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">Category Performance</h3>
              {report.categoryPerformance.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">No category sales yet.</p>
              ) : (
                <div className="divide-y divide-[#2C2923] text-xs">
                  {report.categoryPerformance.map((c) => (
                    <div key={c.category_name} className="py-2.5 flex justify-between gap-2">
                      <span className="text-[#F7F4EC] font-medium">{c.category_name}</span>
                      <span className="font-mono-num text-[#F0D98A] shrink-0">
                        {c.items_sold} items · {formatPkr(c.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Breakdown */}
            <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3">
              <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">Payment Breakdown</h3>
              {report.paymentBreakdown.length === 0 ? (
                <p className="text-xs text-[#A7A7A7]">No payment records yet.</p>
              ) : (
                <div className="divide-y divide-[#2C2923] text-xs">
                  {report.paymentBreakdown.map((p, idx) => (
                    <div key={idx} className="py-2.5 flex justify-between gap-2">
                      <div>
                        <span className="text-[#F7F4EC] font-medium">{p.method}</span>
                        <span className="text-[#A7A7A7] ml-1.5">({p.status})</span>
                      </div>
                      <span className="font-mono-num text-[#F0D98A] shrink-0">
                        {p.count} · {formatPkr(p.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function OwnerSettingsManager({ token, onSettingsUpdated }: { token: string; onSettingsUpdated: () => void }) {
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: number; actor: string; action: string; entity_type: string; created_at: string }>>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/owner/settings', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => {
        if (data.settings) {
          setSettings({
            ...data.settings,
            closing_time_provisional: Boolean(data.settings.closing_time_provisional),
            tax_enabled: Boolean(data.settings.tax_enabled),
            service_charge_enabled: Boolean(data.settings.service_charge_enabled),
            easypaisa_enabled: Boolean(data.settings.easypaisa_enabled),
            jazzcash_enabled: Boolean(data.settings.jazzcash_enabled),
            cash_enabled: Boolean(data.settings.cash_enabled),
          });
        }
        setAuditLogs(data.auditLogs || []);
      });
  }, [token]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch('/api/owner/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSavedMsg('Business settings saved.');
        onSettingsUpdated();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    const res = await fetch('/api/owner/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPassMsg(data.error || 'Could not update password.');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setPassMsg('Owner password updated successfully.');
  };

  const handleDownloadBackup = async () => {
    const res = await fetch('/api/owner/backup', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const text = await res.text();
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bitehub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (!settings) return <p className="text-sm text-[#A7A7A7]">Loading settings...</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Café Settings &amp; Security</h2>
          <p className="text-xs text-[#A7A7A7]">Configure BITE HUB hours, taxes, payment accounts, and backups.</p>
        </div>
        <button
          type="button"
          onClick={handleDownloadBackup}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D4AF37]/40 text-xs font-semibold text-[#F0D98A] hover:bg-[#1B1B1B] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Download JSON Backup</span>
        </button>
      </div>

      <form onSubmit={handleSaveSettings} className="p-6 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-[#A7A7A7] mb-1">Café Name</label>
            <input
              type="text"
              value={settings.business_name}
              onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Tagline</label>
            <input
              type="text"
              value={settings.tagline}
              onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Currency</label>
            <input
              type="text"
              value={settings.currency}
              onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[#A7A7A7] mb-1">Full Address</label>
            <input
              type="text"
              value={settings.full_address}
              onChange={(e) => setSettings({ ...settings, full_address: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Location Summary</label>
            <input
              type="text"
              value={settings.location_short}
              onChange={(e) => setSettings({ ...settings, location_short: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Contact Number</label>
            <input
              type="text"
              value={settings.contact_number}
              onChange={(e) => setSettings({ ...settings, contact_number: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={settings.whatsapp_number}
              onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Weekly Off</label>
            <input
              type="text"
              value={settings.weekly_off}
              onChange={(e) => setSettings({ ...settings, weekly_off: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Opening Time (24h HH:MM)</label>
            <input
              type="time"
              value={settings.opening_time}
              onChange={(e) => setSettings({ ...settings, opening_time: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div>
            <label className="block text-[#A7A7A7] mb-1">Closing Time (24h HH:MM)</label>
            <input
              type="time"
              value={settings.closing_time}
              onChange={(e) => setSettings({ ...settings, closing_time: e.target.value })}
              className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.closing_time_provisional}
                onChange={(e) => setSettings({ ...settings, closing_time_provisional: e.target.checked })}
              />
              <span>Mark closing time provisional</span>
            </label>
          </div>
        </div>

        {/* Tax & Service Charges */}
        <div className="pt-4 border-t border-[#2C2923] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2">
            <label className="inline-flex items-center gap-2 font-semibold text-[#F7F4EC] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.tax_enabled}
                onChange={(e) => setSettings({ ...settings, tax_enabled: e.target.checked })}
              />
              <span>Enable Tax</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-[#A7A7A7]">Rate (%):</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={settings.tax_rate}
                onChange={(e) => setSettings({ ...settings, tax_rate: Number(e.target.value) })}
                className="w-24 rounded bg-[#1B1B1B] border border-[#2C2923] px-2.5 py-1.5 text-[#F7F4EC]"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2">
            <label className="inline-flex items-center gap-2 font-semibold text-[#F7F4EC] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.service_charge_enabled}
                onChange={(e) => setSettings({ ...settings, service_charge_enabled: e.target.checked })}
              />
              <span>Enable Service Charge</span>
            </label>
            <div className="flex items-center gap-2">
              <span className="text-[#A7A7A7]">Rate (%):</span>
              <input
                type="number"
                step="0.5"
                min={0}
                value={settings.service_charge_rate}
                onChange={(e) => setSettings({ ...settings, service_charge_rate: Number(e.target.value) })}
                className="w-24 rounded bg-[#1B1B1B] border border-[#2C2923] px-2.5 py-1.5 text-[#F7F4EC]"
              />
            </div>
          </div>
        </div>

        {/* Payment Accounts */}
        <div className="pt-4 border-t border-[#2C2923] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2">
            <label className="inline-flex items-center gap-2 font-semibold text-[#F7F4EC] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.easypaisa_enabled}
                onChange={(e) => setSettings({ ...settings, easypaisa_enabled: e.target.checked })}
              />
              <span>Easypaisa</span>
            </label>
            <input
              type="text"
              value={settings.easypaisa_account_title}
              onChange={(e) => setSettings({ ...settings, easypaisa_account_title: e.target.value })}
              placeholder="Account Title"
              className="w-full rounded bg-[#1B1B1B] border border-[#2C2923] px-2.5 py-1.5 text-[#F7F4EC]"
            />
            <input
              type="text"
              value={settings.easypaisa_account_number}
              onChange={(e) => setSettings({ ...settings, easypaisa_account_number: e.target.value })}
              placeholder="Account Number"
              className="w-full rounded bg-[#1B1B1B] border border-[#2C2923] px-2.5 py-1.5 text-[#F7F4EC]"
            />
          </div>

          <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2">
            <label className="inline-flex items-center gap-2 font-semibold text-[#F7F4EC] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.jazzcash_enabled}
                onChange={(e) => setSettings({ ...settings, jazzcash_enabled: e.target.checked })}
              />
              <span>JazzCash</span>
            </label>
            <input
              type="text"
              value={settings.jazzcash_account_title}
              onChange={(e) => setSettings({ ...settings, jazzcash_account_title: e.target.value })}
              placeholder="Account Title"
              className="w-full rounded bg-[#1B1B1B] border border-[#2C2923] px-2.5 py-1.5 text-[#F7F4EC]"
            />
            <input
              type="text"
              value={settings.jazzcash_account_number}
              onChange={(e) => setSettings({ ...settings, jazzcash_account_number: e.target.value })}
              placeholder="Account Number"
              className="w-full rounded bg-[#1B1B1B] border border-[#2C2923] px-2.5 py-1.5 text-[#F7F4EC]"
            />
          </div>

          <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2">
            <label className="inline-flex items-center gap-2 font-semibold text-[#F7F4EC] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.cash_enabled}
                onChange={(e) => setSettings({ ...settings, cash_enabled: e.target.checked })}
              />
              <span>Cash on Table</span>
            </label>
            <p className="text-[#A7A7A7]">Allow customers to settle cash directly with the Owner at their table.</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-emerald-400">{savedMsg}</span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#111111] font-semibold hover:bg-[#F0D98A] cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Business Settings'}</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleChangePassword} className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3 text-xs">
          <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">Password Management</h3>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current Owner Password"
            required
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New Password (min 12 chars, A-z + 0-9/symbol)"
            minLength={12}
            required
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
          />
          {passMsg && <p className="text-[#F0D98A]">{passMsg}</p>}
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#111111] font-semibold cursor-pointer">
            Update Password
          </button>
        </form>

        <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3 text-xs">
          <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">Recent Audit Trail</h3>
          <div className="max-h-48 overflow-y-auto divide-y divide-[#2C2923]">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#F7F4EC] font-medium">{log.action}</span>
                <span className="font-mono-num text-[#A7A7A7]">{formatPktDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
