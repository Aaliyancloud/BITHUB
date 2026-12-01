import { AlertCircle, Minus, Plus, Utensils, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CartItem, Product } from '../types';
import { formatPkr } from '../utils/format';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName?: string;
  initialItem?: CartItem | null;
  onClose: () => void;
  onAddToCart: (item: CartItem, replaceCartKey?: string) => void;
}

export function ProductDetailModal({
  product,
  categoryName,
  initialItem,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
    if (!product) return;
    if (initialItem) {
      setSelectedVariantId(initialItem.variantId);
      setSelectedAddonIds(initialItem.addons.map((a) => a.id));
      setQuantity(initialItem.quantity);
      setInstructions(initialItem.specialInstructions);
    } else {
      setSelectedVariantId(product.variants.length > 0 ? product.variants[0].id : null);
      setSelectedAddonIds([]);
      setQuantity(1);
      setInstructions('');
    }
  }, [product, initialItem]);

  if (!product) return null;

  const activeVariant =
    product.variants.length > 0
      ? product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0]
      : null;

  const unitPrice = activeVariant ? activeVariant.price : product.base_price ?? 0;
  const chosenAddons = product.addons.filter((a) => selectedAddonIds.includes(a.id));
  const addonsSum = chosenAddons.reduce((sum, a) => sum + a.price, 0);
  const totalPrice = (unitPrice + addonsSum) * quantity;

  const toggleAddon = (id: number) => {
    setSelectedAddonIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirm = () => {
    const addonKey = [...selectedAddonIds].sort((a, b) => a - b).join(',');
    const cleanNote = instructions.trim();
    const cartKey = `${product.id}-${activeVariant ? activeVariant.id : 'base'}-${addonKey}-${cleanNote}`;

    onAddToCart(
      {
        cartKey,
        productId: product.id,
        productName: product.name,
        imageUrl: product.image_url,
        variantId: activeVariant ? activeVariant.id : null,
        variantName: activeVariant ? activeVariant.name : null,
        unitPrice,
        addons: chosenAddons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
        quantity,
        specialInstructions: cleanNote,
      },
      initialItem?.cartKey
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#1B1B1B] border border-[#D4AF37]/30 rounded-t-xl sm:rounded-xl text-[#F7F4EC]">
        <div className="relative h-56 sm:h-64 bg-[#111111] border-b border-[#D4AF37]/15">
          {product.image_url && !imgError ? (
            <img
              src={product.image_url}
              alt={product.name}
              referrerPolicy="no-referrer"
              decoding="async"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1B1B1B] to-[#111111] px-6 text-center">
              <Utensils className="w-8 h-8 text-[#D4AF37]/60" aria-hidden="true" />
              <span className="font-display text-xl text-[#F7F4EC]">{product.name}</span>
              <span className="text-xs text-[#A7A7A7]">Photograph unavailable</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1B1B1B] via-transparent to-black/30 pointer-events-none" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-[#111111]/90 border border-[#D4AF37]/30 text-[#F7F4EC] flex items-center justify-center hover:border-[#D4AF37] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div>
            {categoryName && (
              <p className="text-xs text-[#A7A7A7] tracking-wide mb-1">{categoryName}</p>
            )}
            <div className="flex items-start justify-between gap-4">
              <h2 id="product-modal-title" className="font-display text-2xl sm:text-3xl font-semibold text-[#F7F4EC]">
                {product.name}
              </h2>
              <span className="font-mono-num text-lg font-semibold text-[#F0D98A] whitespace-nowrap shrink-0">
                {formatPkr(unitPrice)}
              </span>
            </div>

            {product.description ? (
              <p className="mt-2 text-sm text-[#A7A7A7] leading-relaxed">{product.description}</p>
            ) : (
              <p className="mt-2 text-xs text-[#A7A7A7]/75 italic">
                Description awaiting Owner input
              </p>
            )}

            {product.needs_clarification && product.clarification_note && (
              <div className="mt-3 p-3 rounded-lg bg-[#111111] border border-[#D4AF37]/30 flex items-start gap-2.5 text-xs text-[#F0D98A]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D4AF37]" />
                <span>{product.clarification_note}</span>
              </div>
            )}
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-[#A7A7A7] uppercase mb-2.5">
                Select Size
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {product.variants.map((v) => {
                  const selected = activeVariant?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F7F4EC]'
                          : 'bg-[#111111] border-[#2C2923] text-[#A7A7A7] hover:border-[#D4AF37]/50'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{v.name}</div>
                      <div className="font-mono-num text-xs text-[#F0D98A] mt-0.5">{formatPkr(v.price)}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add-ons (only shown when Owner configured add-ons) */}
          {product.addons.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-[#A7A7A7] uppercase mb-2.5">
                Optional Add-ons
              </h3>
              <div className="space-y-2">
                {product.addons.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-sm transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#F7F4EC]'
                          : 'bg-[#111111] border-[#2C2923] text-[#A7A7A7] hover:border-[#D4AF37]/40'
                      }`}
                    >
                      <span>{addon.name}</span>
                      <span className="font-mono-num text-xs text-[#F0D98A]">+{formatPkr(addon.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Preparation Instructions */}
          {product.allow_instructions && (
            <div>
              <label htmlFor="item-instructions" className="block text-xs font-semibold tracking-wider text-[#A7A7A7] uppercase mb-2">
                Special Preparation Instructions (Optional)
              </label>
              <textarea
                id="item-instructions"
                rows={2}
                maxLength={240}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g., Less spicy, extra crispy crust, no onions"
                className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3.5 py-2.5 text-sm text-[#F7F4EC] placeholder:text-[#A7A7A7]/50 focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {/* Quantity + Add Action */}
          <div className="pt-2 border-t border-[#D4AF37]/15 flex items-center justify-between gap-4">
            <div className="inline-flex items-center border border-[#2C2923] rounded-lg bg-[#111111]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 flex items-center justify-center text-[#F7F4EC] hover:text-[#D4AF37] cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-mono-num w-8 text-center text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                className="w-11 h-11 flex items-center justify-center text-[#F7F4EC] hover:text-[#D4AF37] cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!product.is_available}
              onClick={handleConfirm}
              className="flex-1 min-h-[46px] px-5 py-2.5 rounded-lg bg-[#D4AF37] border-b-[3px] border-[#9A7818] text-[#111111] font-semibold text-sm hover:bg-[#F0D98A] active:translate-y-[1px] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>{initialItem ? 'Update Bite' : 'Add to Order Bag'}</span>
              <span className="font-mono-num">· {formatPkr(totalPrice)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
