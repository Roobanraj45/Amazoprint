import Link from 'next/link';
import { format } from 'date-fns';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Factory,
  FileSpreadsheet,
  FolderKanban,
  Layers,
  Package,
  Palette,
  Receipt,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Trophy,
  Truck,
  Users,
} from 'lucide-react';
import { getAdminDashboardSummary } from '@/app/actions/dashboard-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-sky-50 text-sky-700 border-sky-200',
  processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  quality_check: 'bg-purple-50 text-purple-700 border-purple-200',
  shipped: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default async function AdminDashboard() {
  const data = await getAdminDashboardSummary();

  const deliveredCount = data.statusBreakdown['delivered'] || 0;
  const activeOrdersCount =
    (data.statusBreakdown['pending'] || 0) +
    (data.statusBreakdown['confirmed'] || 0) +
    (data.statusBreakdown['processing'] || 0) +
    (data.statusBreakdown['quality_check'] || 0);
  const fulfillmentRate =
    data.totalOrders > 0 ? Math.round((deliveredCount / data.totalOrders) * 100) : 0;

  const pendingActions = [
    {
      label: 'Pending Printers',
      count: data.pendingPrinters,
      href: '/admin/printers',
      icon: Factory,
      tone: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      label: 'Pending Price Lists',
      count: data.pendingPriceLists,
      href: '/admin/printer-price-lists',
      icon: FileSpreadsheet,
      tone: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    {
      label: 'Pending Freelancers',
      count: data.pendingFreelancers,
      href: '/admin/users',
      icon: Palette,
      tone: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      label: 'Pending Suggestions',
      count: data.pendingProposals,
      href: '/admin/printer-proposals',
      icon: Sparkles,
      tone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
  ];

  const kpis = [
    {
      title: 'Total Revenue',
      value: `₹${data.totalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
      sub: `Avg order ₹${data.averageOrderValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
      icon: DollarSign,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      title: "Today's Revenue",
      value: `₹${data.todayRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`,
      sub: `${data.todayOrders} order(s) today`,
      icon: TrendingUp,
      accent: 'bg-blue-50 text-blue-600',
    },
    {
      title: 'Orders & Fulfillment',
      value: `${data.totalOrders}`,
      sub: `${activeOrdersCount} active • ${fulfillmentRate}% delivered`,
      icon: Package,
      accent: 'bg-indigo-50 text-indigo-600',
    },
    {
      title: 'Catalog Hierarchy',
      value: `${data.productsCount} Products`,
      sub: `${data.collectionsCount} collections • ${data.subProductsCount} sub-products`,
      icon: FolderKanban,
      accent: 'bg-purple-50 text-purple-600',
    },
    {
      title: 'Users & Designers',
      value: `${data.clientsCount + data.freelancersCount}`,
      sub: `${data.clientsCount} clients • ${data.freelancersCount} freelancers`,
      icon: Users,
      accent: 'bg-sky-50 text-sky-600',
    },
    {
      title: 'Print Network & Contests',
      value: `${data.approvedPrinters} / ${data.totalPrinters}`,
      sub: `Approved presses • ${data.activeContests} active contests`,
      icon: Factory,
      accent: 'bg-orange-50 text-[#f07000]',
    },
  ];

  const pipelineStages = [
    { key: 'pending', label: 'Pending', bar: 'bg-amber-500' },
    { key: 'confirmed', label: 'Confirmed', bar: 'bg-sky-500' },
    { key: 'processing', label: 'In Production', bar: 'bg-indigo-500' },
    { key: 'quality_check', label: 'Quality Check', bar: 'bg-purple-500' },
    { key: 'shipped', label: 'Shipped', bar: 'bg-cyan-500' },
    { key: 'delivered', label: 'Delivered', bar: 'bg-emerald-500' },
  ];

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      {/* Lightweight Header Bar */}
      <div className="rounded-[2rem] bg-gradient-to-r from-[#061033] via-[#091642] to-[#311b6b] text-white p-6 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold text-emerald-300 bg-white/10 px-3 py-1 rounded-full mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Live Operations Overview
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Admin Dashboard</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
            Real-time orders, catalog hierarchy, partner approvals, and revenue metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" className="rounded-full bg-white text-[#091642] hover:bg-slate-100 font-bold text-xs px-4 h-9">
            <Link href="/admin/orders">Manage Orders</Link>
          </Button>
          <Button asChild size="sm" className="rounded-full bg-[#f07000] hover:bg-[#d96500] text-white font-bold text-xs px-4 h-9">
            <Link href="/admin/collections">Collections</Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="rounded-full bg-white/10 border-white/20 text-white hover:bg-white/20 font-bold text-xs px-4 h-9">
            <Link href="/admin/printer-price-lists">Price Lists</Link>
          </Button>
        </div>
      </div>

      {/* Pending Approvals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {pendingActions.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={cn(
              'flex items-center justify-between px-4 py-3 rounded-2xl border transition-all hover:shadow-sm',
              item.tone
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="text-xs font-bold truncate">{item.label}</span>
            </div>
            <span className="text-xs font-black px-2 py-0.5 rounded-full bg-white/80">
              {item.count}
            </span>
          </Link>
        ))}
      </div>

      {/* 6 Lightweight KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.title}
            className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200/80 dark:border-zinc-800 p-5 flex items-start justify-between gap-4 shadow-2xs"
          >
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {kpi.title}
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {kpi.value}
              </p>
              <p className="text-xs text-slate-500 font-medium truncate">{kpi.sub}</p>
            </div>
            <div className={cn('w-11 h-11 rounded-2xl flex items-center justify-center shrink-0', kpi.accent)}>
              <kpi.icon className="h-5 w-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Main 2-Column Data Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        {/* Recent Orders Table */}
        <div className="bg-white dark:bg-zinc-900 rounded-[2rem] border border-slate-200/80 dark:border-zinc-800 overflow-hidden shadow-2xs">
          <div className="px-6 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent Orders</h2>
              <p className="text-xs text-slate-500">Latest 8 customer orders across the platform</p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No orders placed yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/70 dark:bg-zinc-800/40 text-slate-400 text-[10px] font-black uppercase tracking-wider border-b border-slate-100 dark:border-zinc-800">
                    <th className="py-3 px-5">Order #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {data.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-5 font-bold text-slate-900 dark:text-white">
                        <Link href={`/admin/orders/${order.id}`} className="hover:text-indigo-600 hover:underline">
                          #{order.orderNumber || order.id}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                          {order.user?.name || 'Customer'}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate max-w-[180px]">
                          {order.user?.email || ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant="outline"
                          className={cn(
                            'rounded-full text-[10px] font-bold capitalize px-2.5 py-0.5',
                            STATUS_STYLES[order.orderStatus || 'pending'] || STATUS_STYLES.pending
                          )}
                        >
                          {(order.orderStatus || 'pending').replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="py-3 px-5 text-right text-slate-500">
                        {order.createdAt ? format(new Date(order.createdAt), 'dd MMM, HH:mm') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Sidebar: Pipeline Breakdown & Quick Links */}
        <div className="space-y-5">
          <div className="bg-white dark:bg-zinc-900 rounded-[2rem] border border-slate-200/80 dark:border-zinc-800 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Order Pipeline</h2>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>
            <div className="space-y-3">
              {pipelineStages.map((stage) => {
                const count = data.statusBreakdown[stage.key] || 0;
                const pct = data.totalOrders > 0 ? Math.round((count / data.totalOrders) * 100) : 0;
                return (
                  <div key={stage.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {stage.label}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={cn('h-full rounded-full transition-all', stage.bar)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-[2rem] border border-slate-200/80 dark:border-zinc-800 p-5 space-y-3 shadow-2xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Quick Shortcuts</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Products', href: '/admin/products', icon: ShoppingBag },
                { label: 'Add-ons', href: '/admin/addons', icon: Layers },
                { label: 'Contests', href: '/admin/contests', icon: Trophy },
                { label: 'Invoices', href: '/admin/printer-invoices', icon: Receipt },
                { label: 'Shipments', href: '/admin/printers/shipments', icon: Truck },
                { label: 'Payouts', href: '/admin/payouts', icon: CheckCircle2 },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex items-center gap-2 p-2.5 rounded-2xl border border-slate-200/80 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs font-bold text-slate-700 transition-colors"
                >
                  <link.icon className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
