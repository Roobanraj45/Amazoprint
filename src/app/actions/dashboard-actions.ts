'use server';

import { db } from '@/db';
import {
  contests,
  newDesignOptions,
  orders,
  printPressUsers,
  printPriceLists,
  productCollections,
  products,
  subProducts,
  users,
} from '@/db/schema';
import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import { getSession } from '@/lib/auth';

export async function getAdminDashboardSummary() {
  const session = await getSession();
  const adminRoles = ['admin', 'super_admin', 'company_admin', 'designer'];
  if (!session?.sub || !adminRoles.includes(session.role)) {
    throw new Error('Unauthorized');
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const [
    orderAgg,
    todayOrderAgg,
    orderStatusRows,
    recentOrders,
    userCounts,
    pendingFreelancersRow,
    printerAgg,
    pendingPrintersRow,
    pendingPriceListsRow,
    pendingProposalsRow,
    collectionsRow,
    productsRow,
    subProductsRow,
    activeContestsRow,
  ] = await Promise.all([
    db
      .select({
        totalOrders: count(),
        totalRevenue: sql<string>`COALESCE(SUM(${orders.totalAmount}), 0)`,
      })
      .from(orders),

    db
      .select({
        todayOrders: count(),
        todayRevenue: sql<string>`COALESCE(SUM(${orders.totalAmount}), 0)`,
      })
      .from(orders)
      .where(gte(orders.createdAt, startOfToday)),

    db
      .select({
        status: orders.orderStatus,
        total: count(),
      })
      .from(orders)
      .groupBy(orders.orderStatus),

    db.query.orders.findMany({
      orderBy: [desc(orders.createdAt)],
      limit: 8,
      columns: {
        id: true,
        orderNumber: true,
        totalAmount: true,
        orderStatus: true,
        paymentStatus: true,
        createdAt: true,
      },
      with: {
        user: {
          columns: {
            name: true,
            email: true,
          },
        },
      },
    }),

    db
      .select({
        role: users.role,
        total: count(),
      })
      .from(users)
      .groupBy(users.role),

    db
      .select({ total: count() })
      .from(users)
      .where(and(eq(users.role, 'freelancer'), eq(users.approvalStatus, 'pending'))),

    db
      .select({
        totalPrinters: count(),
        approvedPrinters: sql<number>`COUNT(*) FILTER (WHERE ${printPressUsers.isApproved} = true)`,
      })
      .from(printPressUsers),

    db
      .select({ total: count() })
      .from(printPressUsers)
      .where(and(eq(printPressUsers.isApproved, false), eq(printPressUsers.status, 'pending'))),

    db
      .select({ total: count() })
      .from(printPriceLists)
      .where(eq(printPriceLists.approvalStatus, 'pending')),

    db
      .select({ total: count() })
      .from(newDesignOptions)
      .where(eq(newDesignOptions.status, 'pending')),

    db
      .select({ total: count() })
      .from(productCollections)
      .where(eq(productCollections.isActive, true)),

    db
      .select({ total: count() })
      .from(products)
      .where(eq(products.isActive, true)),

    db
      .select({ total: count() })
      .from(subProducts)
      .where(eq(subProducts.isActive, true)),

    db
      .select({ total: count() })
      .from(contests)
      .where(eq(contests.status, 'active')),
  ]);

  const totalOrders = Number(orderAgg[0]?.totalOrders || 0);
  const totalRevenue = Number(orderAgg[0]?.totalRevenue || 0);
  const todayOrders = Number(todayOrderAgg[0]?.todayOrders || 0);
  const todayRevenue = Number(todayOrderAgg[0]?.todayRevenue || 0);

  const statusBreakdown = orderStatusRows.reduce<Record<string, number>>((acc, row) => {
    if (row.status) acc[row.status] = Number(row.total || 0);
    return acc;
  }, {});

  const clientsCount = Number(userCounts.find((u) => u.role === 'user')?.total || 0);
  const freelancersCount = Number(userCounts.find((u) => u.role === 'freelancer')?.total || 0);

  return {
    totalOrders,
    totalRevenue,
    averageOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
    todayOrders,
    todayRevenue,
    statusBreakdown,
    recentOrders,
    clientsCount,
    freelancersCount,
    pendingFreelancers: Number(pendingFreelancersRow[0]?.total || 0),
    totalPrinters: Number(printerAgg[0]?.totalPrinters || 0),
    approvedPrinters: Number(printerAgg[0]?.approvedPrinters || 0),
    pendingPrinters: Number(pendingPrintersRow[0]?.total || 0),
    pendingPriceLists: Number(pendingPriceListsRow[0]?.total || 0),
    pendingProposals: Number(pendingProposalsRow[0]?.total || 0),
    collectionsCount: Number(collectionsRow[0]?.total || 0),
    productsCount: Number(productsRow[0]?.total || 0),
    subProductsCount: Number(subProductsRow[0]?.total || 0),
    activeContests: Number(activeContestsRow[0]?.total || 0),
  };
}
