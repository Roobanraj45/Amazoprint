'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  Flame,
  FolderKanban,
  Layers,
  Package,
  Palette,
  RotateCcw,
  Ruler,
  Search,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  Trophy,
  Truck,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { FIREBASE_ASSETS } from '@/lib/firebase-assets';
import { cn, resolveImagePath } from '@/lib/utils';

interface CollectionRecord {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  displayOrder?: number | null;
  isActive?: boolean | null;
}

interface ProductsClientProps {
  initialProducts: any[];
  initialCollections?: CollectionRecord[];
  directSellingProducts?: any[];
}

type PriceFilter = 'all' | 'under_200' | '200_500' | '500_1000' | 'over_1000';
type SortOption = 'hierarchy' | 'price_asc' | 'price_desc' | 'name_asc';

function buildImageUrl(raw: string | null | undefined): string {
  const FALLBACK = FIREBASE_ASSETS.hero;
  if (!raw || typeof raw !== 'string' || !raw.trim()) return FALLBACK;
  return resolveImagePath(raw) || FALLBACK;
}

function getDiscountInfo(subProduct: any): string | null {
  if (!subProduct?.pricingRules || subProduct.pricingRules.length === 0) return null;
  const discountRules = subProduct.pricingRules
    .filter((r: any) => r.isDiscount && r.discountValue && Number(r.discountValue) > 0)
    .sort((a: any, b: any) => (a.minQuantity || 1) - (b.minQuantity || 1));

  if (discountRules.length === 0) return null;
  const best = discountRules[0];
  if (best.discountType === 'percentage') return `${Number(best.discountValue)}% OFF`;
  if (best.discountType === 'fixed') return `₹${Number(best.discountValue)} OFF`;
  return null;
}

function getEffectivePrice(subProduct: any, parentProduct?: any): number {
  const spPrice = Number(subProduct?.price ?? subProduct?.basePrice ?? 0);
  if (spPrice > 0) return spPrice;
  const slabs = Array.isArray(subProduct?.priceSlabs) ? subProduct.priceSlabs : [];
  if (slabs.length > 0) {
    const minSlab = slabs
      .map((s: any) => Number(s.price || 0))
      .filter((n: number) => n > 0)
      .sort((a: number, b: number) => a - b)[0];
    if (minSlab) return minSlab;
  }
  return Number(parentProduct?.basePrice || 0);
}

function CardImage({ src, alt }: { src?: string | null; alt: string }) {
  const [errored, setErrored] = useState(false);
  const url = errored ? FIREBASE_ASSETS.hero : buildImageUrl(src);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      onError={() => setErrored(true)}
      loading="lazy"
      className="w-full h-full object-contain p-3 transition-transform duration-500 group-hover:scale-105"
    />
  );
}

export function ProductsClient({
  initialProducts,
  initialCollections = [],
  directSellingProducts = [],
}: ProductsClientProps) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialCollectionParam = searchParams.get('collection') || '';
  const initialMode = searchParams.get('type') === 'direct' ? 'direct' : 'catalog';

  const [viewMode, setViewMode] = useState<'catalog' | 'direct'>(initialMode);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCollection, setSelectedCollection] = useState<string>(
    initialCollectionParam || 'all'
  );
  const [selectedProductId, setSelectedProductId] = useState<string>('all');
  const [priceFilter, setPriceFilter] = useState<PriceFilter>('all');
  const [onlyDiscounts, setOnlyDiscounts] = useState(false);
  const [onlyFastDelivery, setOnlyFastDelivery] = useState(false);
  const [onlyCustomAddons, setOnlyCustomAddons] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('hierarchy');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewItem, setQuickViewItem] = useState<{
    product: any;
    subProduct: any;
  } | null>(null);

  // Build ordered Collections list (including any unassigned bucket if needed)
  const collectionBuckets = useMemo(() => {
    const map = new Map<
      string,
      { key: string; id: number | null; name: string; slug: string; description?: string | null; products: any[] }
    >();

    for (const col of initialCollections) {
      map.set(String(col.id), {
        key: String(col.id),
        id: col.id,
        name: col.name,
        slug: col.slug,
        description: col.description,
        products: [],
      });
    }

    const unassignedProducts: any[] = [];
    for (const prod of initialProducts) {
      const colId = prod.collectionId ? String(prod.collectionId) : null;
      if (colId && map.has(colId)) {
        map.get(colId)!.products.push(prod);
      } else {
        unassignedProducts.push(prod);
      }
    }

    const list = Array.from(map.values()).filter((b) => b.products.length > 0);
    if (unassignedProducts.length > 0) {
      list.push({
        key: 'unassigned',
        id: null,
        name: list.length > 0 ? 'More Print Products' : 'All Print Products',
        slug: 'more-products',
        description: 'Explore custom print products and essentials',
        products: unassignedProducts,
      });
    }

    return list;
  }, [initialCollections, initialProducts]);

  // Products available under the selected Collection
  const productsInSelectedCollection = useMemo(() => {
    if (selectedCollection === 'all') {
      return initialProducts;
    }
    const bucket = collectionBuckets.find(
      (b) => b.key === selectedCollection || b.slug === selectedCollection
    );
    return bucket ? bucket.products : initialProducts;
  }, [selectedCollection, collectionBuckets, initialProducts]);

  // Filter & Sort Hierarchy: Collection -> Product -> Sub-Products
  const filteredHierarchy = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const catFilter = initialCategory.trim().toLowerCase();

    const matchesPrice = (price: number) => {
      if (priceFilter === 'under_200') return price > 0 && price < 200;
      if (priceFilter === '200_500') return price >= 200 && price <= 500;
      if (priceFilter === '500_1000') return price > 500 && price <= 1000;
      if (priceFilter === 'over_1000') return price > 1000;
      return true;
    };

    const resultBuckets = collectionBuckets
      .filter((bucket) => {
        if (selectedCollection === 'all') return true;
        return bucket.key === selectedCollection || bucket.slug === selectedCollection;
      })
      .map((bucket) => {
        const filteredProducts = bucket.products
          .filter((prod) => {
            if (selectedProductId !== 'all' && String(prod.id) !== selectedProductId) {
              return false;
            }
            if (catFilter && !q) {
              const pName = (prod.name || '').toLowerCase();
              const pCat = (prod.category || '').toLowerCase();
              if (!pName.includes(catFilter) && !pCat.includes(catFilter)) {
                // also allow if any subproduct matches
                const subMatch = (prod.subProducts || []).some((sp: any) =>
                  (sp.name || '').toLowerCase().includes(catFilter)
                );
                if (!subMatch) return false;
              }
            }
            return true;
          })
          .map((prod) => {
            const activeSubs = (prod.subProducts || []).filter((sp: any) => sp.isActive !== false);
            const baseList =
              activeSubs.length > 0
                ? activeSubs
                : [
                    {
                      id: null,
                      name: prod.name,
                      description: prod.description,
                      price: prod.basePrice || 0,
                      imageUrl: prod.imageUrl,
                      isActive: true,
                    },
                  ];

            let filteredSubs = baseList.filter((sp: any) => {
              const price = getEffectivePrice(sp, prod);
              if (!matchesPrice(price)) return false;

              if (onlyDiscounts && !getDiscountInfo(sp)) return false;

              if (onlyFastDelivery) {
                const days = (sp.deliveryDays || '').toLowerCase();
                const hasTiers = Array.isArray(sp.deliveryTiers) && sp.deliveryTiers.length > 0;
                if (!hasTiers && !days.includes('1') && !days.includes('2') && !days.includes('same')) {
                  return false;
                }
              }

              if (onlyCustomAddons) {
                const hasSections =
                  Array.isArray(sp.customAddonSections) && sp.customAddonSections.length > 0;
                const hasAddons =
                  Array.isArray(sp.allowedCustomAddonIds) && sp.allowedCustomAddonIds.length > 0;
                if (!hasSections && !hasAddons) return false;
              }

              if (q) {
                const haystack = [
                  bucket.name,
                  prod.name,
                  prod.category,
                  prod.description,
                  sp.name,
                  sp.description,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase();
                if (!haystack.includes(q)) return false;
              }

              return true;
            });

            if (sortBy === 'price_asc') {
              filteredSubs = [...filteredSubs].sort(
                (a, b) => getEffectivePrice(a, prod) - getEffectivePrice(b, prod)
              );
            } else if (sortBy === 'price_desc') {
              filteredSubs = [...filteredSubs].sort(
                (a, b) => getEffectivePrice(b, prod) - getEffectivePrice(a, prod)
              );
            } else if (sortBy === 'name_asc') {
              filteredSubs = [...filteredSubs].sort((a, b) =>
                (a.name || '').localeCompare(b.name || '')
              );
            }

            return { ...prod, filteredSubs };
          })
          .filter((prod) => prod.filteredSubs.length > 0);

        return { ...bucket, products: filteredProducts };
      })
      .filter((bucket) => bucket.products.length > 0);

    return resultBuckets;
  }, [
    collectionBuckets,
    selectedCollection,
    selectedProductId,
    searchQuery,
    initialCategory,
    priceFilter,
    onlyDiscounts,
    onlyFastDelivery,
    onlyCustomAddons,
    sortBy,
  ]);

  const filteredDirectSelling = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directSellingProducts.filter((item) => {
      if (!q) return true;
      return [item.name, item.category, item.description]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [directSellingProducts, searchQuery]);

  const totalVisibleSubProducts = useMemo(
    () =>
      filteredHierarchy.reduce(
        (sum, b) => sum + b.products.reduce((pSum, p) => pSum + p.filteredSubs.length, 0),
        0
      ),
    [filteredHierarchy]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCollection !== 'all' ||
    selectedProductId !== 'all' ||
    priceFilter !== 'all' ||
    onlyDiscounts ||
    onlyFastDelivery ||
    onlyCustomAddons ||
    sortBy !== 'hierarchy';

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCollection('all');
    setSelectedProductId('all');
    setPriceFilter('all');
    setOnlyDiscounts(false);
    setOnlyFastDelivery(false);
    setOnlyCustomAddons(false);
    setSortBy('hierarchy');
  };

  const FilterPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-purple-600" />
          Explore &amp; Filters
        </h3>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
      </div>

      {/* Price Range */}
      <div className="space-y-2">
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
          Price Range
        </p>
        <div className="space-y-1.5">
          {[
            { id: 'all', label: 'All Prices' },
            { id: 'under_200', label: 'Under ₹200' },
            { id: '200_500', label: '₹200 – ₹500' },
            { id: '500_1000', label: '₹500 – ₹1,000' },
            { id: 'over_1000', label: 'Above ₹1,000' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPriceFilter(opt.id as PriceFilter)}
              className={cn(
                'w-full text-left px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all border',
                priceFilter === opt.id
                  ? 'bg-[#091642] text-white border-[#091642] shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200/80 hover:border-purple-300'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Feature Toggles */}
      <div className="space-y-2">
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
          Options &amp; Features
        </p>
        <div className="space-y-2">
          {[
            {
              label: 'Discounted Deals',
              active: onlyDiscounts,
              onToggle: () => setOnlyDiscounts((v) => !v),
              icon: Tag,
            },
            {
              label: 'Express / Fast Delivery',
              active: onlyFastDelivery,
              onToggle: () => setOnlyFastDelivery((v) => !v),
              icon: Truck,
            },
            {
              label: 'Custom Finishes & Add-ons',
              active: onlyCustomAddons,
              onToggle: () => setOnlyCustomAddons((v) => !v),
              icon: Sparkles,
            },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onToggle}
              className={cn(
                'w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-xs font-semibold transition-all',
                item.active
                  ? 'bg-purple-50 border-purple-600 text-purple-900'
                  : 'bg-white border-slate-200/80 text-slate-700 hover:border-purple-200'
              )}
            >
              <span className="flex items-center gap-2">
                <item.icon className="h-3.5 w-3.5 text-purple-600" />
                {item.label}
              </span>
              {item.active && <CheckCircle2 className="h-4 w-4 text-purple-600" />}
            </button>
          ))}
        </div>
      </div>

      {/* Sort By */}
      <div className="space-y-2">
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">Sort By</p>
        <div className="grid grid-cols-1 gap-1.5">
          {[
            { id: 'hierarchy', label: 'Hierarchy Order' },
            { id: 'price_asc', label: 'Price: Low to High' },
            { id: 'price_desc', label: 'Price: High to Low' },
            { id: 'name_asc', label: 'Name: A to Z' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSortBy(s.id as SortOption)}
              className={cn(
                'w-full text-left px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all border',
                sortBy === s.id
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-slate-700 border-slate-200/80 hover:border-purple-200'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Explore Links */}
      <div className="rounded-3xl bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-100 p-4 space-y-2.5">
        <p className="text-[11px] font-black uppercase tracking-wider text-purple-800">
          More Ways to Explore
        </p>
        <Link
          href="/templates"
          className="flex items-center justify-between text-xs font-bold text-slate-800 hover:text-purple-700 py-1"
        >
          <span className="flex items-center gap-2">
            <Palette className="h-3.5 w-3.5 text-purple-600" /> Free Design Templates
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Link
          href="/contests"
          className="flex items-center justify-between text-xs font-bold text-slate-800 hover:text-purple-700 py-1"
        >
          <span className="flex items-center gap-2">
            <Trophy className="h-3.5 w-3.5 text-amber-600" /> Launch Design Contest
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50/30 via-white to-slate-50/60 pb-16">
      {/* Main Content — Products Prioritized Immediately Above the Fold */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-5">
        {/* Compact Top Toolbar: Search + Mode Switcher + Mobile Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-full border border-purple-100/80 px-4 py-2 shadow-sm">
          <div className="flex items-center flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, collections, GSM, or finishes..."
              className="border-0 shadow-none focus-visible:ring-0 h-8 text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm bg-transparent px-0"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-full bg-slate-100">
              <button
                type="button"
                onClick={() => setViewMode('catalog')}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5',
                  viewMode === 'catalog'
                    ? 'bg-[#091642] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Package className="h-3.5 w-3.5" />
                Custom Print ({totalVisibleSubProducts})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('direct')}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5',
                  viewMode === 'direct'
                    ? 'bg-[#f07000] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Store className="h-3.5 w-3.5" />
                Direct Selling ({filteredDirectSelling.length})
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden rounded-full h-9 px-3.5 text-xs font-bold"
            >
              <Filter className="h-3.5 w-3.5 mr-1.5" /> Filters
            </Button>
          </div>
        </div>

        {viewMode === 'catalog' ? (
          <>
            {/* Compact Level 1 & Level 2 Hierarchy Pills */}
            <div className="bg-white rounded-3xl border border-purple-100/80 px-4 py-3 shadow-2xs space-y-2.5">
              {/* Level 1: Collections */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 shrink-0 flex items-center gap-1 pr-1">
                  <FolderKanban className="h-3.5 w-3.5" /> Collections:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCollection('all');
                    setSelectedProductId('all');
                  }}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                    selectedCollection === 'all'
                      ? 'bg-[#091642] text-white border-[#091642]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-purple-300'
                  )}
                >
                  All ({collectionBuckets.length})
                </button>

                {collectionBuckets.map((bucket) => {
                  const active =
                    selectedCollection === bucket.key || selectedCollection === bucket.slug;
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      onClick={() => {
                        setSelectedCollection(bucket.key);
                        setSelectedProductId('all');
                      }}
                      className={cn(
                        'px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-all flex items-center gap-1.5',
                        active
                          ? 'bg-gradient-to-r from-purple-600 to-violet-700 text-white border-purple-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300'
                      )}
                    >
                      <span>{bucket.name}</span>
                      <span
                        className={cn(
                          'text-[10px] px-1.5 rounded-full',
                          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        )}
                      >
                        {bucket.products.length}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Level 2: Products within selected Collection */}
              {productsInSelectedCollection.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#f07000] shrink-0 flex items-center gap-1 pr-1">
                    <Package className="h-3.5 w-3.5" /> Products:
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedProductId('all')}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                      selectedProductId === 'all'
                        ? 'bg-[#f07000] text-white border-[#f07000]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-orange-300'
                    )}
                  >
                    All ({productsInSelectedCollection.length})
                  </button>

                  {productsInSelectedCollection.map((prod) => {
                    const active = selectedProductId === String(prod.id);
                    const subCount = (prod.subProducts || []).filter(
                      (sp: any) => sp.isActive !== false
                    ).length;
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => setSelectedProductId(String(prod.id))}
                        className={cn(
                          'px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                          active
                            ? 'bg-orange-50 text-[#f07000] border-[#f07000]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-orange-200'
                        )}
                      >
                        {prod.name} ({subCount})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mobile Filter Drawer */}
            {mobileFiltersOpen && (
              <div className="lg:hidden bg-white rounded-[2rem] border border-purple-100 p-5 shadow-md">
                {FilterPanel}
              </div>
            )}

            {/* Sidebar + Hierarchical Catalog Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
              <aside className="hidden lg:block sticky top-28 bg-white rounded-[2rem] border border-purple-100/80 p-5 shadow-sm">
                {FilterPanel}
              </aside>

              <div className="space-y-10">
                {filteredHierarchy.length === 0 ? (
                  <div className="bg-white rounded-[2.5rem] border border-dashed border-slate-200 p-12 text-center space-y-3">
                    <Package className="h-12 w-12 text-slate-300 mx-auto" />
                    <h3 className="text-lg font-bold text-slate-900">No Matching Products Found</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Try clearing some filters or searching for another product name, paper type, or finish.
                    </p>
                    <Button onClick={resetAllFilters} className="rounded-full bg-[#091642] text-white px-6">
                      Reset All Filters
                    </Button>
                  </div>
                ) : (
                  filteredHierarchy.map((bucket) => (
                    <section key={bucket.key} className="space-y-6">
                      {/* Level 1: Collection Banner */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-purple-50 via-white to-indigo-50/60 border border-purple-100 rounded-[2rem] px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-[#091642] text-white flex items-center justify-center shrink-0">
                            <FolderKanban className="h-5 w-5" />
                          </div>
                          <div>
                            <h2 className="text-lg sm:text-xl font-black text-[#091642]">
                              {bucket.name}
                            </h2>
                            {bucket.description && (
                              <p className="text-xs text-slate-500">{bucket.description}</p>
                            )}
                          </div>
                        </div>
                        <Badge className="rounded-full bg-white text-purple-700 border border-purple-200 font-bold px-3 py-1">
                          {bucket.products.length} Product(s)
                        </Badge>
                      </div>

                      {/* Level 2: Products inside Collection */}
                      <div className="space-y-8 pl-0 sm:pl-2">
                        {bucket.products.map((product: any) => (
                          <div key={product.id} className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
                              <div>
                                <div className="flex items-center gap-2">
                                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                                    {product.name}
                                  </h3>
                                  {product.category && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full">
                                      {product.category}
                                    </span>
                                  )}
                                </div>
                                {product.description && (
                                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                                    {product.description}
                                  </p>
                                )}
                              </div>
                              <Link
                                href={`/design/${encodeURIComponent(product.slug || String(product.id))}/start`}
                                className="text-xs font-bold text-[#f07000] hover:underline flex items-center gap-1"
                              >
                                Customize {product.name} <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>

                            {/* Level 3: Sub-Products Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                              {product.filteredSubs.map((sp: any, idx: number) => {
                                const price = getEffectivePrice(sp, product);
                                const discount = getDiscountInfo(sp);
                                const productKey = encodeURIComponent(product.slug || String(product.id));
                                const href = sp.id
                                  ? `/design/${productKey}/start?subProductId=${sp.id}`
                                  : `/design/${productKey}/start`;
                                const hasAddons =
                                  (Array.isArray(sp.customAddonSections) &&
                                    sp.customAddonSections.length > 0) ||
                                  (Array.isArray(sp.allowedCustomAddonIds) &&
                                    sp.allowedCustomAddonIds.length > 0);

                                return (
                                  <div
                                    key={sp.id ?? `${product.id}-${idx}`}
                                    className="group rounded-[2rem] bg-white border border-slate-200/80 hover:border-purple-300 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 p-4 flex flex-col justify-between"
                                  >
                                    <div>
                                      <div className="relative aspect-[4/3] rounded-[1.5rem] overflow-hidden bg-gradient-to-b from-slate-50 to-slate-100/80 mb-3.5 border border-slate-100">
                                        <CardImage
                                          src={sp.imageUrl || product.imageUrl}
                                          alt={sp.name}
                                        />
                                        {discount && (
                                          <span className="absolute top-2.5 left-2.5 bg-rose-500 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-sm">
                                            {discount}
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => setQuickViewItem({ product, subProduct: sp })}
                                          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 text-slate-700 hover:text-purple-700 shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                                          title="Quick View"
                                        >
                                          <Eye className="h-4 w-4" />
                                        </button>
                                      </div>

                                      <div className="space-y-1.5">
                                        <h4 className="text-sm font-extrabold text-slate-900 group-hover:text-purple-700 transition-colors leading-snug">
                                          {sp.name}
                                        </h4>
                                        {sp.description && (
                                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                                            {sp.description}
                                          </p>
                                        )}
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                          {sp.width && sp.height && (
                                            <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                              <Ruler className="h-2.5 w-2.5" />
                                              {sp.width}×{sp.height} {sp.unitType || 'mm'}
                                            </span>
                                          )}
                                          {sp.deliveryDays && (
                                            <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                              <Clock className="h-2.5 w-2.5" />
                                              {sp.deliveryDays}
                                            </span>
                                          )}
                                          {hasAddons && (
                                            <span className="text-[10px] font-semibold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                              <Sparkles className="h-2.5 w-2.5" /> Custom Options
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                                      <div>
                                        <span className="text-[10px] text-slate-400 font-bold uppercase block">
                                          Starting at
                                        </span>
                                        <span className="text-base font-black text-[#091642]">
                                          {price > 0 ? `₹${price.toFixed(0)}` : 'Get Quote'}
                                        </span>
                                      </div>

                                      <Button
                                        asChild
                                        size="sm"
                                        className="rounded-full bg-[#f07000] hover:bg-[#d96500] text-white font-bold text-xs px-4 h-9 shadow-md shadow-orange-500/20"
                                      >
                                        <Link href={href}>
                                          Customize <ArrowRight className="h-3.5 w-3.5 ml-1" />
                                        </Link>
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            </div>
          </>
        ) : (
          /* Direct Selling Ready-to-Buy Grid */
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-[#091642] flex items-center gap-2">
                  <Flame className="h-5 w-5 text-[#f07000]" />
                  Ready-to-Buy Direct Selling Products
                </h2>
                <p className="text-xs text-slate-500">
                  Pre-designed print merchandise and blanks ready for immediate checkout.
                </p>
              </div>
            </div>

            {filteredDirectSelling.length === 0 ? (
              <div className="bg-white rounded-[2.5rem] border border-dashed border-slate-200 p-12 text-center text-xs text-slate-500">
                No direct selling products match your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {filteredDirectSelling.map((item) => (
                  <Link
                    key={item.id}
                    href={`/products/direct/${item.id}`}
                    className="group rounded-[2rem] bg-white border border-slate-200/80 hover:border-purple-300 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-square rounded-[1.5rem] overflow-hidden bg-slate-50 mb-3 border border-slate-100">
                        <CardImage src={item.imageUrl} alt={item.name} />
                      </div>
                      <span className="text-[10px] font-black uppercase text-[#f07000]">
                        {item.category || 'Direct Product'}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2">
                        {item.name}
                      </h3>
                    </div>
                    <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-base font-black text-[#091642]">
                        ₹{Number(item.price || 0).toFixed(0)}
                      </span>
                      <span className="text-xs font-bold text-purple-700 group-hover:underline">
                        View →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick View Modal */}
      <Dialog open={!!quickViewItem} onOpenChange={(o) => !o && setQuickViewItem(null)}>
        <DialogContent className="max-w-2xl rounded-[2rem]">
          {quickViewItem && (
            <div className="space-y-5">
              <DialogHeader>
                <span className="text-[11px] font-black uppercase tracking-wider text-purple-700">
                  {quickViewItem.product.name}
                </span>
                <DialogTitle className="text-xl font-bold">
                  {quickViewItem.subProduct.name}
                </DialogTitle>
                {quickViewItem.subProduct.description && (
                  <DialogDescription className="text-xs">
                    {quickViewItem.subProduct.description}
                  </DialogDescription>
                )}
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
                <div className="aspect-[4/3] rounded-3xl bg-slate-50 border border-slate-200 overflow-hidden">
                  <CardImage
                    src={quickViewItem.subProduct.imageUrl || quickViewItem.product.imageUrl}
                    alt={quickViewItem.subProduct.name}
                  />
                </div>
                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-100">
                    <span className="text-[10px] font-bold uppercase text-purple-700 block">
                      Starting Price
                    </span>
                    <span className="text-2xl font-black text-[#091642]">
                      ₹{getEffectivePrice(quickViewItem.subProduct, quickViewItem.product).toFixed(0)}
                    </span>
                  </div>
                  {quickViewItem.subProduct.width && quickViewItem.subProduct.height && (
                    <p className="font-semibold text-slate-700">
                      Dimensions: {quickViewItem.subProduct.width} × {quickViewItem.subProduct.height}{' '}
                      {quickViewItem.subProduct.unitType || 'mm'}
                    </p>
                  )}
                  <p className="font-semibold text-slate-700">
                    Delivery: {quickViewItem.subProduct.deliveryDays || '3–5 Business Days'}
                  </p>
                  <Button
                    asChild
                    className="w-full rounded-full bg-[#f07000] hover:bg-[#d96500] text-white font-bold h-11"
                  >
                    <Link
                      href={
                        quickViewItem.subProduct.id
                          ? `/design/${encodeURIComponent(quickViewItem.product.slug || String(quickViewItem.product.id))}/start?subProductId=${quickViewItem.subProduct.id}`
                          : `/design/${encodeURIComponent(quickViewItem.product.slug || String(quickViewItem.product.id))}/start`
                      }
                    >
                      Start Customizing <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
