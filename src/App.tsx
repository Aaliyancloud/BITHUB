import { useCallback, useEffect, useState } from 'react';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { CustomerLandingAndMenu } from './components/CustomerLandingAndMenu';
import { CustomerNavbar } from './components/CustomerNavbar';
import { InitialBrandLoader } from './components/InitialBrandLoader';
import { OrderTracker } from './components/OrderTracker';
import { ProductDetailModal } from './components/ProductDetailModal';
import { OwnerAuthGate } from './components/owner/OwnerAuthGate';
import { OwnerDashboard } from './components/owner/OwnerDashboard';
import { getStaticBootstrapFallback } from './data/fallbackMenu';
import { scrollWithGlobalLenis, useGlobalLenis } from './hooks/useLenisAndScrollAnimations';
import type {
  BusinessSettings,
  CafeStatus,
  CartItem,
  Category,
  DiningTable,
  Product,
  SavedCustomerOrderRef,
} from './types';

const CART_STORAGE_KEY = 'bitehub_cart_v1';
const ORDERS_STORAGE_KEY = 'bitehub_customer_orders_v1';

export default function App() {
  const [view, setView] = useState<'landing' | 'tracker' | 'owner'>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('table') && params.get('token')) {
      return 'landing';
    }
    return window.location.pathname.startsWith('/owner') ? 'owner' : 'landing';
  });

  // Global Lenis smooth scrolling active across customer views (disabled in Owner Dashboard)
  useGlobalLenis(view !== 'owner');

  // Bootstrap Data
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [cafeStatus, setCafeStatus] = useState<CafeStatus | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [showIntroLoader, setShowIntroLoader] = useState(true);

  // QR Table Session State
  const [selectedTableNumber, setSelectedTableNumber] = useState<number | null>(null);
  const [qrLocked, setQrLocked] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  // Cart & Modals
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = sessionStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null);

  // Customer Order Tracking (persisted locally for this customer's browser)
  const [savedOrders, setSavedOrders] = useState<SavedCustomerOrderRef[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedCustomerOrderRef[]) : [];
    } catch {
      return [];
    }
  });
  const [activeOrderRef, setActiveOrderRef] = useState<SavedCustomerOrderRef | null>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as SavedCustomerOrderRef[]) : [];
      return parsed[0] ?? null;
    } catch {
      return null;
    }
  });

  // Owner Auth Session (held strictly in JS memory — never localStorage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerUser, setOwnerUser] = useState<{ id: number; email: string; name: string } | null>(null);
  const [scrollRequest, setScrollRequest] = useState<{ sectionId: string; nonce: number } | null>(null);

  const loadPublicBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('Backend API unavailable');
      }
      const data = await res.json();
      if (!Array.isArray(data.categories) || data.categories.length === 0) {
        throw new Error('Menu payload empty');
      }
      setSettings(data.settings ?? null);
      setCafeStatus(data.cafeStatus ?? null);
      setCategories(data.categories ?? []);
      setProducts(data.products ?? []);
      setTables(data.tables ?? []);
    } catch {
      const fallback = getStaticBootstrapFallback();
      setSettings(fallback.settings);
      setCafeStatus(fallback.cafeStatus);
      setCategories(fallback.categories);
      setProducts(fallback.products);
      setTables(fallback.tables);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublicBootstrap();
  }, [loadPublicBootstrap]);

  // Verify table QR query parameters if present (?table=1&token=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tableParam = params.get('table');
    const tokenParam = params.get('token');
    if (tableParam && tokenParam) {
      setView('landing');
      fetch(`/api/public/tables/verify?table=${encodeURIComponent(tableParam)}&token=${encodeURIComponent(tokenParam)}`)
        .then(async (res) => {
          const contentType = res.headers.get('content-type') || '';
          if (!contentType.includes('application/json')) {
            return;
          }
          const data = await res.json();
          if (res.ok && data.valid) {
            setSelectedTableNumber(data.table.table_number);
            setQrLocked(true);
            setQrToken(tokenParam);
            setQrError(null);
          } else {
            setQrError(data.error || 'Invalid table QR code.');
          }
        })
        .catch(() => setQrError('Could not verify table QR code.'));
    }
  }, []);

  // Persist cart during navigation
  useEffect(() => {
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(savedOrders));
    } catch {
      // ignore
    }
  }, [savedOrders]);

  const handleNavigate = (target: 'landing' | 'tracker', sectionId?: string) => {
    const wasLanding = view === 'landing';
    setView(target);
    if (target === 'landing' && sectionId) {
      if (wasLanding) {
        scrollWithGlobalLenis(sectionId);
      } else {
        window.setTimeout(() => {
          setScrollRequest({ sectionId, nonce: Date.now() });
        }, 40);
      }
    } else if (target !== 'landing') {
      scrollWithGlobalLenis('top');
    }
  };

  const handleAddToCart = (newItem: CartItem, replaceCartKey?: string) => {
    setCart((prev) => {
      const baseList = replaceCartKey ? prev.filter((item) => item.cartKey !== replaceCartKey) : prev;
      const existing = baseList.find((item) => item.cartKey === newItem.cartKey);
      if (existing) {
        return baseList.map((item) =>
          item.cartKey === newItem.cartKey ? { ...item, quantity: item.quantity + newItem.quantity } : item
        );
      }
      return [...baseList, newItem];
    });
    setEditingCartItem(null);
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleEditCartItem = (item: CartItem) => {
    const product = products.find((p) => p.id === item.productId);
    if (!product) return;
    setCartOpen(false);
    setEditingCartItem(item);
    setActiveProduct(product);
  };

  const handleOrderCreated = (orderNumber: string, orderAccessToken: string, tableNumber: number) => {
    const newRef: SavedCustomerOrderRef = {
      orderNumber,
      orderAccessToken,
      tableNumber,
      createdAt: new Date().toISOString(),
    };
    setSavedOrders((prev) => [newRef, ...prev.filter((r) => r.orderNumber !== orderNumber)].slice(0, 12));
    setActiveOrderRef(newRef);
    setCart([]);
    setCartOpen(false);
    setView('tracker');
    scrollWithGlobalLenis('top');
  };

  const handleOwnerLogout = async () => {
    if (ownerToken) {
      await fetch('/api/owner/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      }).catch(() => {});
    }
    setOwnerToken(null);
    setOwnerUser(null);
  };

  const returnToCustomerSite = () => {
    if (window.location.pathname.startsWith('/owner')) {
      window.history.replaceState(null, '', '/');
    }
    loadPublicBootstrap();
    setView('landing');
  };

  if (view === 'owner') {
    if (!ownerToken || !ownerUser) {
      return (
        <OwnerAuthGate
          onAuthenticated={(tok, usr) => {
            setOwnerToken(tok);
            setOwnerUser(usr);
          }}
          onBackToSite={returnToCustomerSite}
        />
      );
    }

    return (
      <OwnerDashboard
        token={ownerToken}
        owner={ownerUser}
        onLogout={handleOwnerLogout}
        onBackToSite={returnToCustomerSite}
        onDataMutated={loadPublicBootstrap}
      />
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const categoryNameMap = new Map(categories.map((c) => [c.id, c.name]));

  return (
    <div className="min-h-screen bg-[#111111] text-[#F7F4EC]">
      {showIntroLoader && (
        <InitialBrandLoader ready={!loading} onComplete={() => setShowIntroLoader(false)} />
      )}
      <CustomerNavbar
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onNavigate={handleNavigate}
        activeView={view}
      />

      {qrError && (
        <div className="bg-red-950/60 border-b border-red-500/30 text-red-200 text-xs px-4 py-2.5 text-center">
          {qrError}
        </div>
      )}

      {loading ? (
        <div className="max-w-[1200px] mx-auto px-4 py-24 text-center text-sm text-[#A7A7A7]">
          Loading BITE HUB menu...
        </div>
      ) : view === 'tracker' ? (
        <OrderTracker
          activeOrderRef={activeOrderRef}
          savedOrders={savedOrders}
          settings={settings}
          onSelectOrder={(ref) => setActiveOrderRef(ref)}
          onBackToMenu={() => handleNavigate('landing', 'menu')}
        />
      ) : (
        <CustomerLandingAndMenu
          settings={settings}
          cafeStatus={cafeStatus}
          categories={categories}
          products={products}
          tables={tables}
          selectedTableNumber={selectedTableNumber}
          qrLocked={qrLocked}
          scrollRequest={scrollRequest}
          onSelectTable={(tNum) => {
            if (!qrLocked) setSelectedTableNumber(tNum);
          }}
          onSelectProduct={(p) => {
            setEditingCartItem(null);
            setActiveProduct(p);
          }}
          onOpenTracker={() => setView('tracker')}
        />
      )}

      <ProductDetailModal
        product={activeProduct}
        categoryName={activeProduct ? categoryNameMap.get(activeProduct.category_id) : undefined}
        initialItem={editingCartItem}
        onClose={() => {
          setActiveProduct(null);
          setEditingCartItem(null);
        }}
        onAddToCart={handleAddToCart}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        settings={settings}
        tables={tables}
        selectedTableNumber={selectedTableNumber}
        qrLocked={qrLocked}
        qrToken={qrToken}
        onSelectTable={(tNum) => {
          if (!qrLocked) setSelectedTableNumber(tNum);
        }}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onEditItem={handleEditCartItem}
        onOrderCreated={handleOrderCreated}
      />
    </div>
  );
}
