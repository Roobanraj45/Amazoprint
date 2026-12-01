'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  FileSpreadsheet,
  Info,
  Loader2,
  Package,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { savePriceListItem } from '@/app/actions/price-list-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface SpecColumn {
  name: string;
  value: string;
}

interface QuantityTier {
  quantity: number;
  singleSidePrice: string;
  doubleSidePrice: string;
  workingDays: string;
  hsnCode: string;
  gstPercentage: string;
}

const DEFAULT_QUANTITIES = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];

const buildDefaultTiers = (quantities: number[] = DEFAULT_QUANTITIES): QuantityTier[] =>
  quantities.map((qty) => ({
    quantity: qty,
    singleSidePrice: '',
    doubleSidePrice: '',
    workingDays: '',
    hsnCode: '',
    gstPercentage: '',
  }));

function buildSpecsFromSubProduct(product: any, subProduct: any): SpecColumn[] {
  const specs: SpecColumn[] = [];

  if (subProduct?.width && subProduct?.height) {
    specs.push({
      name: 'SIZE',
      value: `${subProduct.width} × ${subProduct.height} ${subProduct.unitType || 'mm'}`,
    });
  } else if (Array.isArray(subProduct?.sizes) && subProduct.sizes.length > 0) {
    const s = subProduct.sizes[0];
    specs.push({
      name: 'SIZE',
      value: `${s.width} × ${s.height} ${s.unit || subProduct.unitType || 'mm'}`,
    });
  } else {
    specs.push({ name: 'SIZE', value: 'Standard' });
  }

  if (Array.isArray(subProduct?.customAddonSections)) {
    for (const sec of subProduct.customAddonSections) {
      if (sec?.title && Array.isArray(sec.items) && sec.items.length > 0) {
        specs.push({
          name: sec.title.toUpperCase(),
          value: sec.items.map((i: any) => i.name).join(' / '),
        });
      }
    }
  }

  if (specs.length === 1) {
    specs.push(
      { name: 'THICKNESS', value: '' },
      { name: 'LAMINATION', value: '' },
      { name: 'FINISHING', value: '' }
    );
  }

  if (product?.category) {
    specs.push({ name: 'CATEGORY', value: product.category });
  }

  return specs;
}

export function NewPriceListForm({
  catalogProducts,
  dieCuts = [],
  cardTextures = [],
  customAddons = [],
  foilTypes = [],
  existingPriceList = [],
  editingItem = null,
}: {
  catalogProducts: any[];
  dieCuts?: any[];
  cardTextures?: any[];
  customAddons?: any[];
  foilTypes?: any[];
  existingPriceList?: any[];
  editingItem?: any | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = React.useTransition();
  const [uploading, setUploading] = React.useState(false);

  const initialMatchedProduct = React.useMemo(() => {
    if (!editingItem) return catalogProducts[0] || null;
    const norm = (s?: string | null) => (s || '').trim().toLowerCase();
    return (
      catalogProducts.find(
        (p) =>
          norm(p.name) === norm(editingItem.subCategory) ||
          norm(p.name) === norm(editingItem.categoryName)
      ) ||
      catalogProducts[0] ||
      null
    );
  }, [catalogProducts, editingItem]);

  const [selectedProductId, setSelectedProductId] = React.useState<string>(
    initialMatchedProduct ? String(initialMatchedProduct.id) : ''
  );

  const selectedProduct = React.useMemo(
    () => catalogProducts.find((p) => String(p.id) === selectedProductId) || null,
    [catalogProducts, selectedProductId]
  );

  const availableSubProducts = React.useMemo(
    () => (selectedProduct?.subProducts || []).filter((sp: any) => sp.isActive !== false),
    [selectedProduct]
  );

  const initialMatchedSubId = React.useMemo(() => {
    const subs = (initialMatchedProduct?.subProducts || []).filter(
      (sp: any) => sp.isActive !== false
    );
    if (!editingItem) return subs[0] ? String(subs[0].id) : '';
    const norm = (s?: string | null) => (s || '').trim().toLowerCase();
    const matched = subs.find((sp: any) => norm(sp.name) === norm(editingItem.productName));
    return matched ? String(matched.id) : subs[0] ? String(subs[0].id) : '';
  }, [initialMatchedProduct, editingItem]);

  const [selectedSubProductId, setSelectedSubProductId] = React.useState<string>(
    initialMatchedSubId
  );

  const selectedSubProduct = React.useMemo(
    () => availableSubProducts.find((sp: any) => String(sp.id) === selectedSubProductId) || null,
    [availableSubProducts, selectedSubProductId]
  );

  const parsedInitialSpecs = React.useMemo(() => {
    const raw: SpecColumn[] = Array.isArray(editingItem?.specColumns)
      ? editingItem.specColumns
      : [];
    const baseSpecs: SpecColumn[] = [];
    const initAddons: Record<string, string> = {};
    let initSpotUv = '';

    for (const col of raw) {
      const upper = (col.name || '').toUpperCase();
      if (upper === 'SPOT UV ADDON (₹)') {
        initSpotUv = String(col.value || '').replace(/[^\d.]/g, '');
      } else if (
        upper.startsWith('DIE-CUT:') ||
        upper === 'DIE-CUT ADDON' ||
        upper.startsWith('TEXTURE:') ||
        upper.startsWith('FOIL:') ||
        upper.startsWith('ADDON:')
      ) {
        initAddons[col.name] = String(col.value || '').replace(/[^\d.]/g, '');
      } else {
        baseSpecs.push(col);
      }
    }
    return { baseSpecs, initAddons, initSpotUv };
  }, [editingItem]);

  const [specColumns, setSpecColumns] = React.useState<SpecColumn[]>(() =>
    editingItem && parsedInitialSpecs.baseSpecs.length > 0
      ? parsedInitialSpecs.baseSpecs
      : buildSpecsFromSubProduct(selectedProduct, selectedSubProduct)
  );
  const [quantityTiers, setQuantityTiers] = React.useState<QuantityTier[]>(() => {
    if (editingItem && Array.isArray(editingItem.quantityTiers) && editingItem.quantityTiers.length > 0) {
      return editingItem.quantityTiers.map((t: any) => ({
        quantity: Number(t.quantity) || 100,
        singleSidePrice: String(t.singleSidePrice ?? ''),
        doubleSidePrice: String(t.doubleSidePrice ?? ''),
        workingDays: String(t.workingDays ?? ''),
        hsnCode: String(t.hsnCode ?? ''),
        gstPercentage: String(t.gstPercentage ?? ''),
      }));
    }
    return buildDefaultTiers();
  });
  const [shippingType, setShippingType] = React.useState<'included' | 'excluded'>(
    editingItem?.shippingType === 'included' ? 'included' : 'excluded'
  );
  const [packagingCost, setPackagingCost] = React.useState(
    editingItem?.packagingCost ? String(editingItem.packagingCost) : ''
  );
  const [remarks, setRemarks] = React.useState(editingItem?.remarks || '');
  const [file, setFile] = React.useState<File | null>(null);

  // Restored Paper, Finish & Add-on Price fields
  const [paperType, setPaperType] = React.useState(editingItem?.paperType || '');
  const [finishType, setFinishType] = React.useState(editingItem?.finishType || '');
  const [colorType, setColorType] = React.useState(editingItem?.colorType || '');
  const [laminationType, setLaminationType] = React.useState(editingItem?.laminationType || '');
  const [isGlossy, setIsGlossy] = React.useState(Boolean(editingItem?.isGlossy));
  const [isMatt, setIsMatt] = React.useState(Boolean(editingItem?.isMatt));
  const [isFAndB, setIsFAndB] = React.useState(Boolean(editingItem?.isFAndB));
  const [spotUvPrice, setSpotUvPrice] = React.useState(parsedInitialSpecs.initSpotUv);
  const [addonPrices, setAddonPrices] = React.useState<Record<string, string>>(
    parsedInitialSpecs.initAddons
  );

  // Check if selected Product + Sub-Product already exists (only when adding new)
  const existingDuplicate = React.useMemo(() => {
    if (editingItem || !selectedProduct) return null;
    const norm = (s?: string | null) => (s || '').trim().toLowerCase();
    const targetProd = norm(selectedProduct.name);
    const targetSub = norm(selectedSubProduct?.name || selectedProduct.name);
    return (
      existingPriceList.find(
        (item) =>
          norm(item.productName) === targetSub &&
          norm(item.subCategory) === targetProd
      ) || null
    );
  }, [editingItem, existingPriceList, selectedProduct, selectedSubProduct]);

  const availableDieCuts = React.useMemo(() => {
    const allowed: number[] = Array.isArray(selectedSubProduct?.allowedDieCuts)
      ? selectedSubProduct.allowedDieCuts
      : [];
    return allowed.length > 0
      ? dieCuts.filter((d) => allowed.includes(d.id))
      : dieCuts;
  }, [selectedSubProduct, dieCuts]);

  const availableTextures = React.useMemo(() => {
    const allowed: number[] = Array.isArray(selectedSubProduct?.allowedCardTextures)
      ? selectedSubProduct.allowedCardTextures
      : [];
    return allowed.length > 0
      ? cardTextures.filter((t) => allowed.includes(t.id))
      : cardTextures;
  }, [selectedSubProduct, cardTextures]);

  const availableFoils = React.useMemo(() => {
    const allowed: number[] = Array.isArray(selectedSubProduct?.allowedFoils)
      ? selectedSubProduct.allowedFoils
      : [];
    return allowed.length > 0
      ? foilTypes.filter((f) => allowed.includes(f.id))
      : foilTypes;
  }, [selectedSubProduct, foilTypes]);

  const availableCustomAddons = React.useMemo(() => {
    const allowed: number[] = Array.isArray(selectedSubProduct?.allowedCustomAddons)
      ? selectedSubProduct.allowedCustomAddons
      : [];
    return allowed.length > 0
      ? customAddons.filter((a) => allowed.includes(a.id))
      : customAddons;
  }, [selectedSubProduct, customAddons]);

  // When Product changes, reset Sub-Product to the first active one
  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = catalogProducts.find((p) => String(p.id) === prodId);
    const subs = (prod?.subProducts || []).filter((sp: any) => sp.isActive !== false);
    const firstSub = subs[0] || null;
    setSelectedSubProductId(firstSub ? String(firstSub.id) : '');
    setSpecColumns(buildSpecsFromSubProduct(prod, firstSub));

    const slabQtys = Array.isArray(firstSub?.priceSlabs)
      ? firstSub.priceSlabs.map((s: any) => Number(s.count)).filter((n: number) => n > 0)
      : [];
    setQuantityTiers(buildDefaultTiers(slabQtys.length > 0 ? slabQtys : DEFAULT_QUANTITIES));
  };

  // When Sub-Product changes, auto-populate specs & quantity tiers from catalog details
  const handleSubProductChange = (subId: string) => {
    setSelectedSubProductId(subId);
    const sub = availableSubProducts.find((sp: any) => String(sp.id) === subId) || null;
    setSpecColumns(buildSpecsFromSubProduct(selectedProduct, sub));

    const slabQtys = Array.isArray(sub?.priceSlabs)
      ? sub.priceSlabs.map((s: any) => Number(s.count)).filter((n: number) => n > 0)
      : [];
    setQuantityTiers(buildDefaultTiers(slabQtys.length > 0 ? slabQtys : DEFAULT_QUANTITIES));
  };

  const updateSpec = (idx: number, field: 'name' | 'value', val: string) => {
    setSpecColumns((prev) => prev.map((col, i) => (i === idx ? { ...col, [field]: val } : col)));
  };

  const updateTier = (idx: number, field: keyof QuantityTier, val: string) => {
    setQuantityTiers((prev) =>
      prev.map((tier, i) =>
        i === idx
          ? {
              ...tier,
              [field]: field === 'quantity' ? Math.max(1, Number(val) || 0) : val,
            }
          : tier
      )
    );
  };

  const addQuantityTier = () => {
    const lastQty = quantityTiers[quantityTiers.length - 1]?.quantity || 0;
    setQuantityTiers((prev) => [
      ...prev,
      {
        quantity: lastQty + 100,
        singleSidePrice: '',
        doubleSidePrice: '',
        workingDays: '',
        hsnCode: prev[0]?.hsnCode || '',
        gstPercentage: prev[0]?.gstPercentage || '',
      },
    ]);
  };

  const removeQuantityTier = (idx: number) => {
    if (quantityTiers.length <= 1) return;
    setQuantityTiers((prev) => prev.filter((_, i) => i !== idx));
  };

  const applyFirstToAll = (field: 'workingDays' | 'hsnCode' | 'gstPercentage') => {
    const val = quantityTiers[0]?.[field] || '';
    if (!val) return;
    setQuantityTiers((prev) => prev.map((t) => ({ ...t, [field]: val })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) {
      toast({
        variant: 'destructive',
        title: 'Select a Product',
        description: 'Please select a Product and Sub-Product from the catalog.',
      });
      return;
    }

    const hasAtLeastOnePrice = quantityTiers.some(
      (t) => t.singleSidePrice.trim() !== '' || t.doubleSidePrice.trim() !== ''
    );
    if (!hasAtLeastOnePrice) {
      toast({
        variant: 'destructive',
        title: 'Pricing required',
        description: 'Enter Single Side or Double Side price (inclusive of GST) for at least one quantity.',
      });
      return;
    }

    let uploadedUrl =
      editingItem?.imageUrl || selectedSubProduct?.imageUrl || selectedProduct?.imageUrl || '';
    if (file) {
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('folder', 'price-lists');
        const uploadRes = await fetch('/api/upload', { method: 'POST', body: formData });
        if (!uploadRes.ok) throw new Error('Failed to upload image');
        const uploadData = await uploadRes.json();
        if (uploadData.success && uploadData.url) uploadedUrl = uploadData.url;
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Upload Failed',
          description: err.message || 'Could not upload sample image.',
        });
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    const finalCategory = selectedProduct.collection?.name || selectedProduct.category || selectedProduct.name;
    const finalSubProductName = selectedSubProduct?.name || selectedProduct.name;

    const findSpec = (key: string) =>
      specColumns.find((c) => c.name.toUpperCase().includes(key))?.value || null;
    const findQtyPrice = (qty: number) => {
      const match = quantityTiers.find((t) => t.quantity === qty);
      const val = match?.singleSidePrice || match?.doubleSidePrice;
      return val ? Number(val) : null;
    };

    startTransition(async () => {
      try {
        const addonSpecEntries: SpecColumn[] = [];
        if (spotUvPrice.trim()) {
          addonSpecEntries.push({ name: 'SPOT UV ADDON (₹)', value: spotUvPrice.trim() });
        }
        Object.entries(addonPrices).forEach(([label, val]) => {
          if (val && val.trim()) {
            addonSpecEntries.push({ name: label, value: `₹${val.trim()} (incl. GST)` });
          }
        });

        const res = await savePriceListItem({
          id: editingItem?.id,
          catalogName: `${selectedProduct.name} — ${finalSubProductName}`,
          imageUrl: uploadedUrl,
          categoryName: finalCategory,
          subCategory: selectedProduct.name,
          productName: finalSubProductName,
          size: findSpec('SIZE'),
          gsm: findSpec('THICKNESS') || findSpec('GSM'),
          paperType: paperType.trim() || null,
          finishType: finishType.trim() || null,
          colorType: colorType.trim() || null,
          laminationType: laminationType.trim() || findSpec('LAMINATION'),
          isGlossy,
          isMatt,
          isFAndB,
          qty250: findQtyPrice(250) ?? findQtyPrice(200),
          qty500: findQtyPrice(500),
          qty1000: findQtyPrice(1000),
          qty5000: findQtyPrice(5000),
          specColumns: [...specColumns.filter((c) => c.name.trim()), ...addonSpecEntries],
          quantityTiers,
          shippingType,
          packagingCost: packagingCost ? Number(packagingCost) : null,
          remarks: remarks.trim() || null,
          isActive: true,
        });

        if (res.success) {
          toast({
            title: 'Price List Sheet Saved',
            description: 'Your GST-inclusive pricing sheet has been submitted for admin approval.',
          });
          router.push('/printer/price-list');
          router.refresh();
        }
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Submission Failed',
          description: err.message || 'Could not save price list sheet.',
        });
      }
    });
  };

  return (
    <div className="max-w-[1500px] mx-auto p-4 md:p-8 pb-20 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button asChild variant="outline" className="rounded-full font-bold text-xs">
          <Link href="/printer/price-list">
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Price List
          </Link>
        </Button>
      </div>

      <div className="bg-white rounded-[2.5rem] shadow-xl shadow-purple-900/5 border border-purple-100 overflow-hidden">
        <div className="bg-gradient-to-r from-[#091642] via-[#1e1b4b] to-[#4c1d95] px-6 sm:px-8 py-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-6 w-6 text-[#f07000]" />
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                Product &amp; Sub-Product Pricing Entry
              </h1>
            </div>
            <span className="px-3.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
              All Prices Are Inclusive of GST
            </span>
          </div>
          <p className="text-purple-100 text-xs sm:text-sm mt-1">
            Select a Product and Sub-Product from the AmazoPrint catalog to auto-load specifications, then enter your GST-inclusive rates.
          </p>
        </div>

        {catalogProducts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Package className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-800">No catalog products available yet</p>
            <p className="text-xs text-slate-500">
              Admin needs to add Products &amp; Sub-Products first before printers can submit pricing.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-8">
            {/* Edit Mode / Duplicate Product Banner */}
            {editingItem && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
                <Info className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  Editing <strong>{editingItem.catalogName || editingItem.productName}</strong>. Saving changes will resubmit this price list for <strong>Admin Approval</strong>.
                </span>
              </div>
            )}

            {existingDuplicate && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>
                    You have already added pricing for <strong>{selectedProduct?.name} — {selectedSubProduct?.name || selectedProduct?.name}</strong>. Each product can only be added once.
                  </span>
                </div>
                <Button asChild size="sm" variant="outline" className="rounded-full border-rose-300 text-rose-700 hover:bg-rose-100 font-bold text-xs">
                  <Link href={`/printer/price-list/new?edit=${existingDuplicate.id}`}>
                    Edit Existing Entry
                  </Link>
                </Button>
              </div>
            )}

            {/* Catalog Product & Sub-Product Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-purple-50/50 p-5 rounded-3xl border border-purple-100">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">
                  1. Select Catalog Product <span className="text-rose-500">*</span>
                </Label>
                <Select value={selectedProductId} onValueChange={handleProductChange} disabled={Boolean(editingItem)}>
                  <SelectTrigger className="h-11 rounded-xl bg-white font-semibold">
                    <SelectValue placeholder="Choose a product" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalogProducts.map((prod) => (
                      <SelectItem key={prod.id} value={String(prod.id)}>
                        {prod.collection?.name ? `[${prod.collection.name}] ` : ''}
                        {prod.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">
                  2. Select Sub-Product <span className="text-rose-500">*</span>
                </Label>
                <Select
                  value={selectedSubProductId}
                  onValueChange={handleSubProductChange}
                  disabled={Boolean(editingItem) || availableSubProducts.length === 0}
                >
                  <SelectTrigger className="h-11 rounded-xl bg-white font-semibold">
                    <SelectValue
                      placeholder={
                        availableSubProducts.length === 0
                          ? 'Uses base product'
                          : 'Choose a sub-product'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSubProducts.map((sp: any) => (
                      <SelectItem key={sp.id} value={String(sp.id)}>
                        {sp.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Auto-Loaded Specifications */}
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Product Specifications (Auto-Loaded from Catalog)
                </h2>
                <p className="text-xs text-slate-500">
                  Review or fine-tune the specification values for this sub-product.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {specColumns.map((col, idx) => (
                  <div
                    key={idx}
                    className="rounded-3xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2"
                  >
                    <p className="text-[11px] font-black uppercase tracking-wider text-purple-800 px-1">
                      {col.name}
                    </p>
                    <Input
                      value={col.value}
                      onChange={(e) => updateSpec(idx, 'value', e.target.value)}
                      placeholder={`Enter ${col.name.toLowerCase()}`}
                      className="h-10 text-xs bg-white rounded-xl"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* GST-Inclusive Notice */}
            <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 font-semibold">
              <Info className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                All Single Side and Double Side prices entered below <strong>must be inclusive of GST</strong>.
              </span>
            </div>

            {/* Quantity Pricing Matrix */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Quantity Pricing &amp; Tax Matrix (All Prices Include GST)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Fill in Single/Double side pricing (incl. GST), working days, HSN/SAC, and GST %.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button type="button" variant="outline" size="sm" onClick={() => applyFirstToAll('workingDays')} className="rounded-full text-[11px] h-8">
                    Copy Days to All
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => applyFirstToAll('hsnCode')} className="rounded-full text-[11px] h-8">
                    Copy HSN to All
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => applyFirstToAll('gstPercentage')} className="rounded-full text-[11px] h-8">
                    Copy GST% to All
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={addQuantityTier} className="rounded-full text-[11px] h-8 border-purple-200 text-purple-700 font-bold">
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Qty
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-3xl border border-slate-200 shadow-xs">
                <table className="w-full text-xs border-collapse min-w-[960px]">
                  <thead>
                    <tr className="bg-[#091642] text-white">
                      <th className="p-3 text-left font-bold w-48 sticky left-0 bg-[#091642] z-10">
                        QUANTITY
                      </th>
                      {quantityTiers.map((tier, idx) => (
                        <th key={idx} className="p-2 min-w-[96px]">
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              value={tier.quantity}
                              onChange={(e) => updateTier(idx, 'quantity', e.target.value)}
                              className="h-7 text-center font-bold text-xs bg-white/15 border-white/20 text-white rounded-lg px-1"
                            />
                            {quantityTiers.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeQuantityTier(idx)}
                                className="text-white/60 hover:text-rose-300"
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {[
                      { key: 'singleSidePrice', label: 'Single Side (₹ incl. GST)', placeholder: '0' },
                      { key: 'doubleSidePrice', label: 'Double Side (₹ incl. GST)', placeholder: '0' },
                      { key: 'workingDays', label: 'Working Days', placeholder: 'e.g. 2' },
                      { key: 'hsnCode', label: 'HSN / SAC Code', placeholder: '4911' },
                      { key: 'gstPercentage', label: 'GST Percentage (%)', placeholder: '18' },
                    ].map((row) => (
                      <tr key={row.key}>
                        <td className="p-3 font-bold text-slate-700 bg-slate-50 sticky left-0 z-10 border-r border-slate-100">
                          {row.label}
                        </td>
                        {quantityTiers.map((tier, idx) => (
                          <td key={idx} className="p-2">
                            <Input
                              value={String(tier[row.key as keyof QuantityTier] ?? '')}
                              onChange={(e) =>
                                updateTier(idx, row.key as keyof QuantityTier, e.target.value)
                              }
                              placeholder={row.placeholder}
                              className="h-8 text-center text-xs rounded-xl border-slate-200"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Paper, Finish & Print Attributes */}
            <div className="bg-slate-50/70 p-5 rounded-3xl border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <Label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Paper, Finish &amp; Print Specifications
                </Label>
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isGlossy}
                      onChange={(e) => setIsGlossy(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Glossy
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isMatt}
                      onChange={(e) => setIsMatt(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Matte
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFAndB}
                      onChange={(e) => setIsFAndB(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Front &amp; Back (F&amp;B)
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Paper Type</Label>
                  <Input
                    value={paperType}
                    onChange={(e) => setPaperType(e.target.value)}
                    placeholder="e.g., Art Card / Ivory / Velvet"
                    className="h-9 rounded-xl bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Finish Type</Label>
                  <Input
                    value={finishType}
                    onChange={(e) => setFinishType(e.target.value)}
                    placeholder="e.g., Matte / Gloss / Velvet"
                    className="h-9 rounded-xl bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Color Type</Label>
                  <Input
                    value={colorType}
                    onChange={(e) => setColorType(e.target.value)}
                    placeholder="e.g., CMYK / Pantone / B&W"
                    className="h-9 rounded-xl bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px] font-bold text-slate-600">Lamination Type</Label>
                  <Input
                    value={laminationType}
                    onChange={(e) => setLaminationType(e.target.value)}
                    placeholder="e.g., Soft Touch / Thermal"
                    className="h-9 rounded-xl bg-white text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Die-Cut, Foil, Texture & Custom Add-on Prices */}
            <div className="bg-purple-50/40 p-5 rounded-3xl border border-purple-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Die-Cut &amp; Add-on Prices (₹ incl. GST)
                  </Label>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Enter extra charges (inclusive of GST) for die-cuts, textures, foils, spot UV, or custom add-ons.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Spot UV */}
                <div className="space-y-1 bg-white p-3 rounded-2xl border border-slate-200/80">
                  <Label className="text-[11px] font-bold text-slate-700">Spot UV Add-on (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    value={spotUvPrice}
                    onChange={(e) => setSpotUvPrice(e.target.value)}
                    placeholder="0.00"
                    className="h-9 rounded-xl text-xs"
                  />
                </div>

                {/* Die-Cut Add-ons */}
                {availableDieCuts.length > 0 ? (
                  availableDieCuts.map((dc: any) => {
                    const key = `DIE-CUT: ${dc.name}`;
                    return (
                      <div key={`dc-${dc.id}`} className="space-y-1 bg-white p-3 rounded-2xl border border-slate-200/80">
                        <Label className="text-[11px] font-bold text-slate-700 truncate block">
                          Die-Cut · {dc.name} (₹)
                        </Label>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={addonPrices[key] || ''}
                          onChange={(e) => setAddonPrices((p) => ({ ...p, [key]: e.target.value }))}
                          placeholder="0.00"
                          className="h-9 rounded-xl text-xs"
                        />
                      </div>
                    );
                  })
                ) : (
                  <div className="space-y-1 bg-white p-3 rounded-2xl border border-slate-200/80">
                    <Label className="text-[11px] font-bold text-slate-700">Die-Cut Add-on (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      value={addonPrices['DIE-CUT ADDON'] || ''}
                      onChange={(e) => setAddonPrices((p) => ({ ...p, ['DIE-CUT ADDON']: e.target.value }))}
                      placeholder="0.00"
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                )}

                {/* Card Textures */}
                {availableTextures.map((tx: any) => {
                  const key = `TEXTURE: ${tx.name}`;
                  return (
                    <div key={`tx-${tx.id}`} className="space-y-1 bg-white p-3 rounded-2xl border border-slate-200/80">
                      <Label className="text-[11px] font-bold text-slate-700 truncate block">
                        Texture · {tx.name} (₹)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={addonPrices[key] || ''}
                        onChange={(e) => setAddonPrices((p) => ({ ...p, [key]: e.target.value }))}
                        placeholder="0.00"
                        className="h-9 rounded-xl text-xs"
                      />
                    </div>
                  );
                })}

                {/* Foil Types */}
                {availableFoils.map((fl: any) => {
                  const key = `FOIL: ${fl.name}`;
                  return (
                    <div key={`fl-${fl.id}`} className="space-y-1 bg-white p-3 rounded-2xl border border-slate-200/80">
                      <Label className="text-[11px] font-bold text-slate-700 truncate block">
                        Foil · {fl.name} (₹)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={addonPrices[key] || ''}
                        onChange={(e) => setAddonPrices((p) => ({ ...p, [key]: e.target.value }))}
                        placeholder="0.00"
                        className="h-9 rounded-xl text-xs"
                      />
                    </div>
                  );
                })}

                {/* Custom Add-ons */}
                {availableCustomAddons.map((ad: any) => {
                  const key = `ADDON: ${ad.name}`;
                  return (
                    <div key={`ad-${ad.id}`} className="space-y-1 bg-white p-3 rounded-2xl border border-slate-200/80">
                      <Label className="text-[11px] font-bold text-slate-700 truncate block">
                        Add-on · {ad.name} (₹)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        value={addonPrices[key] || ''}
                        onChange={(e) => setAddonPrices((p) => ({ ...p, [key]: e.target.value }))}
                        placeholder="0.00"
                        className="h-9 rounded-xl text-xs"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Shipping & AmazoPrint Packaging Cost */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50/70 p-5 rounded-3xl border border-slate-200/80">
              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-purple-600" />
                  Shipping
                </Label>
                <div className="flex gap-2">
                  {(['included', 'excluded'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setShippingType(opt)}
                      className={cn(
                        'flex-1 h-10 rounded-full text-xs font-bold capitalize border transition-all',
                        shippingType === opt
                          ? 'bg-[#091642] text-white border-[#091642]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-purple-200'
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-[#f07000]" />
                  AmazoPrint Brand Packaging Cost (₹ incl. GST)
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={packagingCost}
                  onChange={(e) => setPackagingCost(e.target.value)}
                  placeholder="e.g., 25"
                  className="h-10 rounded-xl bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">
                  Sample Product Image (Optional)
                </Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">
                  Additional Remarks (Optional)
                </Label>
                <Textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Paper stock notes, finish options, or turnaround details..."
                  className="min-h-[70px] rounded-xl"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button asChild type="button" variant="outline" className="rounded-full px-6">
                <Link href="/printer/price-list">Cancel</Link>
              </Button>
              <Button
                type="submit"
                disabled={isPending || uploading || Boolean(existingDuplicate)}
                className="rounded-full px-8 h-12 bg-gradient-to-r from-purple-600 to-violet-700 hover:from-purple-700 hover:to-violet-800 font-bold shadow-lg shadow-purple-600/20"
              >
                {isPending || uploading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {editingItem ? 'Update & Resubmit for Approval' : 'Submit for Admin Approval'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
