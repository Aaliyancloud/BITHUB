import { CheckCircle2, Edit3, Lock, Minus, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BusinessSettings, CartItem, DiningTable } from '../types';
import { formatPkr } from '../utils/format';

interface CartCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  settings: BusinessSettings | null;
  tables: DiningTable[];
  selectedTableNumber: number | null;
  qrLocked: boolean;
  qrToken: string | null;
  onSelectTable: (tableNum: number) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onEditItem: (item: CartItem) => void;
  onOrderCreated: (orderNumber: string, orderAccessToken: string, tableNumber: number) => void;
}

export function CartCheckoutDrawer({
  open,
  onClose,
  cart,
  settings,
  tables,
  selectedTableNumber,
  qrLocked,
  qrToken,
  onSelectTable,
  onUpdateQty,
  onRemoveItem,
  onEditItem,
  onOrderCreated,
}: CartCheckoutDrawerProps) {
  const [paymentMethod, setPaymentMethod] = useState<string>('Easypaisa');
  const [transactionReference, setTransactionReference] = useState('');
  const [orderInstructions, setOrderInstructions] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [serverTotals, setServerTotals] = useState<{
    subtotal: number;
    taxAmount: number;
    serviceChargeAmount: number;
    totalAmount: number;
  } | null>(null);

  // Sync default payment method with enabled settings
  useEffect(() => {
    if (!settings) return;
    const enabled: string[] = [];
    if (settings.easypaisa_enabled) enabled.push('Easypaisa');
    if (settings.jazzcash_enabled) enabled.push('JazzCash');
    if (settings.cash_enabled) enabled.push('Cash on Table');
    if (enabled.length > 0 && !enabled.includes(paymentMethod)) {
      setPaymentMethod(enabled[0]);
    }
  }, [settings, paymentMethod]);

  const cartSignature = JSON.stringify(
    cart.map((c) => ({
      k: c.cartKey,
      q: c.quantity,
      i: c.specialInstructions,
    }))
  );

  // Reset idempotency key when cart items, table, or payment method change meaningfully
  useEffect(() => {
    setIdempotencyKey(crypto.randomUUID());
  }, [cartSignature, selectedTableNumber, paymentMethod]);

  // Validate totals on backend whenever cart opens or changes
  useEffect(() => {
    if (!open || cart.length === 0) {
      setServerTotals(null);
      return;
    }
    let cancelled = false;
    fetch('/api/orders/validate-cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((c) => ({
          productId: c.productId,
          variantId: c.variantId,
          addonIds: c.addons.map((a) => a.id),
          quantity: c.quantity,
          specialInstructions: c.specialInstructions,
        })),
      }),
    })
      .then(async (r) => {
        const contentType = r.headers.get('content-type') || '';
        if (!r.ok || !contentType.includes('application/json')) return null;
        return r.json();
      })
      .then((data) => {
        if (data && !cancelled && !data.error) {
          setServerTotals({
            subtotal: data.subtotal,
            taxAmount: data.taxAmount,
            serviceChargeAmount: data.serviceChargeAmount,
            totalAmount: data.totalAmount,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, cart]);

  if (!open) return null;

  const clientSubtotal = cart.reduce((sum, item) => {
    const addons = item.addons.reduce((s, a) => s + a.price, 0);
    return sum + (item.unitPrice + addons) * item.quantity;
  }, 0);

  const subtotal = serverTotals ? serverTotals.subtotal : clientSubtotal;
  const taxAmount = serverTotals ? serverTotals.taxAmount : 0;
  const serviceChargeAmount = serverTotals ? serverTotals.serviceChargeAmount : 0;
  const finalTotal = serverTotals ? serverTotals.totalAmount : clientSubtotal;

  const paymentMethods: Array<{ id: string; label: string; subtitle: string }> = [];
  if (settings?.easypaisa_enabled) {
    paymentMethods.push({
      id: 'Easypaisa',
      label: 'Easypaisa',
      subtitle: `${settings.easypaisa_account_title} · ${settings.easypaisa_account_number}`,
    });
  }
  if (settings?.jazzcash_enabled) {
    paymentMethods.push({
      id: 'JazzCash',
      label: 'JazzCash',
      subtitle: `${settings.jazzcash_account_title} · ${settings.jazzcash_account_number}`,
    });
  }
  if (settings?.cash_enabled) {
    paymentMethods.push({
      id: 'Cash on Table',
      label: 'Cash on Table',
      subtitle: 'Pay Owner at table after serving',
    });
  }

  const handleConfirmOrder = async () => {
    setErrorMsg(null);
    if (!qrLocked || !qrToken || !selectedTableNumber) {
      setErrorMsg('Please scan the QR code on your dining table (Table 1, 2, or 3) before confirming your order.');
      return;
    }
    if (cart.length === 0) {
      setErrorMsg('Your bag is empty.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableNumber: selectedTableNumber,
          qrToken,
          idempotencyKey,
          paymentMethod,
          transactionReference: paymentMethod === 'Cash on Table' ? '' : transactionReference.trim(),
          specialInstructions: orderInstructions.trim(),
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            addonIds: c.addons.map((a) => a.id),
            quantity: c.quantity,
            specialInstructions: c.specialInstructions,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit order.');
        return;
      }

      setTransactionReference('');
      setOrderInstructions('');
      setIdempotencyKey(crypto.randomUUID());
      onOrderCreated(data.orderNumber, data.orderAccessToken, selectedTableNumber);
    } catch {
      setErrorMsg('Network error while submitting order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75" role="dialog" aria-modal="true" aria-label="Order bag and checkout">
      <div className="w-full max-w-md h-full bg-[#1B1B1B] border-l border-[#D4AF37]/25 flex flex-col text-[#F7F4EC]">
        <div className="px-5 py-4 border-b border-[#D4AF37]/20 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">Your Dine-In Order</h2>
            <p className="text-xs text-[#A7A7A7]">Dine-in only · BITE HUB Lodhran</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="w-10 h-10 rounded-md border border-[#2C2923] flex items-center justify-center text-[#A7A7A7] hover:text-[#F7F4EC] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Table Identification */}
          <div className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A7A7A7]">
                Table Identification
              </span>
              {qrLocked && (
                <span className="inline-flex items-center gap-1 text-xs text-[#F0D98A]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>QR Verified</span>
                </span>
              )}
            </div>

            {qrLocked && selectedTableNumber ? (
              <div className="text-sm font-medium text-[#F7F4EC]">
                Seated at <span className="text-[#D4AF37] font-semibold">Table {selectedTableNumber}</span> (locked via table QR code)
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#F0D98A]">Table QR Scan Required</p>
                <p className="text-xs text-[#A7A7A7] leading-relaxed">
                  For dine-in security, orders can only be submitted after scanning the QR code placed on Table 1, 2, or 3.
                </p>
              </div>
            )}
          </div>

          {/* Cart Items */}
          {cart.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="font-display text-xl text-[#F7F4EC]">Your bag is empty</p>
              <p className="text-xs text-[#A7A7A7]">Browse the BITE HUB menu and add items for your table.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map((item) => {
                const unitWithAddons = item.unitPrice + item.addons.reduce((s, a) => s + a.price, 0);
                return (
                  <div key={item.cartKey} className="p-3.5 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#F7F4EC] truncate">{item.productName}</h3>
                        <div className="text-xs text-[#A7A7A7] flex flex-wrap gap-x-2">
                          {item.variantName && <span>Size: {item.variantName}</span>}
                          {item.addons.length > 0 && (
                            <span>Add-ons: {item.addons.map((a) => a.name).join(', ')}</span>
                          )}
                        </div>
                        {item.specialInstructions && (
                          <p className="text-xs text-[#F0D98A]/85 mt-1">Note: {item.specialInstructions}</p>
                        )}
                      </div>
                      <span className="font-mono-num text-sm font-semibold text-[#F0D98A] shrink-0">
                        {formatPkr(unitWithAddons * item.quantity)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#2C2923] rounded-md bg-[#1B1B1B]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, -1)}
                          className="w-9 h-9 flex items-center justify-center text-[#A7A7A7] hover:text-[#F7F4EC] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono-num w-7 text-center text-xs font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, 1)}
                          className="w-9 h-9 flex items-center justify-center text-[#A7A7A7] hover:text-[#F7F4EC] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="inline-flex items-center gap-1 text-xs text-[#A7A7A7] hover:text-[#F0D98A] px-2 py-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.cartKey)}
                          className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 px-2 py-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Order Notes */}
              <div>
                <label htmlFor="order-note" className="block text-xs font-semibold uppercase tracking-wider text-[#A7A7A7] mb-1.5">
                  Table Note (Optional)
                </label>
                <input
                  id="order-note"
                  type="text"
                  maxLength={300}
                  value={orderInstructions}
                  onChange={(e) => setOrderInstructions(e.target.value)}
                  placeholder="Any table-wide note for the kitchen"
                  className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] placeholder:text-[#A7A7A7]/50 focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Payment Method */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold uppercase tracking-wider text-[#A7A7A7]">
                  Payment Method
                </span>
                <div className="space-y-2">
                  {paymentMethods.map((pm) => {
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F7F4EC]'
                            : 'bg-[#111111] border-[#2C2923] text-[#A7A7A7] hover:border-[#D4AF37]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#F7F4EC]">{pm.label}</span>
                          {active && <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />}
                        </div>
                        <p className="text-xs text-[#A7A7A7] mt-0.5">{pm.subtitle}</p>
                      </button>
                    );
                  })}
                </div>

                {(paymentMethod === 'Easypaisa' || paymentMethod === 'JazzCash') && (
                  <div className="p-3 rounded-lg bg-[#111111] border border-[#2C2923] space-y-2">
                    <p className="text-xs text-[#A7A7A7] leading-relaxed">
                      You can pay via {paymentMethod} QR after confirming your order, or enter your Transaction ID below if you have already transferred. Owner verifies all mobile wallet payments manually.
                    </p>
                    <input
                      type="text"
                      maxLength={64}
                      value={transactionReference}
                      onChange={(e) => setTransactionReference(e.target.value)}
                      placeholder="Optional: Transaction ID / Ref (4–64 chars)"
                      className="w-full rounded-md bg-[#1B1B1B] border border-[#2C2923] px-3 py-2 text-xs text-[#F7F4EC] placeholder:text-[#A7A7A7]/50 focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Checkout Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-[#D4AF37]/20 bg-[#111111] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#A7A7A7]">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatPkr(subtotal)}</span>
              </div>
              {settings?.tax_enabled && (
                <div className="flex justify-between text-[#A7A7A7]">
                  <span>Tax ({settings.tax_rate}%)</span>
                  <span className="font-mono-num">{formatPkr(taxAmount)}</span>
                </div>
              )}
              {settings?.service_charge_enabled && (
                <div className="flex justify-between text-[#A7A7A7]">
                  <span>Service Charge ({settings.service_charge_rate}%)</span>
                  <span className="font-mono-num">{formatPkr(serviceChargeAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-[#F7F4EC] pt-1.5 border-t border-[#2C2923]">
                <span>Final Payable</span>
                <span className="font-mono-num text-[#F0D98A]">{formatPkr(finalTotal)}</span>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-red-400 bg-red-950/40 border border-red-500/30 rounded-md px-3 py-2">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={submitting || !qrLocked || !qrToken || !selectedTableNumber}
              onClick={handleConfirmOrder}
              className="w-full min-h-[46px] rounded-lg bg-[#D4AF37] text-[#111111] font-semibold text-sm hover:bg-[#F0D98A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {submitting
                ? 'Confirming Order...'
                : !qrLocked || !qrToken || !selectedTableNumber
                  ? 'Scan Table QR to Confirm Order'
                  : `Confirm Order · ${formatPkr(finalTotal)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
