import { CheckCircle2, Download, Plus, Printer, QrCode, RefreshCw, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { DiningTable, PaymentRecord } from '../../types';
import { formatPkr, formatPktDateTime } from '../../utils/format';
import { BiteHubWordmark } from '../BiteHubWordmark';

interface OwnerTablesManagerProps {
  token: string;
}

export function OwnerTablesManager({ token }: OwnerTablesManagerProps) {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTableNum, setNewTableNum] = useState('');
  const [newTableLabel, setNewTableLabel] = useState('');
  const [newCapacity, setNewCapacity] = useState('4');
  const [printTable, setPrintTable] = useState<DiningTable | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTables = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/owner/tables', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load tables');
      setTables(data.tables || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error loading tables');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(newTableNum);
    if (!Number.isInteger(num) || num <= 0) {
      setError('Enter a valid table number.');
      return;
    }
    const res = await fetch('/api/owner/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        tableNumber: num,
        label: newTableLabel.trim() || `Table ${num}`,
        capacity: Number(newCapacity) || 4,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not add table.');
      return;
    }
    setNewTableNum('');
    setNewTableLabel('');
    loadTables();
  };

  const handleRegenerateQr = async (tableId: number) => {
    setError(null);
    const res = await fetch(`/api/owner/tables/${tableId}/regenerate-qr`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not regenerate table QR.');
      return;
    }
    loadTables();
  };

  const handleToggleActive = async (t: DiningTable) => {
    setError(null);
    const res = await fetch(`/api/owner/tables/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ isActive: !t.is_active }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update table status.');
      return;
    }
    loadTables();
  };

  const downloadDataUrl = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadSvg = (svg: string, filename: string) => {
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, filename);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Tables &amp; QR Codes</h2>
          <p className="text-xs text-[#A7A7A7]">
            Download or print unique table QR codes. Scanning opens the menu with the table locked automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={loadTables}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C2923] text-xs text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Occupancy</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-300 no-print">{error}</div>
      )}

      {/* Printable Tent Card Modal */}
      {printTable && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white text-[#111111] rounded-xl p-8 max-w-sm w-full text-center space-y-5 border-2 border-[#D4AF37]">
            <div className="flex justify-center">
              <BiteHubWordmark variant="light" size="lg" />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-600">Scan to Order · Dine-In</p>
              <h3 className="font-display text-3xl font-bold">{printTable.label}</h3>
            </div>
            {printTable.qrDataUrl && (
              <img
                src={printTable.qrDataUrl}
                alt={`QR Code for ${printTable.label}`}
                className="w-56 h-56 mx-auto border border-neutral-200 rounded-lg p-2"
              />
            )}
            <p className="text-xs text-neutral-600">Adda Parmat, BWP Road, Lodhran · 03205500511</p>
            <div className="flex gap-3 justify-center pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Card</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintTable(null)}
                className="px-4 py-2 rounded-lg border border-neutral-300 text-xs font-semibold text-neutral-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tables Grid */}
      {loading ? (
        <p className="text-sm text-[#A7A7A7]">Loading dining tables...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 no-print">
          {tables.map((t) => (
            <div key={t.id} className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">{t.label}</h3>
                    <p className="text-xs text-[#A7A7A7]">
                      Seats {t.capacity} · {t.occupied ? 'Occupied' : 'Available'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(t)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      t.is_active
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                        : 'bg-[#111111] text-[#A7A7A7] border border-[#2C2923]'
                    }`}
                  >
                    {t.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>

                {t.qrDataUrl && (
                  <div className="p-3 rounded-lg bg-[#111111] border border-[#2C2923] flex flex-col items-center gap-2">
                    <img src={t.qrDataUrl} alt={`${t.label} QR`} className="w-40 h-40 rounded bg-[#F7F4EC] p-1.5" />
                    <a
                      href={t.qrUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-[#D4AF37] hover:underline truncate max-w-full"
                    >
                      Open Table Link
                    </a>
                  </div>
                )}

                {t.activeOrders && t.activeOrders.length > 0 && (
                  <div className="p-3 rounded-lg bg-[#111111] border border-[#D4AF37]/25 space-y-1.5 text-xs">
                    <div className="font-semibold text-[#F0D98A]">Active Orders ({t.activeOrders.length})</div>
                    {t.activeOrders.map((o) => (
                      <div key={o.id} className="flex items-center justify-between text-[#A7A7A7]">
                        <span className="font-mono-num text-[#F7F4EC]">{o.order_number}</span>
                        <span>
                          {o.status} · {formatPkr(o.total_amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#2C2923] text-xs">
                <button
                  type="button"
                  onClick={() => t.qrDataUrl && downloadDataUrl(t.qrDataUrl, `bitehub-table-${t.table_number}-qr.png`)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md border border-[#2C2923] text-[#F7F4EC] hover:border-[#D4AF37] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => t.qrSvg && downloadSvg(t.qrSvg, `bitehub-table-${t.table_number}-qr.svg`)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md border border-[#2C2923] text-[#F7F4EC] hover:border-[#D4AF37] cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>SVG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTable(t)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-[#D4AF37] text-[#111111] font-semibold hover:bg-[#F0D98A] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRegenerateQr(t.id)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md border border-[#2C2923] text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Rotate QR</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Table Form */}
      <form onSubmit={handleAddTable} className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end no-print">
        <div>
          <label className="block text-xs text-[#A7A7A7] mb-1">Table Number</label>
          <input
            type="number"
            min={1}
            value={newTableNum}
            onChange={(e) => setNewTableNum(e.target.value)}
            placeholder="e.g. 4"
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7A7A7] mb-1">Label</label>
          <input
            type="text"
            value={newTableLabel}
            onChange={(e) => setNewTableLabel(e.target.value)}
            placeholder="Table 4"
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC]"
          />
        </div>
        <div>
          <label className="block text-xs text-[#A7A7A7] mb-1">Seating Capacity</label>
          <input
            type="number"
            min={1}
            value={newCapacity}
            onChange={(e) => setNewCapacity(e.target.value)}
            className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC]"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#F0D98A] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Table</span>
        </button>
      </form>
    </div>
  );
}

interface OwnerPaymentsManagerProps {
  token: string;
}

export function OwnerPaymentsManager({ token }: OwnerPaymentsManagerProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<PaymentRecord | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/owner/payments?status=${encodeURIComponent(statusFilter)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load payments.');
      setPayments(data.payments || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error loading payment records.');
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handleVerify = async (id: number) => {
    setError(null);
    const res = await fetch(`/api/owner/payments/${id}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not verify payment.');
      return;
    }
    loadPayments();
  };

  const handleFail = async (id: number) => {
    setError(null);
    const res = await fetch(`/api/owner/payments/${id}/fail`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not mark payment as failed.');
      return;
    }
    loadPayments();
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    setError(null);
    const res = await fetch(`/api/owner/payments/${refundTarget.id}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        refundAmount: Number(refundAmount || refundTarget.amount),
        reason: refundReason.trim() || 'Owner refund',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not process refund.');
      return;
    }
    setRefundTarget(null);
    setRefundAmount('');
    setRefundReason('');
    loadPayments();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Payments &amp; Verification</h2>
          <p className="text-xs text-[#A7A7A7]">
            Verify manual Easypaisa &amp; JazzCash transaction references and record cash settlements or refunds.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['All', 'Pending', 'Submitted', 'Verified', 'Failed', 'Refunded'].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                statusFilter === s
                  ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                  : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Gateway Integration Notice */}
      <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 flex items-start gap-3 text-xs">
        <ShieldAlert className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-[#F0D98A]">Gateway Integration Status: Pending Merchant Credentials</p>
          <p className="text-[#A7A7A7]">
            Easypaisa &amp; JazzCash automatic webhooks are scaffolded at <span className="font-mono-num text-[#F7F4EC]">/api/payments/webhook/:provider</span> and require merchant credentials in environment variables. Until finalized, all mobile wallet payments require manual Owner verification below.
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-[#1B1B1B] border border-[#2C2923] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#111111] text-[#A7A7A7] border-b border-[#2C2923]">
              <tr>
                <th className="py-3 px-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold">Transaction Ref</th>
                <th className="py-3 px-4 font-semibold">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Recorded</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2C2923]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#A7A7A7]">
                    Loading payment records...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#A7A7A7]">
                    No payment transactions match this filter yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#111111]/40">
                    <td className="py-3 px-4">
                      <div className="font-mono-num font-semibold text-[#F7F4EC]">{p.order_number}</div>
                      {p.table_number && <div className="text-[#A7A7A7]">Table {p.table_number}</div>}
                    </td>
                    <td className="py-3 px-4 text-[#F7F4EC]">{p.method}</td>
                    <td className="py-3 px-4 font-mono-num text-[#F0D98A]">
                      {p.transaction_reference || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono-num text-[#F7F4EC]">
                      {formatPkr(p.amount)}
                      {p.refund_amount > 0 && (
                        <div className="text-red-400">Refunded: {formatPkr(p.refund_amount)}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      <span
                        className={
                          p.status === 'Verified'
                            ? 'text-emerald-400'
                            : p.status === 'Submitted'
                              ? 'text-[#F0D98A]'
                              : p.status === 'Failed' || p.status === 'Refunded'
                                ? 'text-red-400'
                                : 'text-[#A7A7A7]'
                        }
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-[#A7A7A7]">
                      {formatPktDateTime(p.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {(p.status === 'Pending' || p.status === 'Submitted') && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerify(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#D4AF37] text-[#111111] font-semibold hover:bg-[#F0D98A] cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFail(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-red-500/30 text-red-400 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Fail</span>
                          </button>
                        </>
                      )}
                      {p.status === 'Verified' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRefundTarget(p);
                            setRefundAmount(String(p.amount));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#2C2923] text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Refund</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={handleRefundSubmit} className="w-full max-w-md p-6 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 space-y-4 text-xs">
            <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">
              Record Refund · {refundTarget.order_number}
            </h3>
            <div>
              <label className="block text-[#A7A7A7] mb-1">Refund Amount (PKR)</label>
              <input
                type="number"
                min={1}
                max={refundTarget.amount}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                required
                className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
              />
            </div>
            <div>
              <label className="block text-[#A7A7A7] mb-1">Reason</label>
              <input
                type="text"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
                placeholder="Reason for refund"
                className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="px-4 py-2 rounded border border-[#2C2923] text-[#A7A7A7]">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded bg-[#D4AF37] text-[#111111] font-semibold cursor-pointer">
                Confirm Refund
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
