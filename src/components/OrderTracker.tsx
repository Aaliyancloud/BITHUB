import { ArrowLeft, Bell, CheckCircle2, Clock, CreditCard, RefreshCw, XCircle } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BusinessSettings, NotificationRecord, OrderRecord, PaymentRecord, SavedCustomerOrderRef } from '../types';
import { formatPkr, formatPktDateTime } from '../utils/format';

interface OrderTrackerProps {
  activeOrderRef: SavedCustomerOrderRef | null;
  savedOrders: SavedCustomerOrderRef[];
  settings: BusinessSettings | null;
  onSelectOrder: (ref: SavedCustomerOrderRef) => void;
  onBackToMenu: () => void;
}

const WORKFLOW_STEPS = [
  { key: 'New', label: 'Order Placed', desc: 'Sent to BITE HUB kitchen counter' },
  { key: 'Accepted', label: 'Accepted', desc: 'Confirmed by the Owner' },
  { key: 'Preparing', label: 'Preparing', desc: 'Freshly cooking your order' },
  { key: 'Ready', label: 'Ready', desc: 'Plated and ready to serve' },
  { key: 'Served', label: 'Served', desc: 'Delivered to your table' },
  { key: 'Completed', label: 'Completed', desc: 'Thank you for dining with us' },
] as const;

export function OrderTracker({
  activeOrderRef,
  savedOrders,
  settings,
  onSelectOrder,
  onBackToMenu,
}: OrderTrackerProps) {
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txRef, setTxRef] = useState('');
  const [submittingRef, setSubmittingRef] = useState(false);
  const [refSuccess, setRefSuccess] = useState<string | null>(null);
  const [manualOrderNumber, setManualOrderNumber] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [alertsEnabled, setAlertsEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const lastStatusRef = useRef<string | null>(null);

  const fetchOrder = useCallback(async (ref: SavedCustomerOrderRef, silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(ref.orderNumber)}?token=${encodeURIComponent(ref.orderAccessToken)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to load order.');
        return;
      }

      const fetchedOrder: OrderRecord = {
        ...data.order,
        items: data.items,
        history: data.history,
      };
      setOrder(fetchedOrder);
      setPayment(data.payment ?? null);
      setPaymentQrDataUrl(data.paymentQrDataUrl ?? null);
      setNotifications(data.notifications ?? []);

      if (
        lastStatusRef.current &&
        lastStatusRef.current !== fetchedOrder.status &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification(`BITE HUB Order ${fetchedOrder.order_number}`, {
          body: `Status updated to: ${fetchedOrder.status}`,
        });
      }
      lastStatusRef.current = fetchedOrder.status;
    } catch {
      setError('Could not connect to server for live status.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    lastStatusRef.current = null;
    if (!activeOrderRef) {
      setOrder(null);
      return;
    }
    fetchOrder(activeOrderRef);
    const timer = window.setInterval(() => {
      fetchOrder(activeOrderRef, true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeOrderRef, fetchOrder]);

  const handleEnableBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setAlertsEnabled(perm === 'granted');
  };

  const handleSubmitPaymentRef = async () => {
    if (!activeOrderRef || txRef.trim().length < 4) return;
    setSubmittingRef(true);
    setRefSuccess(null);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(activeOrderRef.orderNumber)}/payment-reference`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderAccessToken: activeOrderRef.orderAccessToken,
          transactionReference: txRef.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit payment reference.');
        return;
      }
      setRefSuccess(`Reference ${data.transactionReference} submitted for Owner verification.`);
      setTxRef('');
      fetchOrder(activeOrderRef, true);
    } catch {
      setError('Network error submitting payment reference.');
    } finally {
      setSubmittingRef(false);
    }
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualOrderNumber.trim() || !manualToken.trim()) return;
    onSelectOrder({
      orderNumber: manualOrderNumber.trim(),
      orderAccessToken: manualToken.trim(),
      tableNumber: 0,
      createdAt: new Date().toISOString(),
    });
  };

  const currentStepIndex = order ? WORKFLOW_STEPS.findIndex((s) => s.key === order.status) : -1;
  const isTerminalNegative = order?.status === 'Rejected' || order?.status === 'Cancelled';

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-2 text-sm text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Menu</span>
        </button>

        {typeof Notification !== 'undefined' && (
          <button
            type="button"
            onClick={handleEnableBrowserAlerts}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#D4AF37]/30 text-xs font-medium text-[#F0D98A] hover:bg-[#1B1B1B] cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{alertsEnabled ? 'Order Alerts Enabled' : 'Enable Order Alerts'}</span>
          </button>
        )}
      </div>

      {savedOrders.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#A7A7A7]">Your Recent Orders on This Device</p>
          <div className="flex flex-wrap gap-2">
            {savedOrders.map((ref) => {
              const selected = activeOrderRef?.orderNumber === ref.orderNumber;
              return (
                <button
                  key={ref.orderNumber}
                  type="button"
                  onClick={() => onSelectOrder(ref)}
                  className={`px-3.5 py-2 rounded-md border text-xs font-mono-num transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#D4AF37] text-[#111111] border-[#D4AF37] font-semibold'
                      : 'bg-[#1B1B1B] text-[#F7F4EC] border-[#2C2923] hover:border-[#D4AF37]/50'
                  }`}
                >
                  {ref.orderNumber} · Table {ref.tableNumber}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!activeOrderRef && (
        <div className="p-6 sm:p-8 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-5">
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#F7F4EC]">Track Your Table Order</h1>
            <p className="text-sm text-[#A7A7A7] mt-1">
              For privacy, orders are protected by a secure order token issued when your order is placed.
            </p>
          </div>
          <form onSubmit={handleManualLookup} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={manualOrderNumber}
              onChange={(e) => setManualOrderNumber(e.target.value)}
              placeholder="Order Number (e.g. BH-...)"
              className="rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
              required
            />
            <input
              type="text"
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              placeholder="Order Access Token"
              className="rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
              required
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-[#D4AF37] text-[#111111] font-semibold text-sm hover:bg-[#F0D98A] cursor-pointer"
            >
              View Order Status
            </button>
          </form>
        </div>
      )}

      {loading && !order && (
        <div className="p-8 rounded-xl bg-[#1B1B1B] border border-[#2C2923] text-center text-sm text-[#A7A7A7]">
          Loading order details...
        </div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-950/40 border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      )}

      {order && activeOrderRef && (
        <div className="space-y-6">
          {/* Header Card */}
          <div className="p-6 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#A7A7A7]">
                  Table {order.table_number} · Placed {formatPktDateTime(order.created_at)} PKT
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F4EC] mt-1">
                  Order <span className="font-mono-num text-[#D4AF37]">{order.order_number}</span>
                </h1>
                <p className="text-xs text-[#A7A7A7] mt-1">
                  Access Token: <span className="font-mono-num text-[#F7F4EC]">{activeOrderRef.orderAccessToken}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => fetchOrder(activeOrderRef)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#2C2923] text-xs text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {/* Workflow Status */}
            {isTerminalNegative ? (
              <div className="p-4 rounded-lg bg-red-950/40 border border-red-500/30 flex items-start gap-3">
                <XCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-semibold text-red-300">Order {order.status}</h2>
                  <p className="text-xs text-red-200/80 mt-0.5">
                    {order.rejection_reason || order.cancellation_reason || 'Please speak with our staff at the counter.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-2">
                {WORKFLOW_STEPS.map((step, idx) => {
                  const done = currentStepIndex >= idx;
                  const active = currentStepIndex === idx;
                  return (
                    <div
                      key={step.key}
                      className={`p-3 rounded-lg border transition-colors ${
                        active
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F7F4EC]'
                          : done
                            ? 'bg-[#111111] border-[#D4AF37]/40 text-[#F7F4EC]'
                            : 'bg-[#111111] border-[#2C2923] text-[#A7A7A7]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-[#A7A7A7]/60 shrink-0" />
                        )}
                        <span className="text-xs font-semibold">{step.label}</span>
                      </div>
                      <p className="text-[11px] text-[#A7A7A7] mt-1 leading-snug">{step.desc}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Items Summary */}
            <div className="p-5 sm:p-6 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">Ordered Items</h2>
              <div className="divide-y divide-[#2C2923]">
                {order.items?.map((item) => (
                  <div key={item.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                    <div>
                      <div className="font-medium text-[#F7F4EC]">
                        <span className="font-mono-num text-[#D4AF37] mr-1.5">{item.quantity}×</span>
                        {item.product_name}
                      </div>
                      {item.variant_name && <p className="text-xs text-[#A7A7A7]">Size: {item.variant_name}</p>}
                      {item.addons.length > 0 && (
                        <p className="text-xs text-[#A7A7A7]">Add-ons: {item.addons.map((a) => a.name).join(', ')}</p>
                      )}
                      {item.special_instructions && (
                        <p className="text-xs text-[#F0D98A]/85">Note: {item.special_instructions}</p>
                      )}
                    </div>
                    <span className="font-mono-num text-[#F0D98A] shrink-0">{formatPkr(item.line_total)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[#2C2923] space-y-1.5 text-sm">
                <div className="flex justify-between text-[#A7A7A7]">
                  <span>Subtotal</span>
                  <span className="font-mono-num">{formatPkr(order.subtotal)}</span>
                </div>
                {order.tax_amount > 0 && (
                  <div className="flex justify-between text-[#A7A7A7]">
                    <span>Tax</span>
                    <span className="font-mono-num">{formatPkr(order.tax_amount)}</span>
                  </div>
                )}
                {order.service_charge_amount > 0 && (
                  <div className="flex justify-between text-[#A7A7A7]">
                    <span>Service Charge</span>
                    <span className="font-mono-num">{formatPkr(order.service_charge_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base text-[#F7F4EC] pt-1">
                  <span>Total</span>
                  <span className="font-mono-num text-[#F0D98A]">{formatPkr(order.total_amount)}</span>
                </div>
              </div>
            </div>

            {/* Payment & Verification */}
            <div className="p-5 sm:p-6 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">Payment Details</h2>
                <span className="font-mono-num text-xs font-semibold text-[#F0D98A]">
                  {payment?.status ?? order.payment_status}
                </span>
              </div>

              <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] text-xs space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-[#F7F4EC]">
                  <CreditCard className="w-4 h-4 text-[#D4AF37]" />
                  <span>Method: {order.payment_method}</span>
                </div>
                {payment?.transaction_reference && (
                  <p className="text-[#A7A7A7]">
                    Submitted Ref: <span className="font-mono-num text-[#F7F4EC]">{payment.transaction_reference}</span>
                  </p>
                )}
                <p className="text-[#A7A7A7]">
                  {payment?.status === 'Verified'
                    ? 'Payment confirmed by BITE HUB Owner.'
                    : payment?.status === 'Refunded'
                      ? `Payment refunded${payment.refund_amount > 0 ? ` (${formatPkr(payment.refund_amount)})` : ''}.`
                      : payment?.status === 'Failed'
                        ? 'Previous payment verification failed. Please check your transfer or pay via table cash/QR.'
                        : payment?.status === 'Submitted'
                          ? 'Reference submitted — awaiting manual Owner verification (not marked paid until confirmed).'
                          : order.payment_method === 'Cash on Table'
                            ? 'Please settle cash at your table when served.'
                            : 'Scan QR or send to the BITE HUB account below, then submit your Transaction Reference for manual Owner verification.'}
                </p>
              </div>

              {(order.payment_method === 'Easypaisa' || order.payment_method === 'JazzCash') &&
                payment?.status !== 'Verified' &&
                payment?.status !== 'Refunded' && (
                  <div className="space-y-3">
                    {paymentQrDataUrl && (
                      <div className="flex items-center gap-4 p-3 rounded-lg bg-[#111111] border border-[#2C2923]">
                        <img
                          src={paymentQrDataUrl}
                          alt={`${order.payment_method} payment QR`}
                          className="w-24 h-24 rounded-md bg-[#F7F4EC] p-1 shrink-0"
                        />
                        <div className="text-xs space-y-1">
                          <div className="font-semibold text-[#F7F4EC]">{order.payment_method} Account</div>
                          <div className="text-[#A7A7A7]">
                            Title:{' '}
                            {order.payment_method === 'Easypaisa'
                              ? settings?.easypaisa_account_title
                              : settings?.jazzcash_account_title}
                          </div>
                          <div className="font-mono-num text-[#F0D98A]">
                            {order.payment_method === 'Easypaisa'
                              ? settings?.easypaisa_account_number
                              : settings?.jazzcash_account_number}
                          </div>
                          <div className="font-mono-num text-[#F7F4EC]">Amount: {formatPkr(order.total_amount)}</div>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={64}
                        value={txRef}
                        onChange={(e) => setTxRef(e.target.value)}
                        placeholder="Enter Transaction ID / Ref (4–64 chars)"
                        className="flex-1 rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC] focus:outline-none focus:border-[#D4AF37]"
                      />
                      <button
                        type="button"
                        disabled={submittingRef || txRef.trim().length < 4}
                        onClick={handleSubmitPaymentRef}
                        className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#111111] text-xs font-semibold hover:bg-[#F0D98A] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        {submittingRef ? 'Sending...' : 'Submit Ref'}
                      </button>
                    </div>
                    {refSuccess && <p className="text-xs text-emerald-400">{refSuccess}</p>}
                  </div>
                )}

              {notifications.length > 0 && (
                <div className="pt-2 border-t border-[#2C2923] space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#A7A7A7]">Order Updates</p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="text-xs text-[#A7A7A7] flex justify-between gap-2">
                        <span className="text-[#F7F4EC]">{n.message}</span>
                        <span className="font-mono-num shrink-0">{formatPktDateTime(n.created_at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
