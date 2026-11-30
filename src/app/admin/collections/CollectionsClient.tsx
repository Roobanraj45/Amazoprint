'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronRight,
  FolderKanban,
  FolderPlus,
  Layers,
  Loader2,
  Package,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  assignProductsToCollection,
  createCollection,
  deleteCollection,
} from '@/app/actions/collection-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface SubProductItem {
  id: number;
  name: string;
  basePrice?: string | null;
  isActive?: boolean | null;
}

interface ProductItem {
  id: number;
  name: string;
  slug: string;
  category?: string | null;
  collectionId?: number | null;
  isActive?: boolean | null;
  subProducts?: SubProductItem[];
}

interface CollectionItem {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  displayOrder?: number | null;
  isActive?: boolean | null;
  products: ProductItem[];
}

export function CollectionsClient({
  initialCollections,
  initialUnassigned,
}: {
  initialCollections: CollectionItem[];
  initialUnassigned: ProductItem[];
}) {
  const { toast } = useToast();
  const [collections, setCollections] = React.useState<CollectionItem[]>(initialCollections);
  const [unassigned, setUnassigned] = React.useState<ProductItem[]>(initialUnassigned);
  const [selectedCollectionId, setSelectedCollectionId] = React.useState<number | 'unassigned'>(
    initialCollections[0]?.id ?? 'unassigned'
  );
  const [expandedProducts, setExpandedProducts] = React.useState<Record<number, boolean>>({});
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isAssignOpen, setIsAssignOpen] = React.useState(false);
  const [selectedToAssign, setSelectedToAssign] = React.useState<number[]>([]);
  const [isPending, startTransition] = React.useTransition();

  // Create form state
  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [displayOrder, setDisplayOrder] = React.useState('0');

  const activeCollection =
    selectedCollectionId === 'unassigned'
      ? null
      : collections.find((c) => c.id === selectedCollectionId) || null;

  const displayedProducts =
    selectedCollectionId === 'unassigned' ? unassigned : activeCollection?.products || [];

  const allOtherProducts = React.useMemo(() => {
    if (selectedCollectionId === 'unassigned') return [];
    const fromOtherCollections = collections
      .filter((c) => c.id !== selectedCollectionId)
      .flatMap((c) => c.products.map((p) => ({ ...p, currentBucket: c.name })));
    const fromUnassigned = unassigned.map((p) => ({ ...p, currentBucket: 'Unassigned' }));
    return [...fromUnassigned, ...fromOtherCollections];
  }, [collections, unassigned, selectedCollectionId]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    startTransition(async () => {
      try {
        const finalSlug =
          slug.trim() ||
          name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');

        const res = await createCollection({
          name: name.trim(),
          slug: finalSlug,
          description: description.trim(),
          imageUrl: '',
          displayOrder: Number(displayOrder) || 0,
          isActive: true,
        });

        if (res.success && res.collection) {
          const created: CollectionItem = { ...res.collection, products: [] };
          setCollections((prev) => [...prev, created]);
          setSelectedCollectionId(created.id);
          setName('');
          setSlug('');
          setDescription('');
          setDisplayOrder('0');
          setIsCreateOpen(false);
          toast({ title: 'Collection Created', description: `"${created.name}" bucket is ready.` });
        }
      } catch (err: any) {
        toast({ variant: 'destructive', title: 'Failed', description: err.message });
      }
    });
  };

  const handleAssignProducts = () => {
    if (selectedCollectionId === 'unassigned' || selectedToAssign.length === 0) return;

    startTransition(async () => {
      try {
        await assignProductsToCollection(selectedCollectionId, selectedToAssign);
        const movedProducts: ProductItem[] = [];

        setUnassigned((prev) => {
          const keep: ProductItem[] = [];
          for (const p of prev) {
            if (selectedToAssign.includes(p.id)) movedProducts.push({ ...p, collectionId: selectedCollectionId });
            else keep.push(p);
          }
          return keep;
        });

        setCollections((prev) =>
          prev.map((c) => {
            if (c.id === selectedCollectionId) {
              return c;
            }
            const remaining = c.products.filter((p) => {
              if (selectedToAssign.includes(p.id)) {
                movedProducts.push({ ...p, collectionId: selectedCollectionId });
                return false;
              }
              return true;
            });
            return { ...c, products: remaining };
          })
        );

        // Append moved products after collecting
        setCollections((prev) =>
          prev.map((c) =>
            c.id === selectedCollectionId
              ? {
                  ...c,
                  products: [
                    ...c.products,
                    ...movedProducts.filter((mp) => !c.products.some((ep) => ep.id === mp.id)),
                  ],
                }
              : c
          )
        );

        setSelectedToAssign([]);
        setIsAssignOpen(false);
        toast({ title: 'Products Added', description: 'Products moved into this collection.' });
      } catch (err: any) {
        toast({ variant: 'destructive', title: 'Error', description: err.message });
      }
    });
  };

  const handleRemoveFromCollection = (product: ProductItem) => {
    startTransition(async () => {
      try {
        await assignProductsToCollection(null, [product.id]);
        setCollections((prev) =>
          prev.map((c) =>
            c.id === selectedCollectionId
              ? { ...c, products: c.products.filter((p) => p.id !== product.id) }
              : c
          )
        );
        setUnassigned((prev) => [...prev, { ...product, collectionId: null }]);
        toast({ title: 'Removed from Collection', description: `${product.name} moved to Unassigned.` });
      } catch (err: any) {
        toast({ variant: 'destructive', title: 'Error', description: err.message });
      }
    });
  };

  const handleDeleteCollection = (col: CollectionItem) => {
    startTransition(async () => {
      try {
        await deleteCollection(col.id);
        setUnassigned((prev) => [...prev, ...col.products.map((p) => ({ ...p, collectionId: null }))]);
        setCollections((prev) => prev.filter((c) => c.id !== col.id));
        setSelectedCollectionId('unassigned');
        toast({ title: 'Collection Deleted', description: `"${col.name}" removed.` });
      } catch (err: any) {
        toast({ variant: 'destructive', title: 'Error', description: err.message });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Product Collections (Buckets)
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Organize your catalog in 3 levels: <strong>Collection → Product → Sub-Product</strong>.
          </p>
        </div>

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full bg-[#091642] hover:bg-[#061033] text-white font-bold text-xs px-5 h-10 gap-2">
              <FolderPlus className="h-4 w-4" /> New Collection
            </Button>
          </DialogTrigger>
          <DialogContent className="rounded-[2rem] max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">Create Product Collection</DialogTitle>
              <DialogDescription className="text-xs">
                Group related products into a bucket (e.g., Business Essentials, Packaging, Corporate Gifts).
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Collection Name *</Label>
                <Input
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!slug) {
                      setSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-|-$/g, '')
                      );
                    }
                  }}
                  placeholder="e.g., Business Essentials"
                  className="rounded-xl"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Slug *</Label>
                  <Input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="business-essentials"
                    className="rounded-xl font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold">Display Order</Label>
                  <Input
                    type="number"
                    value={displayOrder}
                    onChange={(e) => setDisplayOrder(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold">Description (Optional)</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description for this collection..."
                  className="rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)} className="rounded-full">
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending} className="rounded-full bg-[#091642] text-white px-6">
                  {isPending && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                  Create
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* 2-Column Hierarchy Browser */}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-start">
        {/* Level 1: Collections (Buckets) */}
        <div className="bg-white dark:bg-zinc-900 rounded-[2rem] border border-slate-200/80 dark:border-zinc-800 p-4 space-y-2 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-2 pb-1">
            1. Collections ({collections.length})
          </p>

          {collections.map((col) => {
            const active = selectedCollectionId === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setSelectedCollectionId(col.id)}
                className={cn(
                  'w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left text-xs font-bold transition-all',
                  active
                    ? 'bg-[#091642] text-white shadow-md'
                    : 'hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-slate-200'
                )}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <FolderKanban className="h-4 w-4 shrink-0" />
                  <span className="truncate">{col.name}</span>
                </span>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[10px] font-black',
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {col.products.length}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedCollectionId('unassigned')}
            className={cn(
              'w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-left text-xs font-bold transition-all border border-dashed',
              selectedCollectionId === 'unassigned'
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            )}
          >
            <span className="flex items-center gap-2.5">
              <Package className="h-4 w-4 shrink-0" />
              Unassigned Products
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">
              {unassigned.length}
            </span>
          </button>
        </div>

        {/* Level 2 & 3: Products -> Sub-Products */}
        <div className="bg-white dark:bg-zinc-900 rounded-[2rem] border border-slate-200/80 dark:border-zinc-800 p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-zinc-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                2. Products → 3. Sub-Products
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {activeCollection ? activeCollection.name : 'Unassigned Products'}
              </h2>
              {activeCollection?.description && (
                <p className="text-xs text-slate-500">{activeCollection.description}</p>
              )}
            </div>

            {activeCollection && (
              <div className="flex items-center gap-2">
                <Dialog open={isAssignOpen} onOpenChange={setIsAssignOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Products to Bucket
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="rounded-[2rem] max-w-lg max-h-[80vh] flex flex-col">
                    <DialogHeader>
                      <DialogTitle className="text-base font-bold">
                        Add Products to &ldquo;{activeCollection.name}&rdquo;
                      </DialogTitle>
                      <DialogDescription className="text-xs">
                        Select products to move into this collection.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="flex-1 overflow-y-auto space-y-2 py-2">
                      {allOtherProducts.length === 0 ? (
                        <p className="text-xs text-slate-500 text-center py-6">
                          All products are already in this collection (or create a product first).
                        </p>
                      ) : (
                        allOtherProducts.map((p) => {
                          const checked = selectedToAssign.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() =>
                                setSelectedToAssign((prev) =>
                                  checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                                )
                              }
                              className={cn(
                                'w-full flex items-center justify-between p-3 rounded-2xl border text-left text-xs transition-all',
                                checked
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold'
                                  : 'border-slate-200 hover:border-indigo-200'
                              )}
                            >
                              <div>
                                <p className="font-bold">{p.name}</p>
                                <p className="text-[10px] text-slate-500">
                                  Currently in: {p.currentBucket} • {p.subProducts?.length || 0} sub-products
                                </p>
                              </div>
                              <Badge variant={checked ? 'default' : 'outline'} className="rounded-full text-[10px]">
                                {checked ? 'Selected' : 'Select'}
                              </Badge>
                            </button>
                          );
                        })
                      )}
                    </div>
                    <div className="flex justify-end gap-2 pt-3 border-t">
                      <Button variant="outline" onClick={() => setIsAssignOpen(false)} className="rounded-full">
                        Cancel
                      </Button>
                      <Button
                        onClick={handleAssignProducts}
                        disabled={isPending || selectedToAssign.length === 0}
                        className="rounded-full bg-indigo-600 text-white"
                      >
                        Move {selectedToAssign.length} Product(s)
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>

                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => handleDeleteCollection(activeCollection)}
                  className="rounded-full text-rose-600 hover:bg-rose-50 text-xs font-bold"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          {displayedProducts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 p-10 text-center space-y-2">
              <Layers className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No products in this bucket yet</p>
              <p className="text-xs text-slate-500">
                Use &ldquo;Add Products to Bucket&rdquo; above or create products in{' '}
                <Link href="/admin/products" className="text-indigo-600 font-semibold underline">
                  Products
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedProducts.map((prod) => {
                const isOpen = !!expandedProducts[prod.id];
                const subs = prod.subProducts || [];
                return (
                  <div
                    key={prod.id}
                    className="rounded-3xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden bg-slate-50/40 dark:bg-zinc-900"
                  >
                    <div className="flex items-center justify-between p-4 bg-white dark:bg-zinc-900">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProducts((prev) => ({ ...prev, [prod.id]: !prev[prod.id] }))
                        }
                        className="flex items-center gap-3 text-left min-w-0 flex-1"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-4 w-4 text-indigo-600 shrink-0" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {prod.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {subs.length} Sub-Product(s) • /{prod.slug}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button asChild size="sm" variant="outline" className="rounded-full h-8 text-xs">
                          <Link href={`/admin/products/${prod.id}/edit`}>Manage</Link>
                        </Button>
                        {activeCollection && (
                          <button
                            type="button"
                            onClick={() => handleRemoveFromCollection(prod)}
                            className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Remove from this collection"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="px-5 py-3 border-t border-slate-100 dark:border-zinc-800 space-y-2">
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                          3. Sub-Products
                        </p>
                        {subs.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">No sub-products added yet.</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {subs.map((sp) => (
                              <span
                                key={sp.id}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                              >
                                <span>{sp.name}</span>
                                {sp.basePrice && (
                                  <span className="text-[10px] text-indigo-600 font-bold">
                                    ₹{sp.basePrice}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
