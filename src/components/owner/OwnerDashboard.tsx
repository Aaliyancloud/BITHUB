import {
  BarChart3,
  Bell,
  ChefHat,
  CreditCard,
  DollarSign,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { NotificationRecord, OrderRecord } from '../../types';
import { formatPkr, formatPktDateTime } from '../../utils/format';
import { BiteHubWordmark } from '../BiteHubWordmark';
import { OwnerMenuManager } from './OwnerMenuManager';
import { OwnerExpensesManager, OwnerReportsManager, OwnerSettingsManager } from './OwnerReportsAndSettings';
import { OwnerPaymentsManager, OwnerTablesManager } from './OwnerTablesAndPayments';

type OwnerTab = 'overview' | 'orders' | 'menu' | 'tables' | 'payments' | 'expenses' | 'reports' | 'settings';

interface OwnerDashboardProps {
  token: string;
  owner: { id: number; email: string; name: string };
  onLogout: () => void;
  onBackToSite: () => void;
  onDataMutated: () => void;
}

interface DashboardPayload {
  pktDate: string;
  metrics: {
    todaySales: number;
    todayOrders: number;
    totalRevenue: number;
    pendingOrders: number;
    preparingOrders: number;
    readyOrders: number;
    servedOrders: number;
    completedOrders: number;
    activeTables: number;
    totalTables: number;
    unreadNotifications: number;
  };
  recentOrders: Array<{
    id: number;
    order_number: string;
    table_number: number;
    status: string;
    total_amount: number;
    payment_method: string;
    payment_status: string;
    created_at: string;
  }>;
  recentPayments: Array<{
    id: number;
    order_number: string;
    method: string;
    amount: number;
    transaction_reference: string | null;
    status: string;
    created_at: string;
  }>;
  bestSelling: Array<{ product_name: string; total_qty: number; total_sales: number }>;
  salesChart: Array<{ date: string; sales: number; orders: number }>;
}

const NAV_ITEMS: Array<{ id: OwnerTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ChefHat },
  { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
  { id: 'tables', label: 'Tables & QR', icon: QrCode },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function OwnerDashboard({ token, owner, onLogout, onBackToSite, onDataMutated }: OwnerDashboardProps) {
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Overview + Notifications
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const lastNotifIdRef = useRef<number>(0);

  // Orders Management
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderDateFilter, setOrderDateFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [reasonTarget, setReasonTarget] = useState<{ orderId: number; status: 'Rejected' | 'Cancelled' } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const loadDashboardAndNotifs = useCallback(async () => {
    try {
      const [dashRes, notifRes] = await Promise.all([
        fetch('/api/owner/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/owner/notifications', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (dashRes.status === 401) {
        onLogout();
        return;
      }
      const dashData = await dashRes.json();
      const notifData = await notifRes.json();
      setDashboard(dashData);
      const list: NotificationRecord[] = notifData.notifications || [];
      setNotifications(list);

      if (list.length > 0) {
        const newestId = list[0].id;
        if (
          lastNotifIdRef.current > 0 &&
          newestId > lastNotifIdRef.current &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          new Notification(list[0].title, { body: list[0].message });
        }
        lastNotifIdRef.current = newestId;
      }
    } catch {
      // keep polling gracefully
    }
  }, [token, onLogout]);

  const loadOrders = useCallback(async () => {
    const params = new URLSearchParams();
    if (orderStatusFilter !== 'All') params.set('status', orderStatusFilter);
    if (orderSearch.trim()) params.set('search', orderSearch.trim());
    if (orderDateFilter) params.set('date', orderDateFilter);
    const res = await fetch(`/api/owner/orders?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      onLogout();
      return;
    }
    const data = await res.json();
    const list: OrderRecord[] = data.orders || [];
    setOrders(list);
    if (selectedOrder) {
      const updated = list.find((o) => o.id === selectedOrder.id);
      if (updated) setSelectedOrder(updated);
    }
  }, [token, orderStatusFilter, orderSearch, orderDateFilter, onLogout, selectedOrder]);

  useEffect(() => {
    loadDashboardAndNotifs();
    loadOrders();
    const timer = window.setInterval(() => {
      loadDashboardAndNotifs();
      if (activeTab === 'orders' || activeTab === 'overview') {
        loadOrders();
      }
    }, 6000);
    return () => window.clearInterval(timer);
  }, [loadDashboardAndNotifs, loadOrders, activeTab]);

  const handleMarkNotificationsRead = async () => {
    await fetch('/api/owner/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    loadDashboardAndNotifs();
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setAlertsEnabled(perm === 'granted');
  };

  const handleTransitionOrder = async (orderId: number, targetStatus: string, reason?: string) => {
    setActionError(null);
    const res = await fetch(`/api/owner/orders/${orderId}/transition`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ targetStatus, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionError(data.error || 'Could not update order status.');
      return;
    }
    setReasonTarget(null);
    setReasonText('');
    await Promise.all([loadOrders(), loadDashboardAndNotifs()]);
  };

  const maxChartSales = Math.max(100, ...(dashboard?.salesChart.map((d) => d.sales) ?? [0]));

  return (
    <div className="min-h-screen bg-[#111111] text-[#F7F4EC] flex flex-col lg:flex-row">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#161616] border-r border-[#2C2923] shrink-0 no-print">
        <div className="h-16 px-5 flex items-center justify-between border-b border-[#2C2923]">
          <BiteHubWordmark size="sm" />
        </div>
        <div className="px-4 py-3 border-b border-[#2C2923]">
          <p className="text-xs font-semibold text-[#F7F4EC] truncate">{owner.name}</p>
          <p className="text-[11px] text-[#A7A7A7] truncate">{owner.email}</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                    : 'text-[#A7A7A7] hover:bg-[#1B1B1B] hover:text-[#F7F4EC]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-[#2C2923] space-y-1.5">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs text-[#F0D98A] hover:bg-[#1B1B1B] cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Customer Website</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs text-red-400 hover:bg-red-950/25 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 px-4 sm:px-6 bg-[#161616] border-b border-[#2C2923] flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden w-10 h-10 rounded-md border border-[#2C2923] flex items-center justify-center text-[#F7F4EC] cursor-pointer"
              aria-label="Toggle dashboard navigation"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="text-xs text-[#A7A7A7]">
              Owner Dashboard <span className="mx-1.5">/</span>{' '}
              <span className="text-[#F7F4EC] font-medium capitalize">{activeTab}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 relative">
            {typeof Notification !== 'undefined' && (
              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#2C2923] text-xs text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{alertsEnabled ? 'Desktop Alerts On' : 'Enable Alerts'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#2C2923] text-xs text-[#F7F4EC] hover:border-[#D4AF37] cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#D4AF37]" />
              <span className="font-mono-num">{dashboard?.metrics.unreadNotifications ?? 0}</span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 sm:w-96 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 p-4 z-50 space-y-3 shadow-2xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F7F4EC]">Owner Notifications</span>
                  <button
                    type="button"
                    onClick={handleMarkNotificationsRead}
                    className="text-[11px] text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[#2C2923] text-xs">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-[#A7A7A7]">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`py-2.5 space-y-0.5 ${n.is_read ? 'opacity-65' : ''}`}>
                        <div className="font-semibold text-[#F0D98A]">{n.title}</div>
                        <p className="text-[#F7F4EC]">{n.message}</p>
                        <p className="font-mono-num text-[10px] text-[#A7A7A7]">{formatPktDateTime(n.created_at)}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Mobile Drawer Navigation */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-[#161616] border-b border-[#2C2923] p-3 grid grid-cols-2 gap-2 no-print">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                    activeTab === item.id ? 'bg-[#D4AF37] text-[#111111] font-semibold' : 'bg-[#1B1B1B] text-[#F7F4EC]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={onBackToSite}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs bg-[#1B1B1B] text-[#F0D98A]"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Customer Site</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs bg-[#1B1B1B] text-red-400"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        {/* Active Panel Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[#F7F4EC]">Café Overview</h1>
                  <p className="text-xs text-[#A7A7A7]">
                    Live operations for {dashboard?.pktDate || 'today'} (Pakistan Standard Time)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadDashboardAndNotifs}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C2923] text-xs text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Metrics</span>
                </button>
              </div>

              {/* KPI Grid (100% Real DB Records) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Today&apos;s Sales</span>
                  <div className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F0D98A] mt-1">
                    {formatPkr(dashboard?.metrics.todaySales ?? 0)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Today&apos;s Orders</span>
                  <div className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F7F4EC] mt-1">
                    {dashboard?.metrics.todayOrders ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Total Revenue</span>
                  <div className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F7F4EC] mt-1">
                    {formatPkr(dashboard?.metrics.totalRevenue ?? 0)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Active Tables</span>
                  <div className="font-mono-num text-xl sm:text-2xl font-semibold text-[#F7F4EC] mt-1">
                    {dashboard?.metrics.activeTables ?? 0} / {dashboard?.metrics.totalTables ?? 3}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Pending Orders</span>
                  <div className="font-mono-num text-xl font-semibold text-[#F0D98A] mt-1">
                    {dashboard?.metrics.pendingOrders ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Preparing</span>
                  <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                    {dashboard?.metrics.preparingOrders ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Ready</span>
                  <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                    {dashboard?.metrics.readyOrders ?? 0}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#1B1B1B] border border-[#2C2923]">
                  <span className="text-xs text-[#A7A7A7]">Completed</span>
                  <div className="font-mono-num text-xl font-semibold text-[#F7F4EC] mt-1">
                    {dashboard?.metrics.completedOrders ?? 0}
                  </div>
                </div>
              </div>

              {/* Sales Overview Chart + Best Selling */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">7-Day Sales Overview (PKR)</h2>
                    <DollarSign className="w-4 h-4 text-[#D4AF37]" />
                  </div>
                  <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-48 pt-4">
                    {(dashboard?.salesChart ?? []).map((day) => {
                      const heightPct = Math.max(4, Math.round((day.sales / maxChartSales) * 100));
                      return (
                        <div key={day.date} className="flex flex-col items-center justify-end h-full gap-1.5">
                          <span className="font-mono-num text-[10px] text-[#F0D98A]">
                            {day.sales > 0 ? day.sales.toLocaleString() : '0'}
                          </span>
                          <div className="w-full max-w-[40px] bg-[#111111] border border-[#2C2923] rounded-t-md h-32 flex items-end overflow-hidden">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className="w-full bg-[#D4AF37] transition-all duration-300"
                              title={`${day.date}: ${formatPkr(day.sales)} (${day.orders} orders)`}
                            />
                          </div>
                          <span className="font-mono-num text-[10px] text-[#A7A7A7]">{day.date.slice(5)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-4 p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3">
                  <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">Best-Selling Items</h2>
                  {!dashboard?.bestSelling || dashboard.bestSelling.length === 0 ? (
                    <p className="text-xs text-[#A7A7A7] py-6">
                      No orders have been placed yet. Real item totals will appear here as orders arrive.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#2C2923] text-xs">
                      {dashboard.bestSelling.map((b) => (
                        <div key={b.product_name} className="py-2.5 flex justify-between gap-2">
                          <span className="text-[#F7F4EC] font-medium truncate">{b.product_name}</span>
                          <span className="font-mono-num text-[#F0D98A] shrink-0">
                            {b.total_qty} · {formatPkr(b.total_sales)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Orders & Recent Payments */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs text-[#D4AF37] hover:underline cursor-pointer"
                    >
                      Manage All
                    </button>
                  </div>
                  {!dashboard?.recentOrders || dashboard.recentOrders.length === 0 ? (
                    <p className="text-xs text-[#A7A7A7] py-4">No orders yet.</p>
                  ) : (
                    <div className="divide-y divide-[#2C2923] text-xs">
                      {dashboard.recentOrders.map((o) => (
                        <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono-num font-semibold text-[#F7F4EC]">{o.order_number}</span>
                            <span className="text-[#A7A7A7] ml-2">Table {o.table_number} · {o.status}</span>
                          </div>
                          <span className="font-mono-num text-[#F0D98A]">{formatPkr(o.total_amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#2C2923] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#F7F4EC]">Recent Payments</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('payments')}
                      className="text-xs text-[#D4AF37] hover:underline cursor-pointer"
                    >
                      View Ledger
                    </button>
                  </div>
                  {!dashboard?.recentPayments || dashboard.recentPayments.length === 0 ? (
                    <p className="text-xs text-[#A7A7A7] py-4">No payments recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-[#2C2923] text-xs">
                      {dashboard.recentPayments.map((p) => (
                        <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono-num font-semibold text-[#F7F4EC]">{p.order_number}</span>
                            <span className="text-[#A7A7A7] ml-2">{p.method} · {p.status}</span>
                          </div>
                          <span className="font-mono-num text-[#F0D98A]">{formatPkr(p.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-semibold text-[#F7F4EC]">Order Management</h2>
                  <p className="text-xs text-[#A7A7A7]">
                    Workflow: New → Accepted → Preparing → Ready → Served → Completed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadOrders}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2C2923] text-xs text-[#A7A7A7] hover:text-[#F0D98A] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Queue</span>
                </button>
              </div>

              {actionError && (
                <p className="p-3 rounded-lg bg-red-950/40 border border-red-500/30 text-xs text-red-300">{actionError}</p>
              )}

              {/* Search & Filters */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#A7A7A7] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search order # or table #"
                    className="w-full rounded-lg bg-[#1B1B1B] border border-[#2C2923] pl-9 pr-3 py-2 text-[#F7F4EC]"
                  />
                </div>
                <input
                  type="date"
                  value={orderDateFilter}
                  onChange={(e) => setOrderDateFilter(e.target.value)}
                  className="rounded-lg bg-[#1B1B1B] border border-[#2C2923] px-3 py-2 text-[#F7F4EC]"
                />
                {orderDateFilter && (
                  <button
                    type="button"
                    onClick={() => setOrderDateFilter('')}
                    className="text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    Clear Date
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {['All', 'New', 'Accepted', 'Preparing', 'Ready', 'Served', 'Completed', 'Rejected', 'Cancelled'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setOrderStatusFilter(s)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                      orderStatusFilter === s
                        ? 'bg-[#D4AF37] text-[#111111] font-semibold'
                        : 'bg-[#1B1B1B] text-[#A7A7A7] border border-[#2C2923]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {orders.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#1B1B1B] border border-[#2C2923] text-center text-sm text-[#A7A7A7]">
                  No orders found matching your filters.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 space-y-3">
                    {orders.map((o) => {
                      const isSelected = selectedOrder?.id === o.id;
                      return (
                        <div
                          key={o.id}
                          onClick={() => setSelectedOrder(o)}
                          className={`p-4 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                            isSelected
                              ? 'bg-[#1B1B1B] border-[#D4AF37]'
                              : 'bg-[#1B1B1B] border-[#2C2923] hover:border-[#D4AF37]/45'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-mono-num text-sm font-semibold text-[#F7F4EC]">{o.order_number}</span>
                              <span className="text-xs text-[#F0D98A] ml-2.5 font-semibold">Table {o.table_number}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs">
                              <span className="font-semibold text-[#F0D98A]">{o.status}</span>
                              <span className="font-mono-num font-semibold text-[#F7F4EC]">
                                {formatPkr(o.total_amount)}
                              </span>
                            </div>
                          </div>

                          <div className="text-xs text-[#A7A7A7]">
                            {o.items?.map((it) => `${it.quantity}× ${it.product_name}${it.variant_name ? ` (${it.variant_name})` : ''}`).join(' · ')}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2C2923] text-xs">
                            <span className="font-mono-num text-[#A7A7A7]">
                              {formatPktDateTime(o.created_at)} · {o.payment_method} ({o.payment_status})
                            </span>

                            <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                              {o.status === 'New' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleTransitionOrder(o.id, 'Accepted')}
                                    className="px-3 py-1.5 rounded bg-[#D4AF37] text-[#111111] font-semibold cursor-pointer"
                                  >
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setReasonTarget({ orderId: o.id, status: 'Rejected' })}
                                    className="px-3 py-1.5 rounded border border-red-500/40 text-red-400 cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {o.status === 'Accepted' && (
                                <button
                                  type="button"
                                  onClick={() => handleTransitionOrder(o.id, 'Preparing')}
                                  className="px-3 py-1.5 rounded bg-[#D4AF37] text-[#111111] font-semibold cursor-pointer"
                                >
                                  Start Preparing
                                </button>
                              )}
                              {o.status === 'Preparing' && (
                                <button
                                  type="button"
                                  onClick={() => handleTransitionOrder(o.id, 'Ready')}
                                  className="px-3 py-1.5 rounded bg-[#D4AF37] text-[#111111] font-semibold cursor-pointer"
                                >
                                  Mark Ready
                                </button>
                              )}
                              {o.status === 'Ready' && (
                                <button
                                  type="button"
                                  onClick={() => handleTransitionOrder(o.id, 'Served')}
                                  className="px-3 py-1.5 rounded bg-[#D4AF37] text-[#111111] font-semibold cursor-pointer"
                                >
                                  Mark Served
                                </button>
                              )}
                              {o.status === 'Served' && (
                                <button
                                  type="button"
                                  onClick={() => handleTransitionOrder(o.id, 'Completed')}
                                  className="px-3 py-1.5 rounded bg-emerald-500 text-[#111111] font-semibold cursor-pointer"
                                >
                                  Complete Order
                                </button>
                              )}
                              {['New', 'Accepted', 'Preparing', 'Ready'].includes(o.status) && (
                                <button
                                  type="button"
                                  onClick={() => setReasonTarget({ orderId: o.id, status: 'Cancelled' })}
                                  className="px-2.5 py-1.5 rounded border border-[#2C2923] text-[#A7A7A7] hover:text-red-400 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Order Detail Inspector */}
                  <div className="lg:col-span-5">
                    {selectedOrder ? (
                      <div className="p-5 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 space-y-4 sticky top-6 text-xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">
                              {selectedOrder.order_number}
                            </h3>
                            <p className="text-[#A7A7A7]">
                              Table {selectedOrder.table_number} · {selectedOrder.status}
                            </p>
                          </div>
                          <span className="font-mono-num text-base font-semibold text-[#F0D98A]">
                            {formatPkr(selectedOrder.total_amount)}
                          </span>
                        </div>

                        {selectedOrder.special_instructions && (
                          <div className="p-3 rounded bg-[#111111] border border-[#D4AF37]/25 text-[#F0D98A]">
                            Table Note: {selectedOrder.special_instructions}
                          </div>
                        )}

                        <div className="divide-y divide-[#2C2923]">
                          {selectedOrder.items?.map((item) => (
                            <div key={item.id} className="py-2.5 flex justify-between gap-2">
                              <div>
                                <div className="font-semibold text-[#F7F4EC]">
                                  {item.quantity}× {item.product_name}
                                </div>
                                {item.variant_name && <div className="text-[#A7A7A7]">Size: {item.variant_name}</div>}
                                {item.addons.length > 0 && (
                                  <div className="text-[#A7A7A7]">Add-ons: {item.addons.map((a) => a.name).join(', ')}</div>
                                )}
                                {item.special_instructions && (
                                  <div className="text-[#F0D98A]">Prep: {item.special_instructions}</div>
                                )}
                              </div>
                              <span className="font-mono-num text-[#F0D98A]">{formatPkr(item.line_total)}</span>
                            </div>
                          ))}
                        </div>

                        {selectedOrder.history && selectedOrder.history.length > 0 && (
                          <div className="pt-3 border-t border-[#2C2923] space-y-1.5">
                            <p className="font-semibold text-[#A7A7A7] uppercase tracking-wider">Status History</p>
                            {selectedOrder.history.map((h) => (
                              <div key={h.id} className="flex justify-between gap-2 text-[#A7A7A7]">
                                <span>
                                  <strong className="text-[#F7F4EC]">{h.to_status}</strong>
                                  {h.note ? ` — ${h.note}` : ''}
                                </span>
                                <span className="font-mono-num shrink-0">{formatPktDateTime(h.created_at)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 rounded-xl bg-[#1B1B1B] border border-[#2C2923] text-center text-xs text-[#A7A7A7]">
                        Select an order from the queue to inspect full customizations and status history.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Reason Modal for Reject / Cancel */}
              {reasonTarget && (
                <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleTransitionOrder(reasonTarget.orderId, reasonTarget.status, reasonText.trim());
                    }}
                    className="w-full max-w-md p-6 rounded-xl bg-[#1B1B1B] border border-[#D4AF37]/30 space-y-4 text-xs"
                  >
                    <h3 className="font-display text-2xl font-semibold text-[#F7F4EC]">
                      {reasonTarget.status} Order
                    </h3>
                    <p className="text-[#A7A7A7]">Provide a reason for the customer and audit log.</p>
                    <input
                      type="text"
                      value={reasonText}
                      onChange={(e) => setReasonText(e.target.value)}
                      required
                      placeholder="e.g., Item out of stock / Customer requested cancellation"
                      className="w-full rounded-lg bg-[#111111] border border-[#2C2923] px-3 py-2.5 text-[#F7F4EC]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setReasonTarget(null);
                          setReasonText('');
                        }}
                        className="px-4 py-2 rounded border border-[#2C2923] text-[#A7A7A7] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded bg-red-500 text-white font-semibold cursor-pointer"
                      >
                        Confirm {reasonTarget.status}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {activeTab === 'menu' && (
            <OwnerMenuManager
              token={token}
              onMenuMutated={onDataMutated}
              onPreviewCustomerMenu={onBackToSite}
            />
          )}

          {activeTab === 'tables' && <OwnerTablesManager token={token} />}
          {activeTab === 'payments' && <OwnerPaymentsManager token={token} />}
          {activeTab === 'expenses' && <OwnerExpensesManager token={token} />}
          {activeTab === 'reports' && <OwnerReportsManager token={token} />}
          {activeTab === 'settings' && (
            <OwnerSettingsManager token={token} onSettingsUpdated={onDataMutated} />
          )}
        </main>
      </div>
    </div>
  );
}
