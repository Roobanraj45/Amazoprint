'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calculator,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  Info,
  Layers,
  Loader2,
  Package,
  Plus,
  Save,
  Send,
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
import { cn, resolveImagePath } from '@/lib/utils';

interface AddonVariable {
  key: string;
  label: string;
  group: string;
  summary: string;
}

interface SizeMatrixTier {
  quantity: number;
  singleSidePrice: string;
  doubleSidePrice: string;
  addonPrices: Record<string, string>;
  packagingCost: string;
  workingDays: string;
  hsnCode: string;
  gstPercentage: string;
}

interface SizeMatrix {
  sizeId: string;
  sizeLabel: string;
  isActive: boolean;
  quantityTiers: SizeMatrixTier[];
}

const DEFAULT_QUANTITIES = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];

function getQuantitiesForSubProduct(subProduct: any): number[] {
  if (Array.isArray(subProduct?.priceSlabs) && subProduct.priceSlabs.length > 0) {
    const qs = subProduct.priceSlabs
      .map((s: any) => Number(s.quantity ?? s.count))
      .filter((n: number) => !isNaN(n) && n > 0);
    if (qs.length > 0) return Array.from(new Set<number>(qs)).sort((a, b) => a - b);
  }
  return DEFAULT_QUANTITIES;
}

function getSizesForSubProduct(subProduct: any): Array<{ sizeId: string; sizeLabel: string }> {
  if (Array.isArray(subProduct?.sizes) && subProduct.sizes.length > 0) {
    const active = subProduct.sizes.filter((s: any) => s.isActive !== false);
    const list = active.length > 0 ? active : subProduct.sizes;
    return list.map((s: any, idx: number) => ({
      sizeId: String(s.id || `size-${idx}`),
      sizeLabel:
        s.name && s.width && s.height
          ? `${s.width} × ${s.height} ${s.unit || subProduct.unitType || 'mm'} (${s.name})`
          : s.name || `${s.width || 93} × ${s.height || 56} ${s.unit || 'mm'}`,
    }));
  }

  if (subProduct?.width && subProduct?.height) {
    return [
      {
        sizeId: 'default-size',
        sizeLabel: `${subProduct.width} × ${subProduct.height} ${subProduct.unitType || 'mm'} (Standard)`,
      },
    ];
  }

  return [{ sizeId: 'standard', sizeLabel: 'Standard Size' }];
}

function extractVariablesForSubProduct(
  subProduct: any,
  dieCuts: any[],
  cardTextures: any[],
  customAddons: any[],
  foilTypes: any[]
): AddonVariable[] {
  const vars: AddonVariable[] = [];
  const seen = new Set<string>();
  const addVar = (key: string, label: string, group: string, summary: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    vars.push({ key, label, group, summary });
  };

  if (Array.isArray(subProduct?.customAddonSections)) {
    for (const sec of subProduct.customAddonSections) {
      if (Array.isArray(sec?.items)) {
        for (const item of sec.items) {
          if (!item?.name) continue;
          addVar(
            `${sec.title || 'Option'}: ${item.name}`,
            `${item.name} (${sec.title || 'Add-on'})`,
            sec.title || 'Add-on',
            item.name
          );
        }
      }
    }
  }

  const allowedDie: number[] = Array.isArray(subProduct?.allowedDieCuts)
    ? subProduct.allowedDieCuts
    : [];
  const matchedDie =
    allowedDie.length > 0 ? dieCuts.filter((d) => allowedDie.includes(d.id)) : [];
  matchedDie.forEach((dc) =>
    addVar(`Die-Cut: ${dc.name}`, `Die-Cut · ${dc.name}`, 'Die-Cut', dc.name)
  );

  const allowedTex: number[] = Array.isArray(subProduct?.allowedCardTextures)
    ? subProduct.allowedCardTextures
    : [];
  const matchedTex =
    allowedTex.length > 0 ? cardTextures.filter((t) => allowedTex.includes(t.id)) : [];
  matchedTex.forEach((tx) =>
    addVar(`Texture: ${tx.name}`, `Texture · ${tx.name}`, 'Texture', tx.name)
  );

  const allowedFoil: number[] = Array.isArray(subProduct?.allowedFoils)
    ? subProduct.allowedFoils
    : [];
  const matchedFoil =
    allowedFoil.length > 0 ? foilTypes.filter((f) => allowedFoil.includes(f.id)) : [];
  matchedFoil.forEach((fl) =>
    addVar(`Foil: ${fl.name}`, `Foil · ${fl.name}`, 'Foil', fl.name)
  );

  const allowedCustom: number[] = Array.isArray(subProduct?.allowedCustomAddons)
    ? subProduct.allowedCustomAddons
    : [];
  const matchedCustom =
    allowedCustom.length > 0 ? customAddons.filter((a) => allowedCustom.includes(a.id)) : [];
  matchedCustom.forEach((ad) =>
    addVar(`Add-on: ${ad.name}`, `Add-on · ${ad.name}`, 'Add-on', ad.name)
  );

  if (subProduct?.spotUvAllowed) {
    addVar('Spot UV Gloss', 'Spot UV Gloss (Add-on)', 'Finishing', 'Spot UV');
  }

  // Multi-page printing rows when Admin configures No. of Pages / Sides > 2 (e.g. 5 Pages)
  const configuredPages = Math.max(1, Number(subProduct?.maxPages || 1));
  if (configuredPages > 2) {
    for (let p = 3; p <= configuredPages; p++) {
      addVar(
        `Page ${p} Price`,
        `Page ${p} Printing (Incl. GST)`,
        'Pages',
        `Page ${p} of ${configuredPages}`
      );
    }
  }

  // Fallback general add-on rows if nothing is configured on subProduct yet
  if (vars.length === 0) {
    addVar('Finished Paper', 'Finished Paper (Add-on / Card)', 'Finish', 'Matte / Gloss');
    addVar('Die-Cut Add-on', 'Die-Cut (Add-on / Card)', 'Die-Cut', 'Custom Die-Cut');
  }

  return vars;
}

function buildMatrixForSize(
  size: { sizeId: string; sizeLabel: string },
  quantities: number[],
  hsnDefault = '4911',
  gstDefault = '18%'
): SizeMatrix {
  return {
    sizeId: size.sizeId,
    sizeLabel: size.sizeLabel,
    isActive: true,
    quantityTiers: quantities.map((qty) => ({
      quantity: qty,
      singleSidePrice: '',
      doubleSidePrice: '',
      addonPrices: {},
      packagingCost: '',
      workingDays: '',
      hsnCode: hsnDefault,
      gstPercentage: gstDefault,
    })),
  };
}

function calcColumnTotal(tier: SizeMatrixTier, configuredPages = 1): number {
  const firstPage = parseFloat(tier.singleSidePrice || '0') || 0;
  const backOrExtraPerPage = parseFloat(tier.doubleSidePrice || '0') || 0;

  let explicitExtraPagesSum = 0;
  let hasExplicitExtraPages = false;
  let otherAddonsSum = 0;

  for (const [key, val] of Object.entries(tier.addonPrices || {})) {
    const num = parseFloat(val || '0') || 0;
    if (/^Page\s+\d+\s+Price$/i.test(key)) {
      if (val && val.trim() !== '') hasExplicitExtraPages = true;
      explicitExtraPagesSum += num;
    } else {
      otherAddonsSum += num;
    }
  }

  let pagesCost = firstPage + backOrExtraPerPage;
  if (hasExplicitExtraPages) {
    pagesCost = firstPage + backOrExtraPerPage + explicitExtraPagesSum;
  } else if (configuredPages > 2 && backOrExtraPerPage > 0) {
    // When product has > 2 pages (e.g. 5 pages) and individual Page 3..N are blank,
    // backOrExtraPerPage acts as per-extra-page cost across (configuredPages - 1) pages
    pagesCost = firstPage + backOrExtraPerPage * (configuredPages - 1);
  }

  const pkg = parseFloat(tier.packagingCost || '0') || 0;
  return pagesCost + otherAddonsSum + pkg;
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

  const productVariables = React.useMemo(
    () =>
      extractVariablesForSubProduct(
        selectedSubProduct,
        dieCuts,
        cardTextures,
        customAddons,
        foilTypes
      ),
    [selectedSubProduct, dieCuts, cardTextures, customAddons, foilTypes]
  );

  const buildInitialMatrices = React.useCallback(
    (sub: any): SizeMatrix[] => {
      const sizes = getSizesForSubProduct(sub);
      const qtys = getQuantitiesForSubProduct(sub);
      const hsn = sub?.hsnCode || '4911';
      return sizes.map((sz) => buildMatrixForSize(sz, qtys, hsn, '18%'));
    },
    []
  );

  const [sizeMatrices, setSizeMatrices] = React.useState<SizeMatrix[]>(() => {
    const base = buildInitialMatrices(selectedSubProduct);
    if (editingItem && Array.isArray(editingItem.sizeMatrices) && editingItem.sizeMatrices.length > 0) {
      const savedById = new Map<string, SizeMatrix>(
        editingItem.sizeMatrices.map((m: SizeMatrix) => [m.sizeId, m])
      );
      const merged = base.map((b) => savedById.get(b.sizeId) || b);
      // Keep any previously saved custom sizes not in current base
      editingItem.sizeMatrices.forEach((m: SizeMatrix) => {
        if (!merged.some((x) => x.sizeId === m.sizeId)) merged.push(m);
      });
      return merged;
    }
    if (editingItem && Array.isArray(editingItem.quantityTiers) && editingItem.quantityTiers.length > 0) {
      if (base[0]) {
        base[0].quantityTiers = editingItem.quantityTiers.map((t: any) => ({
          quantity: Number(t.quantity) || 100,
          singleSidePrice: String(t.singleSidePrice ?? ''),
          doubleSidePrice: String(t.doubleSidePrice ?? ''),
          addonPrices: {},
          packagingCost: editingItem.packagingCost ? String(editingItem.packagingCost) : '',
          workingDays: String(t.workingDays ?? ''),
          hsnCode: String(t.hsnCode ?? '4911'),
          gstPercentage: String(t.gstPercentage || '18%'),
        }));
      }
      return base;
    }
    return base;
  });

  const [expandedSizeIds, setExpandedSizeIds] = React.useState<Record<string, boolean>>(() => {
    const first = sizeMatrices[0]?.sizeId;
    return first ? { [first]: true } : {};
  });
  const [focusedSizeId, setFocusedSizeId] = React.useState<string>(
    sizeMatrices[0]?.sizeId || ''
  );

  const [shippingCost, setShippingCost] = React.useState<string>(() => {
    const saved = Array.isArray(editingItem?.specColumns)
      ? editingItem.specColumns.find((c: any) => String(c.name).toUpperCase().includes('SHIPPING'))
      : null;
    if (saved?.value !== undefined && saved?.value !== null && String(saved.value).trim() !== '') {
      return String(saved.value).replace(/[^\d.]/g, '') || '0';
    }
    return '0';
  });
  const [remarks, setRemarks] = React.useState(editingItem?.remarks || '');
  const [file, setFile] = React.useState<File | null>(null);
  const [activePreviewIdx, setActivePreviewIdx] = React.useState(0);

  const previewImages = React.useMemo(() => {
    const imgs: string[] = [];
    if (selectedSubProduct?.imageUrl) imgs.push(selectedSubProduct.imageUrl);
    if (Array.isArray(selectedSubProduct?.imageUrls)) {
      selectedSubProduct.imageUrls.forEach((u: string) => {
        if (u && !imgs.includes(u)) imgs.push(u);
      });
    }
    if (selectedProduct?.imageUrl && !imgs.includes(selectedProduct.imageUrl)) {
      imgs.push(selectedProduct.imageUrl);
    }
    return imgs;
  }, [selectedProduct, selectedSubProduct]);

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

  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = catalogProducts.find((p) => String(p.id) === prodId);
    const subs = (prod?.subProducts || []).filter((sp: any) => sp.isActive !== false);
    const firstSub = subs[0] || null;
    setSelectedSubProductId(firstSub ? String(firstSub.id) : '');
    const nextMatrices = buildInitialMatrices(firstSub);
    setSizeMatrices(nextMatrices);
    setActivePreviewIdx(0);
    if (nextMatrices[0]) {
      setFocusedSizeId(nextMatrices[0].sizeId);
      setExpandedSizeIds({ [nextMatrices[0].sizeId]: true });
    }
  };

  const handleSubProductChange = (subId: string) => {
    setSelectedSubProductId(subId);
    const sub = availableSubProducts.find((sp: any) => String(sp.id) === subId) || null;
    const nextMatrices = buildInitialMatrices(sub);
    setSizeMatrices(nextMatrices);
    setActivePreviewIdx(0);
    if (nextMatrices[0]) {
      setFocusedSizeId(nextMatrices[0].sizeId);
      setExpandedSizeIds({ [nextMatrices[0].sizeId]: true });
    }
  };

  const handleDimensionDropdownChange = (sizeId: string) => {
    setFocusedSizeId(sizeId);
    setExpandedSizeIds((prev) => ({ ...prev, [sizeId]: true }));
  };

  const updateCell = (
    sizeId: string,
    tierIdx: number,
    field: keyof SizeMatrixTier,
    value: string
  ) => {
    setSizeMatrices((prev) =>
      prev.map((m) => {
        if (m.sizeId !== sizeId) return m;
        return {
          ...m,
          quantityTiers: m.quantityTiers.map((t, idx) =>
            idx === tierIdx
              ? {
                  ...t,
                  [field]: field === 'quantity' ? Math.max(1, Number(value) || 0) : value,
                }
              : t
          ),
        };
      })
    );
  };

  const updateAddonCell = (
    sizeId: string,
    tierIdx: number,
    addonKey: string,
    value: string
  ) => {
    setSizeMatrices((prev) =>
      prev.map((m) => {
        if (m.sizeId !== sizeId) return m;
        return {
          ...m,
          quantityTiers: m.quantityTiers.map((t, idx) =>
            idx === tierIdx
              ? {
                  ...t,
                  addonPrices: {
                    ...(t.addonPrices || {}),
                    [addonKey]: value,
                  },
                }
              : t
          ),
        };
      })
    );
  };

  const addQuantityColumn = (sizeId: string) => {
    setSizeMatrices((prev) =>
      prev.map((m) => {
        if (m.sizeId !== sizeId) return m;
        const last = m.quantityTiers[m.quantityTiers.length - 1];
        const nextQty = (last?.quantity || 0) + 100;
        return {
          ...m,
          quantityTiers: [
            ...m.quantityTiers,
            {
              quantity: nextQty,
              singleSidePrice: '',
              doubleSidePrice: '',
              addonPrices: {},
              packagingCost: last?.packagingCost || '',
              workingDays: last?.workingDays || '',
              hsnCode: last?.hsnCode || '4911',
              gstPercentage: last?.gstPercentage || '18%',
            },
          ],
        };
      })
    );
  };

  const removeQuantityColumn = (sizeId: string, tierIdx: number) => {
    setSizeMatrices((prev) =>
      prev.map((m) => {
        if (m.sizeId !== sizeId || m.quantityTiers.length <= 1) return m;
        return {
          ...m,
          quantityTiers: m.quantityTiers.filter((_, idx) => idx !== tierIdx),
        };
      })
    );
  };

  const copyMatrixToOtherSizes = (sourceSizeId: string) => {
    const source = sizeMatrices.find((m) => m.sizeId === sourceSizeId);
    if (!source) return;
    setSizeMatrices((prev) =>
      prev.map((m) =>
        m.sizeId === sourceSizeId
          ? m
          : {
              ...m,
              quantityTiers: source.quantityTiers.map((t) => ({
                ...t,
                addonPrices: { ...(t.addonPrices || {}) },
              })),
            }
      )
    );
    toast({
      title: 'Matrix Copied',
      description: `Copied pricing matrix from ${source.sizeLabel} to all other sizes.`,
    });
  };

  const applyFirstColumnToRow = (
    sizeId: string,
    field: 'packagingCost' | 'workingDays' | 'hsnCode' | 'gstPercentage'
  ) => {
    setSizeMatrices((prev) =>
      prev.map((m) => {
        if (m.sizeId !== sizeId || m.quantityTiers.length < 2) return m;
        const firstVal = m.quantityTiers[0]?.[field] ?? '';
        return {
          ...m,
          quantityTiers: m.quantityTiers.map((t) => ({ ...t, [field]: firstVal })),
        };
      })
    );
    toast({ title: 'Applied across all quantities' });
  };

  const applyFirstColumnAddonToRow = (sizeId: string, addonKey: string) => {
    setSizeMatrices((prev) =>
      prev.map((m) => {
        if (m.sizeId !== sizeId || m.quantityTiers.length < 2) return m;
        const firstVal = m.quantityTiers[0]?.addonPrices?.[addonKey] ?? '';
        return {
          ...m,
          quantityTiers: m.quantityTiers.map((t) => ({
            ...t,
            addonPrices: { ...(t.addonPrices || {}), [addonKey]: firstVal },
          })),
        };
      })
    );
    toast({ title: `Applied "${addonKey}" across all quantities` });
  };

  const submitForm = async (statusMode: 'draft' | 'submit') => {
    if (!selectedProduct) {
      toast({
        variant: 'destructive',
        title: 'Select a Product',
        description: 'Please select a Product and Sub-Product from the catalog.',
      });
      return;
    }

    const hasAnyPrice = sizeMatrices.some((m) =>
      m.quantityTiers.some(
        (t) => t.singleSidePrice.trim() !== '' || t.doubleSidePrice.trim() !== ''
      )
    );
    if (statusMode === 'submit' && !hasAnyPrice) {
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

    const finalCategory =
      selectedProduct.collection?.name || selectedProduct.category || selectedProduct.name;
    const finalSubProductName = selectedSubProduct?.name || selectedProduct.name;

    const primaryMatrix = sizeMatrices.find((m) => m.isActive) || sizeMatrices[0];
    const primaryTiers = (primaryMatrix?.quantityTiers || []).map((t) => ({
      quantity: t.quantity,
      singleSidePrice: t.singleSidePrice,
      doubleSidePrice: t.doubleSidePrice,
      workingDays: t.workingDays,
      hsnCode: t.hsnCode,
      gstPercentage: t.gstPercentage,
    }));

    const findQtyPrice = (qty: number) => {
      const match = primaryTiers.find((t) => t.quantity === qty);
      const val = match?.singleSidePrice || match?.doubleSidePrice;
      return val ? Number(val) : null;
    };

    const avgPackaging = primaryMatrix?.quantityTiers?.[0]?.packagingCost
      ? Number(primaryMatrix.quantityTiers[0].packagingCost)
      : null;

    const specColumns = [
      ...productVariables.map((v) => ({
        name: v.group.toUpperCase(),
        value: v.summary,
      })),
      {
        name: 'SHIPPING COST (₹)',
        value: String(Number(shippingCost || 0)),
      },
    ];

    const derivedShippingType: 'included' | 'excluded' =
      Number(shippingCost || 0) > 0 ? 'excluded' : 'included';

    startTransition(async () => {
      try {
        const res = await savePriceListItem({
          id: editingItem?.id,
          catalogName: `${selectedProduct.name} — ${finalSubProductName}`,
          imageUrl: uploadedUrl,
          categoryName: finalCategory,
          subCategory: selectedProduct.name,
          productName: finalSubProductName,
          size: primaryMatrix?.sizeLabel || null,
          specColumns,
          quantityTiers: primaryTiers,
          sizeMatrices,
          statusMode,
          shippingType: derivedShippingType,
          packagingCost: avgPackaging,
          remarks: remarks.trim() || null,
          isActive: true,
        });

        if (res.success) {
          toast({
            title: statusMode === 'draft' ? 'Draft Saved' : 'Submitted for Approval',
            description:
              statusMode === 'draft'
                ? 'Your matrix draft has been saved.'
                : 'Your GST-inclusive pricing matrix has been submitted for Admin approval.',
          });
          router.push('/printer/price-list');
          router.refresh();
        }
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Submission Failed',
          description: err.message || 'Could not save price list matrix.',
        });
      }
    });
  };

  return (
    <div className="max-w-[1550px] mx-auto p-4 md:p-6 pb-20 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <Button asChild variant="outline" className="rounded-full font-bold text-xs">
          <Link href="/printer/price-list">
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Price List
          </Link>
        </Button>
      </div>

      <div className="bg-white rounded-[2.25rem] shadow-xl shadow-indigo-950/5 border border-slate-200/80 overflow-hidden">
        {/* Top Banner */}
        <div className="bg-gradient-to-r from-[#091642] via-[#1e1b4b] to-[#4c1d95] px-6 sm:px-8 py-5 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-[#f07000]" />
              <h1 className="text-lg sm:text-xl font-black tracking-tight">
                Printing Product – Price List Entry (Matrix View)
              </h1>
            </div>
            <p className="text-purple-100/90 text-xs mt-1">
              Enter your printing price for the selected product. Product details, variables and quantities are auto-loaded from Admin.
            </p>
          </div>
          <span className="px-4 py-1.5 rounded-full bg-indigo-500/30 border border-indigo-300/30 text-white text-xs font-bold">
            All Prices Are Inclusive of GST
          </span>
        </div>

        {/* Status / Duplicate / Edit Banner */}
        <div className="px-6 pt-5 space-y-3">
          {editingItem && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
              <Info className="h-4 w-4 text-amber-600 shrink-0" />
              <span>
                Editing <strong>{editingItem.catalogName || editingItem.productName}</strong>. Submitting updates will move it back to <strong>Admin Approval</strong>.
              </span>
            </div>
          )}

          {existingDuplicate ? (
            <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Info className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  You already have pricing for <strong>{selectedProduct?.name} – {selectedSubProduct?.name || selectedProduct?.name}</strong>. Each product can only be added once.
                </span>
              </div>
              <Button asChild size="sm" variant="outline" className="rounded-full border-rose-300 text-rose-700 hover:bg-rose-100 font-bold text-xs">
                <Link href={`/printer/price-list/new?edit=${existingDuplicate.id}`}>
                  Edit Existing Entry
                </Link>
              </Button>
            </div>
          ) : selectedProduct && (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-2.5 text-xs text-slate-700 flex items-center gap-2">
              <Info className="h-4 w-4 text-rose-500 shrink-0" />
              <span>
                You are {editingItem ? 'editing' : 'adding'} price for:{' '}
                <strong>
                  {selectedProduct.name} – {selectedSubProduct?.name || 'Standard'}
                </strong>
                . Product configuration (sizes, paper, options, etc.) is managed by Admin and loaded automatically.
              </span>
            </div>
          )}
        </div>

        {catalogProducts.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Package className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-800">No catalog products available yet</p>
          </div>
        ) : (
          <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT PANEL: Product Preview & Auto-Loaded Details */}
            <div className="lg:col-span-3 space-y-4 lg:sticky lg:top-6 self-start">
              <div className="rounded-3xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3">
                <span className="text-xs font-extrabold text-slate-800 block">
                  Product Preview
                </span>
                <div className="aspect-[4/3] rounded-2xl bg-white border border-slate-200/80 overflow-hidden flex items-center justify-center">
                  {previewImages[activePreviewIdx] ? (
                    <img
                      src={resolveImagePath(previewImages[activePreviewIdx])}
                      alt={selectedSubProduct?.name || selectedProduct?.name || 'Product'}
                      className="w-full h-full object-contain p-2"
                    />
                  ) : (
                    <Package className="w-10 h-10 text-slate-300" />
                  )}
                </div>

                {previewImages.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {previewImages.map((img, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setActivePreviewIdx(i)}
                        className={cn(
                          'w-14 h-11 rounded-xl border overflow-hidden shrink-0 bg-white',
                          activePreviewIdx === i
                            ? 'border-indigo-600 ring-2 ring-indigo-600/20'
                            : 'border-slate-200'
                        )}
                      >
                        <img
                          src={resolveImagePath(img)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <h2 className="text-base font-black text-slate-900">
                    {selectedProduct?.name}
                  </h2>
                  <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                    {selectedProduct?.category || 'PRINTING PRODUCT'}
                  </span>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-200/80 bg-white p-4 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-800 border-b border-slate-100 pb-2">
                  Product Details (Auto Loaded)
                </h3>
                <dl className="divide-y divide-slate-100 text-[11px]">
                  <div className="flex items-baseline justify-between gap-2 py-1.5">
                    <dt className="text-slate-500 shrink-0">Category</dt>
                    <dd className="font-bold text-slate-800 text-right truncate">
                      {selectedProduct?.collection?.name || selectedProduct?.category || 'Printing Products'}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 py-1.5">
                    <dt className="text-slate-500 shrink-0">Sub-Category</dt>
                    <dd className="font-bold text-slate-800 text-right truncate">
                      {selectedProduct?.name}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 py-1.5">
                    <dt className="text-slate-500 shrink-0">Sub-Product</dt>
                    <dd className="font-bold text-slate-800 text-right truncate">
                      {selectedSubProduct?.name || 'Standard'}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 py-1.5">
                    <dt className="text-slate-500 shrink-0">Pages / Sides</dt>
                    <dd className="font-bold text-slate-800 text-right tabular-nums">
                      {Number(selectedSubProduct?.maxPages || 1) === 1
                        ? 'Single Side (1P)'
                        : Number(selectedSubProduct?.maxPages || 1) === 2
                        ? 'Front & Back (2P)'
                        : `${selectedSubProduct?.maxPages} Pages`}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 py-1.5">
                    <dt className="text-slate-500 shrink-0">Sizes Available</dt>
                    <dd className="font-bold text-slate-800 text-right tabular-nums">{sizeMatrices.length}</dd>
                  </div>
                  {productVariables.slice(0, 5).map((v) => (
                    <div key={v.key} className="flex items-baseline justify-between gap-2 py-1.5">
                      <dt className="text-slate-500 truncate">{v.group}</dt>
                      <dd className="font-bold text-slate-800 text-right truncate">{v.summary}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* RIGHT PANEL: Selectors, Variables & Multi-Size Matrix */}
            <div className="lg:col-span-9 space-y-5">
              {/* Steps 1, 2, 3 */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/80 p-4 rounded-3xl border border-slate-200/80">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-slate-700">
                    1. Select Catalog Product <span className="text-rose-500">*</span>
                  </Label>
                  <Select
                    value={selectedProductId}
                    onValueChange={handleProductChange}
                    disabled={Boolean(editingItem)}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-white text-xs font-semibold">
                      <SelectValue placeholder="Choose product" />
                    </SelectTrigger>
                    <SelectContent>
                      {catalogProducts.map((prod) => (
                        <SelectItem key={prod.id} value={String(prod.id)}>
                          {prod.collection?.name ? `${prod.collection.name} | ` : ''}
                          {prod.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-slate-700">
                    2. Select Sub-Product <span className="text-rose-500">*</span>
                  </Label>
                  <Select
                    value={selectedSubProductId}
                    onValueChange={handleSubProductChange}
                    disabled={Boolean(editingItem) || availableSubProducts.length === 0}
                  >
                    <SelectTrigger className="h-10 rounded-xl bg-white text-xs font-semibold">
                      <SelectValue placeholder="Choose sub-product" />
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

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-slate-700">
                    3. Product Dimensions (Sizes) <span className="text-rose-500">*</span>
                  </Label>
                  <Select value={focusedSizeId} onValueChange={handleDimensionDropdownChange}>
                    <SelectTrigger className="h-10 rounded-xl bg-white text-xs font-semibold">
                      <SelectValue placeholder="Select size" />
                    </SelectTrigger>
                    <SelectContent>
                      {sizeMatrices.map((m) => (
                        <SelectItem key={m.sizeId} value={m.sizeId}>
                          {m.sizeLabel}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Step 4: Auto-Loaded Product Variables */}
              <div className="space-y-2">
                <Label className="text-xs font-extrabold text-slate-800">
                  4. Product Variables (Auto Loaded from Admin)
                </Label>
                <div className="flex flex-wrap gap-2">
                  {productVariables.map((v) => (
                    <div
                      key={v.key}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-xs"
                    >
                      <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <div>
                        <span className="font-bold text-slate-800 block leading-tight">
                          {v.group}
                        </span>
                        <span className="text-[10px] text-slate-500">{v.summary}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Multi-Size Matrix Accordions */}
              <div className="space-y-4">
                {sizeMatrices.map((matrix) => {
                  const isOpen = Boolean(expandedSizeIds[matrix.sizeId]);
                  return (
                    <div
                      key={matrix.sizeId}
                      className={cn(
                        'rounded-3xl border overflow-hidden transition-all',
                        isOpen
                          ? 'border-indigo-300 shadow-md shadow-indigo-950/5'
                          : 'border-slate-200 bg-slate-50/40'
                      )}
                    >
                      {/* Accordion Header */}
                      <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-50/80 via-white to-slate-50 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSizeIds((p) => ({
                                ...p,
                                [matrix.sizeId]: !p[matrix.sizeId],
                              }))
                            }
                            className="inline-flex items-center gap-2 text-sm font-black text-[#091642]"
                          >
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-indigo-600" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-slate-500" />
                            )}
                            Size : {matrix.sizeLabel}
                          </button>
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                            Active
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {sizeMatrices.length > 1 && isOpen && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => copyMatrixToOtherSizes(matrix.sizeId)}
                              className="h-8 rounded-full text-[11px] font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                            >
                              <Copy className="w-3.5 h-3.5 mr-1" /> Copy Price to Other Sizes
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setExpandedSizeIds((p) => ({
                                ...p,
                                [matrix.sizeId]: !p[matrix.sizeId],
                              }))
                            }
                            className="h-8 rounded-full text-[11px] font-bold"
                          >
                            {isOpen ? 'Collapse' : 'Fill Price Matrix'}
                          </Button>
                        </div>
                      </div>

                      {/* Matrix Table */}
                      {isOpen && (
                        <div className="p-4 space-y-3 bg-white">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500 font-medium">
                              Enter per-card / per-unit rates (incl. GST) across each quantity column.
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => addQuantityColumn(matrix.sizeId)}
                              className="h-7 rounded-full text-[11px] font-bold"
                            >
                              <Plus className="w-3 h-3 mr-1" /> Add Qty Column
                            </Button>
                          </div>

                          <div className="overflow-x-auto rounded-2xl border border-slate-200">
                            <table className="w-full text-xs border-collapse">
                              <thead>
                                <tr className="bg-[#091642] text-white">
                                  <th className="text-left p-3 w-[240px] min-w-[240px] sticky left-0 bg-[#091642] z-10 font-bold shadow-[4px_0_12px_-6px_rgba(0,0,0,0.35)]">
                                    Price / Option Details
                                  </th>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <th key={tIdx} className="p-2 min-w-[92px] text-center">
                                      <div className="flex items-center justify-center gap-1">
                                        <Input
                                          type="number"
                                          min={1}
                                          value={tier.quantity}
                                          onChange={(e) =>
                                            updateCell(
                                              matrix.sizeId,
                                              tIdx,
                                              'quantity',
                                              e.target.value
                                            )
                                          }
                                          className="h-7 w-16 text-center bg-white/10 border-white/25 text-white font-bold text-xs rounded-lg"
                                        />
                                        {matrix.quantityTiers.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              removeQuantityColumn(matrix.sizeId, tIdx)
                                            }
                                            className="text-white/60 hover:text-rose-300"
                                            title="Remove column"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </th>
                                  ))}
                                </tr>
                              </thead>

                              <tbody className="divide-y divide-slate-100">
                                {/* 1st Page / Front Side */}
                                <tr>
                                  <td className="p-2.5 font-bold text-slate-800 bg-slate-50 sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    1st Page / Front Side (Incl. GST)
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td key={tIdx} className="p-1.5">
                                      <Input
                                        inputMode="decimal"
                                        value={tier.singleSidePrice}
                                        onChange={(e) =>
                                          updateCell(
                                            matrix.sizeId,
                                            tIdx,
                                            'singleSidePrice',
                                            e.target.value
                                          )
                                        }
                                        placeholder="0.00"
                                        className="h-8 text-center text-xs rounded-lg tabular-nums"
                                      />
                                    </td>
                                  ))}
                                </tr>

                                {/* Backside / Per Extra Page */}
                                <tr>
                                  <td className="p-2.5 font-bold text-slate-800 bg-slate-50 sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    <div>
                                      <span>Backside / Per Extra Page (Incl. GST)</span>
                                      {Number(selectedSubProduct?.maxPages || 1) > 2 && (
                                        <span className="block text-[9px] font-medium text-indigo-600">
                                          Per-page rate for extra pages (or fill Page 3–{selectedSubProduct?.maxPages} below)
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td key={tIdx} className="p-1.5">
                                      <Input
                                        inputMode="decimal"
                                        value={tier.doubleSidePrice}
                                        onChange={(e) =>
                                          updateCell(
                                            matrix.sizeId,
                                            tIdx,
                                            'doubleSidePrice',
                                            e.target.value
                                          )
                                        }
                                        placeholder="0.00"
                                        className="h-8 text-center text-xs rounded-lg tabular-nums"
                                      />
                                    </td>
                                  ))}
                                </tr>

                                {/* Auto-loaded Add-on / Variable Rows */}
                                {productVariables.map((v) => (
                                  <tr key={v.key}>
                                    <td className="p-2.5 font-semibold text-slate-700 bg-slate-50 sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                      <div className="flex items-center justify-between gap-1.5">
                                        <span className="truncate">{v.label}</span>
                                        <button
                                          type="button"
                                          onClick={() => applyFirstColumnAddonToRow(matrix.sizeId, v.key)}
                                          className="text-[10px] font-bold text-indigo-600 hover:underline shrink-0"
                                          title="Copy 1st column value to all quantities"
                                        >
                                          Fill →
                                        </button>
                                      </div>
                                    </td>
                                    {matrix.quantityTiers.map((tier, tIdx) => (
                                      <td key={tIdx} className="p-1.5">
                                        <Input
                                          inputMode="decimal"
                                          value={tier.addonPrices?.[v.key] || ''}
                                          onChange={(e) =>
                                            updateAddonCell(
                                              matrix.sizeId,
                                              tIdx,
                                              v.key,
                                              e.target.value
                                            )
                                          }
                                          placeholder="0.00"
                                          className="h-8 text-center text-xs rounded-lg tabular-nums"
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))}

                                {/* Brand Packaging Cost */}
                                <tr>
                                  <td className="p-2.5 font-bold text-slate-800 bg-slate-50 sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span>AmazoPrint Brand Packaging Cost (₹)</span>
                                      <button
                                        type="button"
                                        onClick={() => applyFirstColumnToRow(matrix.sizeId, 'packagingCost')}
                                        className="text-[10px] font-bold text-indigo-600 hover:underline shrink-0"
                                      >
                                        Fill →
                                      </button>
                                    </div>
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td key={tIdx} className="p-1.5">
                                      <Input
                                        inputMode="decimal"
                                        value={tier.packagingCost}
                                        onChange={(e) =>
                                          updateCell(
                                            matrix.sizeId,
                                            tIdx,
                                            'packagingCost',
                                            e.target.value
                                          )
                                        }
                                        placeholder="0.00"
                                        className="h-8 text-center text-xs rounded-lg tabular-nums"
                                      />
                                    </td>
                                  ))}
                                </tr>

                                {/* Production Working Days */}
                                <tr className="bg-amber-50/60">
                                  <td className="p-2.5 font-bold text-amber-950 bg-amber-50 sticky left-0 z-10 border-r border-amber-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span>Production Working Days</span>
                                      <button
                                        type="button"
                                        onClick={() => applyFirstColumnToRow(matrix.sizeId, 'workingDays')}
                                        className="text-[10px] font-bold text-amber-800 hover:underline shrink-0"
                                      >
                                        Fill →
                                      </button>
                                    </div>
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td key={tIdx} className="p-1.5">
                                      <Input
                                        inputMode="numeric"
                                        value={tier.workingDays}
                                        onChange={(e) =>
                                          updateCell(
                                            matrix.sizeId,
                                            tIdx,
                                            'workingDays',
                                            e.target.value
                                          )
                                        }
                                        placeholder="2"
                                        className="h-8 text-center text-xs rounded-lg bg-white tabular-nums"
                                      />
                                    </td>
                                  ))}
                                </tr>

                                {/* HSN / SAC Code */}
                                <tr>
                                  <td className="p-2.5 font-bold text-slate-700 bg-slate-50 sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span>HSN / SAC Code</span>
                                      <button
                                        type="button"
                                        onClick={() => applyFirstColumnToRow(matrix.sizeId, 'hsnCode')}
                                        className="text-[10px] font-bold text-indigo-600 hover:underline shrink-0"
                                      >
                                        Fill →
                                      </button>
                                    </div>
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td key={tIdx} className="p-1.5">
                                      <Input
                                        value={tier.hsnCode}
                                        onChange={(e) =>
                                          updateCell(
                                            matrix.sizeId,
                                            tIdx,
                                            'hsnCode',
                                            e.target.value
                                          )
                                        }
                                        placeholder="4911"
                                        className="h-8 text-center text-xs rounded-lg tabular-nums"
                                      />
                                    </td>
                                  ))}
                                </tr>

                                {/* GST Percentage */}
                                <tr>
                                  <td className="p-2.5 font-bold text-slate-700 bg-slate-50 sticky left-0 z-10 border-r border-slate-100 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    <div className="flex items-center justify-between gap-1.5">
                                      <span>GST Percentage (%)</span>
                                      <button
                                        type="button"
                                        onClick={() => applyFirstColumnToRow(matrix.sizeId, 'gstPercentage')}
                                        className="text-[10px] font-bold text-indigo-600 hover:underline shrink-0"
                                      >
                                        Fill →
                                      </button>
                                    </div>
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td key={tIdx} className="p-1.5">
                                      <select
                                        value={tier.gstPercentage || '18%'}
                                        onChange={(e) =>
                                          updateCell(
                                            matrix.sizeId,
                                            tIdx,
                                            'gstPercentage',
                                            e.target.value
                                          )
                                        }
                                        className="h-8 w-full rounded-lg border border-slate-200 bg-white text-center text-xs font-semibold px-1"
                                      >
                                        {['0%', '5%', '12%', '18%', '28%'].map((g) => (
                                          <option key={g} value={g}>
                                            {g}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  ))}
                                </tr>

                                {/* Final Total Cost (Auto-Calculated) */}
                                <tr className="bg-emerald-50">
                                  <td className="p-2.5 font-black text-emerald-900 bg-emerald-100/80 sticky left-0 z-10 border-r border-emerald-200 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.08)]">
                                    <span className="inline-flex items-center gap-1.5">
                                      <Calculator className="w-3.5 h-3.5 text-emerald-700" />
                                      Final Total Cost (₹)
                                    </span>
                                  </td>
                                  {matrix.quantityTiers.map((tier, tIdx) => (
                                    <td
                                      key={tIdx}
                                      className="p-2.5 text-center font-black text-emerald-800 text-xs tabular-nums"
                                    >
                                      ₹{calcColumnTotal(tier, Number(selectedSubProduct?.maxPages || 1)).toFixed(2)}
                                    </td>
                                  ))}
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Shipping, Image & Remarks */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/70 p-4 rounded-3xl border border-slate-200/80">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Truck className="h-4 w-4 text-purple-600" />
                    Shipping Cost (₹)
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={shippingCost}
                    onChange={(e) => setShippingCost(e.target.value)}
                    placeholder="0"
                    className="h-9 rounded-xl bg-white text-xs tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">
                    Sample Product Image (Optional)
                  </Label>
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="h-9 rounded-xl bg-white text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-700">
                    Additional Remarks (Optional)
                  </Label>
                  <Textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Paper stock notes, finish options..."
                    className="min-h-[38px] h-9 rounded-xl bg-white text-xs"
                  />
                </div>
              </div>

              {/* Footer Note + Save Draft & Submit */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2">
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-[11px] text-slate-600 space-y-0.5 max-w-2xl">
                  <p className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-indigo-600" /> Note:
                  </p>
                  <p>• Size (Product Dimension) can be selected from the drop-down. Add price for each size separately.</p>
                  <p>• Product variables (paper, finish, die-cut, add-ons) are auto-loaded from Admin.</p>
                  <p>• HSN / SAC Code and GST are mandatory for all price entries.</p>
                  <p>• Final Total Cost is auto-calculated (Base Price + Add-ons + Packaging Cost).</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending || uploading || Boolean(existingDuplicate)}
                    onClick={() => submitForm('draft')}
                    className="rounded-full px-6 h-11 font-bold text-xs border-slate-300"
                  >
                    <Save className="w-4 h-4 mr-1.5" />
                    Save as Draft
                  </Button>
                  <Button
                    type="button"
                    disabled={isPending || uploading || Boolean(existingDuplicate)}
                    onClick={() => submitForm('submit')}
                    className="rounded-full px-7 h-11 bg-gradient-to-r from-[#1d4ed8] to-[#4c1d95] hover:opacity-95 text-white font-bold text-xs shadow-lg shadow-indigo-900/20"
                  >
                    {isPending || uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                    ) : (
                      <Send className="w-4 h-4 mr-1.5" />
                    )}
                    {editingItem ? 'Update & Submit for Approval' : 'Submit for Approval'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
