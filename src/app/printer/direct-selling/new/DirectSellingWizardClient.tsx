'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Layers,
  Loader2,
  Package,
  Plus,
  Save,
  Send,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { savePrinterDirectSellingMatrix } from '@/app/actions/direct-selling-actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn, resolveImagePath } from '@/lib/utils';

interface VariableGroup {
  id: string;
  name: string;
  options: string[];
}

interface NormalVariable {
  id: string;
  name: string;
  options: string[];
}

interface MatrixRow {
  rowId: string;
  groupName: string;
  attributes: Record<string, string>;
  basePrice: string;
  moq: string;
  packagingCost: string;
  gstPercentage: string;
  hsnCode: string;
  dispatchDuration: string;
  finalPrice: string;
  stock: string;
  isActive: boolean;
}

function toNum(v?: string | number | null): number {
  const n = Number.parseFloat(String(v ?? '').trim());
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function calcFinal(basePrice: string, packagingCost: string): string {
  const total = toNum(basePrice) + toNum(packagingCost);
  return (Math.round((total + Number.EPSILON) * 100) / 100).toFixed(2);
}

function extractNormalVars(item: any): NormalVariable[] {
  if (!Array.isArray(item?.attributes)) return [];
  return item.attributes.map((attr: any, idx: number) => ({
    id: String(attr.id || `var-${idx}`),
    name: String(attr.name || `Option ${idx + 1}`),
    options: Array.isArray(attr.options)
      ? attr.options
          .map((o: any) => (typeof o === 'string' ? o : o?.name || o?.value || ''))
          .filter(Boolean)
      : [],
  }));
}

function generateMatrixCombinations(
  groups: VariableGroup[],
  normalVars: NormalVariable[],
  existingRows: MatrixRow[] = []
): MatrixRow[] {
  const activeGroups = groups.filter((g) => g.options.length > 0);
  const groupValues =
    activeGroups.length > 0 ? activeGroups.flatMap((g) => g.options) : [''];

  const activeVars = normalVars.filter((v) => v.name.trim() && v.options.length > 0);

  let combos: Array<Record<string, string>> = [{}];
  for (const nv of activeVars) {
    const next: Array<Record<string, string>> = [];
    for (const c of combos) {
      for (const opt of nv.options) {
        next.push({ ...c, [nv.name]: opt });
      }
    }
    combos = next;
  }

  const existingBySig = new Map<string, MatrixRow>();
  for (const r of existingRows) {
    const sig = `${r.groupName}::${JSON.stringify(r.attributes || {})}`;
    existingBySig.set(sig, r);
  }

  const rows: MatrixRow[] = [];
  for (const gVal of groupValues) {
    for (const attrs of combos) {
      const sig = `${gVal}::${JSON.stringify(attrs)}`;
      const prev = existingBySig.get(sig);
      if (prev) {
        rows.push(prev);
      } else {
        rows.push({
          rowId: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          groupName: gVal,
          attributes: attrs,
          basePrice: '0',
          moq: '10',
          packagingCost: '0',
          gstPercentage: '12%',
          hsnCode: '',
          dispatchDuration: '3 Days',
          finalPrice: '0.00',
          stock: '100',
          isActive: true,
        });
      }
    }
  }
  return rows;
}

const STEPS = [
  { id: 1, title: 'Product Details', icon: Package },
  { id: 2, title: 'Variables & Options', icon: Layers },
  { id: 3, title: 'Price Matrix', icon: Table2 },
  { id: 4, title: 'Review & Send', icon: ClipboardCheck },
];

export function DirectSellingWizardClient({
  templates = [],
  editingItem = null,
  initialTemplate = null,
}: {
  templates?: any[];
  editingItem?: any | null;
  initialTemplate?: any | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const sourceItem = editingItem || initialTemplate;

  const [step, setStep] = useState(1);
  const [parentProductId, setParentProductId] = useState<number | null>(
    editingItem?.parentProductId || initialTemplate?.id || null
  );
  const isStructureLocked = Boolean(parentProductId && !editingItem?.printerId) || Boolean(initialTemplate);

  // Step 1: Product Details
  const [category, setCategory] = useState(sourceItem?.category || 'Direct Selling Products');
  const [productType, setProductType] = useState(
    sourceItem?.specifications?.productType || 'T-Shirt'
  );
  const [name, setName] = useState(sourceItem?.name || '');
  const [description, setDescription] = useState(sourceItem?.description || '');
  const [imageUrls, setImageUrls] = useState<string[]>(
    Array.isArray(sourceItem?.imageUrls) ? sourceItem.imageUrls : []
  );
  const [uploadingImage, setUploadingImage] = useState(false);

  // Printable / Photo / Text Personalization Options
  const [isPrintable, setIsPrintable] = useState<boolean>(
    Boolean(sourceItem?.specifications?.isPrintable)
  );
  const [photoAllowed, setPhotoAllowed] = useState<boolean>(
    Boolean(sourceItem?.specifications?.photoAllowed)
  );
  const [maxPhotos, setMaxPhotos] = useState<string>(
    String(sourceItem?.specifications?.maxPhotos ?? 1)
  );
  const [textAllowed, setTextAllowed] = useState<boolean>(
    Boolean(sourceItem?.textAllowed)
  );
  const [maxTextLength, setMaxTextLength] = useState<string>(
    String(sourceItem?.specifications?.maxTextLength ?? 50)
  );
  const [printType, setPrintType] = useState<string>(
    sourceItem?.specifications?.printType || ''
  );
  const [printArea, setPrintArea] = useState<string>(
    sourceItem?.specifications?.printArea || ''
  );
  const [allowedFileFormats, setAllowedFileFormats] = useState<string>(
    sourceItem?.specifications?.allowedFileFormats || 'JPG, PNG, PDF'
  );
  const [customizationNotes, setCustomizationNotes] = useState<string>(
    sourceItem?.specifications?.customizationNotes || ''
  );

  // Step 2: Groups & Normal Variables
  const [variableGroups, setVariableGroups] = useState<VariableGroup[]>(() =>
    Array.isArray(sourceItem?.variableGroups) ? sourceItem.variableGroups : []
  );
  const [normalVars, setNormalVars] = useState<NormalVariable[]>(() => {
    const parsed = extractNormalVars(sourceItem);
    return parsed.length > 0
      ? parsed
      : [
          { id: 'var-colour', name: 'Colour', options: ['White', 'Black'] },
          { id: 'var-size', name: 'Size', options: ['S - XL'] },
        ];
  });
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupOpt, setNewGroupOpt] = useState<Record<string, string>>({});
  const [newVarName, setNewVarName] = useState('');
  const [newVarOpt, setNewVarOpt] = useState<Record<string, string>>({});

  // Step 3: Price Matrix
  const [priceMatrix, setPriceMatrix] = useState<MatrixRow[]>(() => {
    if (editingItem && Array.isArray(editingItem.priceMatrix) && editingItem.priceMatrix.length > 0) {
      return editingItem.priceMatrix;
    }
    if (initialTemplate && Array.isArray(initialTemplate.priceMatrix) && initialTemplate.priceMatrix.length > 0) {
      return initialTemplate.priceMatrix.map((r: MatrixRow) => ({
        ...r,
        basePrice: '',
        stock: '0',
        finalPrice: calcFinal('', r.packagingCost),
      }));
    }
    return generateMatrixCombinations(variableGroups, normalVars);
  });

  // Bulk Update
  const [bulkBase, setBulkBase] = useState('');
  const [bulkMoq, setBulkMoq] = useState('');
  const [bulkPkg, setBulkPkg] = useState('');
  const [bulkGst, setBulkGst] = useState('');
  const [bulkHsn, setBulkHsn] = useState('');
  const [bulkDispatch, setBulkDispatch] = useState('');
  const [bulkStock, setBulkStock] = useState('');

  // Step 4: Confirmations
  const [confirmCorrect, setConfirmCorrect] = useState(false);
  const [confirmPolicy, setConfirmPolicy] = useState(false);

  const normalVarNames = useMemo(
    () => normalVars.filter((v) => v.name.trim()).map((v) => v.name.trim()),
    [normalVars]
  );

  const handleAutoLoadTemplate = (templateIdStr: string) => {
    if (templateIdStr === 'none') {
      setParentProductId(null);
      return;
    }
    const tpl = templates.find((t) => String(t.id) === templateIdStr);
    if (!tpl) return;
    setParentProductId(tpl.id);
    setCategory(tpl.category || 'Direct Selling Products');
    setProductType(tpl.specifications?.productType || '');
    setName(tpl.name || '');
    setDescription(tpl.description || '');
    setImageUrls(Array.isArray(tpl.imageUrls) ? tpl.imageUrls : []);
    const tplGroups = Array.isArray(tpl.variableGroups) ? tpl.variableGroups : [];
    const tplVars = extractNormalVars(tpl);
    setVariableGroups(tplGroups);
    setNormalVars(tplVars);
    if (Array.isArray(tpl.priceMatrix) && tpl.priceMatrix.length > 0) {
      setPriceMatrix(
        tpl.priceMatrix.map((r: MatrixRow, idx: number) => ({
          ...r,
          rowId: `tpl_${tpl.id}_${idx}`,
          basePrice: '',
          stock: '0',
          finalPrice: calcFinal('', r.packagingCost),
        }))
      );
    } else {
      setPriceMatrix(generateMatrixCombinations(tplGroups, tplVars));
    }
    toast({
      title: 'Live Product Auto-Loaded',
      description: `Loaded "${tpl.name}". Enter your price, packaging, MOQ, dispatch & stock.`,
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'direct-selling');
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok || !data?.url) throw new Error(data?.error || 'Upload failed');
      setImageUrls((prev) => [...prev, data.url]);
      toast({ title: 'Image Uploaded' });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: err?.message || 'Could not upload image.',
      });
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const addGroup = () => {
    const g = newGroupName.trim();
    if (!g) return;
    setVariableGroups((prev) => [
      ...prev,
      { id: `grp_${Date.now()}`, name: g, options: [] },
    ]);
    setNewGroupName('');
  };

  const addGroupOption = (groupId: string) => {
    const opt = (newGroupOpt[groupId] || '').trim();
    if (!opt) return;
    setVariableGroups((prev) =>
      prev.map((g) =>
        g.id === groupId && !g.options.includes(opt)
          ? { ...g, options: [...g.options, opt] }
          : g
      )
    );
    setNewGroupOpt((p) => ({ ...p, [groupId]: '' }));
  };

  const removeGroupOption = (groupId: string, opt: string) => {
    setVariableGroups((prev) =>
      prev.map((g) =>
        g.id === groupId ? { ...g, options: g.options.filter((o) => o !== opt) } : g
      )
    );
  };

  const addNormalVar = () => {
    const n = newVarName.trim();
    if (!n) return;
    setNormalVars((prev) => [
      ...prev,
      { id: `var_${Date.now()}`, name: n, options: [] },
    ]);
    setNewVarName('');
  };

  const addNormalVarOption = (varId: string) => {
    const opt = (newVarOpt[varId] || '').trim();
    if (!opt) return;
    setNormalVars((prev) =>
      prev.map((v) =>
        v.id === varId && !v.options.includes(opt)
          ? { ...v, options: [...v.options, opt] }
          : v
      )
    );
    setNewVarOpt((p) => ({ ...p, [varId]: '' }));
  };

  const removeNormalVarOption = (varId: string, opt: string) => {
    setNormalVars((prev) =>
      prev.map((v) =>
        v.id === varId ? { ...v, options: v.options.filter((o) => o !== opt) } : v
      )
    );
  };

  const handleGenerateMatrix = () => {
    const rows = generateMatrixCombinations(variableGroups, normalVars, priceMatrix);
    setPriceMatrix(rows);
    toast({
      title: 'Price Matrix Updated',
      description: `Generated ${rows.length} row(s) from your groups & variables.`,
    });
  };

  const updateRow = (rowId: string, field: keyof MatrixRow, value: string) => {
    const decFields: Array<keyof MatrixRow> = ['basePrice', 'packagingCost'];
    const val = decFields.includes(field) ? sanitizeDecimal(value) : value;
    setPriceMatrix((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r;
        const updated = { ...r, [field]: val };
        if (field === 'basePrice' || field === 'packagingCost') {
          updated.finalPrice = calcFinal(updated.basePrice, updated.packagingCost);
        }
        return updated;
      })
    );
  };

  const handleBulkUpdate = () => {
    setPriceMatrix((prev) =>
      prev.map((r) => {
        const nextBase = bulkBase !== '' ? sanitizeDecimal(bulkBase) : r.basePrice;
        const nextPkg = bulkPkg !== '' ? sanitizeDecimal(bulkPkg) : r.packagingCost;
        return {
          ...r,
          basePrice: nextBase,
          moq: bulkMoq !== '' ? bulkMoq : r.moq,
          packagingCost: nextPkg,
          gstPercentage: bulkGst !== '' ? bulkGst : r.gstPercentage,
          hsnCode: bulkHsn !== '' ? bulkHsn : r.hsnCode,
          dispatchDuration: bulkDispatch !== '' ? bulkDispatch : r.dispatchDuration,
          stock: bulkStock !== '' ? bulkStock : r.stock,
          finalPrice: calcFinal(nextBase, nextPkg),
        };
      })
    );
    toast({ title: 'Bulk Update Applied to All Rows' });
  };

  const handleAddManualRow = () => {
    const attrs: Record<string, string> = {};
    normalVarNames.forEach((n) => (attrs[n] = ''));
    setPriceMatrix((prev) => [
      ...prev,
      {
        rowId: `manual_${Date.now()}`,
        groupName: variableGroups[0]?.options?.[0] || '',
        attributes: attrs,
        basePrice: '0',
        moq: '10',
        packagingCost: '0',
        gstPercentage: '12%',
        hsnCode: '',
        dispatchDuration: '3 Days',
        finalPrice: '0.00',
        stock: '100',
        isActive: true,
      },
    ]);
  };

  const handleSubmit = (statusMode: 'draft' | 'submit') => {
    if (!name.trim()) {
      toast({ variant: 'destructive', title: 'Product Title Required' });
      setStep(1);
      return;
    }
    if (priceMatrix.length === 0) {
      toast({ variant: 'destructive', title: 'Generate at least one matrix row' });
      setStep(3);
      return;
    }
    if (statusMode === 'submit' && (!confirmCorrect || !confirmPolicy)) {
      toast({
        variant: 'destructive',
        title: 'Please confirm both checkboxes before submitting.',
      });
      return;
    }

    const attributesPayload = normalVars
      .filter((v) => v.name.trim())
      .map((v) => ({
        id: v.id,
        name: v.name.trim(),
        type: v.name.toLowerCase().includes('col') ? 'color' : 'button',
        options: v.options.map((opt, idx) => ({
          id: `${v.id}-opt-${idx}`,
          name: opt,
          value: opt,
          isActive: true,
        })),
      }));

    startTransition(async () => {
      try {
        const res = await savePrinterDirectSellingMatrix({
          id: editingItem?.id,
          parentProductId,
          category,
          productType,
          name: name.trim(),
          description: description.trim(),
          imageUrls,
          isPrintable,
          photoAllowed,
          maxPhotos: Number(maxPhotos) || 1,
          textAllowed,
          maxTextLength: Number(maxTextLength) || 50,
          printType: printType.trim(),
          printArea: printArea.trim(),
          allowedFileFormats: allowedFileFormats.trim(),
          customizationNotes: customizationNotes.trim(),
          variableGroups,
          attributes: attributesPayload,
          priceMatrix,
          statusMode,
        });
        if (res.success) {
          toast({
            title:
              statusMode === 'draft'
                ? 'Saved as Draft'
                : 'Sent to Admin for Approval',
            description:
              statusMode === 'draft'
                ? 'You can continue editing anytime.'
                : 'Once approved by Admin, your product will go Live.',
          });
          router.push('/printer/direct-selling');
          router.refresh();
        }
      } catch (err: any) {
        toast({
          variant: 'destructive',
          title: 'Failed to Save',
          description: err?.message || 'Unexpected error.',
        });
      }
    });
  };

  return (
    <div className="max-w-[1550px] mx-auto p-4 md:p-6 pb-20 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline" className="rounded-full font-bold text-xs">
          <Link href="/printer/direct-selling">
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Direct Products
          </Link>
        </Button>
        {editingItem && (
          <Badge className="rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1 text-xs font-bold">
            Editing v{editingItem.version || 1} · Will resubmit for approval
          </Badge>
        )}
      </div>

      <div className="bg-white rounded-[2.25rem] border border-slate-200/80 shadow-xl shadow-indigo-950/5 overflow-hidden">
        {/* Banner */}
        <div className="bg-gradient-to-r from-[#091642] via-[#1e1b4b] to-[#5b21b6] px-6 sm:px-8 py-5 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-300" />
              Create Product – Direct Selling Product
            </h1>
            <p className="text-xs text-indigo-100 mt-1">
              {isStructureLocked
                ? 'Auto-loaded from an approved Live product. Enter your price, MOQ, packaging, dispatch & stock.'
                : 'Configure variables, groups, and auto-generated price matrix, then send for Admin approval.'}
            </p>
          </div>
          <Badge className="rounded-full bg-white/15 text-white border border-white/20 text-[11px]">
            Draft → Pending → Live
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
          {/* Left 4-Step Stepper */}
          <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-100 bg-slate-50/60 p-5 space-y-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 px-2 pb-1">
              Create Product Steps
            </p>
            {STEPS.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id === 3 && priceMatrix.length === 0) {
                      setPriceMatrix(generateMatrixCombinations(variableGroups, normalVars));
                    }
                    setStep(s.id);
                  }}
                  className={cn(
                    'w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-left transition-all text-xs font-bold',
                    active
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                      : done
                      ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      : 'text-slate-600 hover:bg-slate-100'
                  )}
                >
                  <span
                    className={cn(
                      'w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0',
                      active
                        ? 'bg-white/20 text-white'
                        : done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    )}
                  >
                    {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.id}
                  </span>
                  {s.title}
                </button>
              );
            })}
          </aside>

          {/* Main Step Body */}
          <div className="lg:col-span-9 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              {/* STEP 1: PRODUCT DETAILS */}
              {step === 1 && (
                <div className="space-y-5">
                  <h2 className="text-base font-black text-slate-900">1. Product Details</h2>

                  {!editingItem && templates.length > 0 && (
                    <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/70 space-y-2">
                      <Label className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                        <Copy className="w-3.5 h-3.5 text-indigo-600" />
                        Auto-Load from Approved Live Product (Optional — For Next Vendors)
                      </Label>
                      <Select
                        value={parentProductId ? String(parentProductId) : 'none'}
                        onValueChange={handleAutoLoadTemplate}
                      >
                        <SelectTrigger className="rounded-xl bg-white text-xs font-semibold h-10">
                          <SelectValue placeholder="Start fresh or pick a Live product..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Create New Product (First Time Setup)</SelectItem>
                          {templates.map((tpl) => (
                            <SelectItem key={tpl.id} value={String(tpl.id)}>
                              {tpl.name} ({tpl.category || 'Direct Selling'})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700">Category *</Label>
                      <Input
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        disabled={isStructureLocked}
                        className="rounded-xl h-10"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700">Product Type *</Label>
                      <Input
                        value={productType}
                        onChange={(e) => setProductType(e.target.value)}
                        disabled={isStructureLocked}
                        placeholder="e.g., T-Shirt, Mug, Hoodie"
                        className="rounded-xl h-10"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-bold text-slate-700">Product Title *</Label>
                      <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={isStructureLocked}
                        placeholder="e.g., Cotton T-Shirt (Round / Collar)"
                        className="rounded-xl h-10"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-700">Description</Label>
                    <Textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Fabric quality, printing details, care instructions..."
                      className="rounded-xl min-h-[90px]"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-bold text-slate-700">Product Images</Label>
                    <div className="flex flex-wrap gap-3 items-center">
                      {imageUrls.map((url, i) => (
                        <div key={i} className="relative w-20 h-20 rounded-2xl border overflow-hidden bg-slate-50">
                          <img src={resolveImagePath(url)} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setImageUrls((p) => p.filter((_, idx) => idx !== i))}
                            className="absolute top-1 right-1 bg-rose-500 text-white rounded-full p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      <label className="w-20 h-20 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-400 flex flex-col items-center justify-center cursor-pointer text-slate-500 text-[10px] font-bold">
                        {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4 mb-1" />}
                        Upload
                        <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                      </label>
                    </div>
                  </div>

                  {/* Personalization / Printable / Photo / Text Options */}
                  <div className="rounded-3xl border border-indigo-100 bg-indigo-50/40 p-5 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-indigo-950">
                        Printable &amp; Personalization Options
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Configure whether customers can print custom photos, text/names, and print specifications.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="flex items-center gap-2.5 bg-white p-3 rounded-2xl border border-slate-200 cursor-pointer text-xs font-bold text-slate-800">
                        <Checkbox checked={isPrintable} onCheckedChange={(v) => setIsPrintable(Boolean(v))} />
                        Printable Product
                      </label>
                      <label className="flex items-center gap-2.5 bg-white p-3 rounded-2xl border border-slate-200 cursor-pointer text-xs font-bold text-slate-800">
                        <Checkbox checked={photoAllowed} onCheckedChange={(v) => setPhotoAllowed(Boolean(v))} />
                        Allow Custom Photo
                      </label>
                      <label className="flex items-center gap-2.5 bg-white p-3 rounded-2xl border border-slate-200 cursor-pointer text-xs font-bold text-slate-800">
                        <Checkbox checked={textAllowed} onCheckedChange={(v) => setTextAllowed(Boolean(v))} />
                        Allow Custom Text / Name
                      </label>
                    </div>

                    {(isPrintable || photoAllowed || textAllowed) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                        <div className="space-y-1">
                          <Label className="text-[11px] font-bold text-slate-600">Print Type</Label>
                          <select
                            value={printType}
                            onChange={(e) => setPrintType(e.target.value)}
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                          >
                            <option value="">Select print type</option>
                            <option value="Sublimation">Sublimation</option>
                            <option value="DTF">DTF Print</option>
                            <option value="UV Print">UV Print</option>
                            <option value="Screen Print">Screen Print</option>
                            <option value="Embroidery">Embroidery</option>
                            <option value="Laser Engraving">Laser Engraving</option>
                            <option value="Digital Print">Digital Print</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-[11px] font-bold text-slate-600">Print Area / Size</Label>
                          <Input
                            value={printArea}
                            onChange={(e) => setPrintArea(e.target.value)}
                            placeholder="e.g., 8 × 10 inch / Front"
                            className="h-9 rounded-xl bg-white text-xs"
                          />
                        </div>

                        {photoAllowed && (
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold text-slate-600">Max Photos Allowed</Label>
                            <Input
                              type="number"
                              min={1}
                              max={20}
                              value={maxPhotos}
                              onChange={(e) => setMaxPhotos(e.target.value)}
                              className="h-9 rounded-xl bg-white text-xs"
                            />
                          </div>
                        )}

                        {textAllowed && (
                          <div className="space-y-1">
                            <Label className="text-[11px] font-bold text-slate-600">Max Text Characters</Label>
                            <Input
                              type="number"
                              min={1}
                              max={500}
                              value={maxTextLength}
                              onChange={(e) => setMaxTextLength(e.target.value)}
                              className="h-9 rounded-xl bg-white text-xs"
                            />
                          </div>
                        )}

                        <div className="space-y-1">
                          <Label className="text-[11px] font-bold text-slate-600">Allowed File Formats</Label>
                          <Input
                            value={allowedFileFormats}
                            onChange={(e) => setAllowedFileFormats(e.target.value)}
                            placeholder="JPG, PNG, PDF"
                            className="h-9 rounded-xl bg-white text-xs"
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                          <Label className="text-[11px] font-bold text-slate-600">Customization Notes / Instructions</Label>
                          <Input
                            value={customizationNotes}
                            onChange={(e) => setCustomizationNotes(e.target.value)}
                            placeholder="e.g., Upload clear 300 DPI image. Name will be printed in uppercase."
                            className="h-9 rounded-xl bg-white text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* STEP 2: VARIABLES & GROUPS */}
              {step === 2 && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h2 className="text-base font-black text-slate-900">
                      2. Configure Variables &amp; Groups
                    </h2>
                    {isStructureLocked && (
                      <Badge className="bg-amber-100 text-amber-800 border-0 text-[10px]">
                        Structure Locked from Live Template
                      </Badge>
                    )}
                  </div>

                  {/* Group Variables */}
                  <div className="rounded-3xl border border-indigo-200/80 bg-indigo-50/40 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-indigo-950">Group Variables (Optional)</h3>
                        <p className="text-[11px] text-slate-500">e.g., Neck Type (Round Neck, Collar Neck), Style, Finish</p>
                      </div>
                      {!isStructureLocked && (
                        <div className="flex gap-2">
                          <Input
                            value={newGroupName}
                            onChange={(e) => setNewGroupName(e.target.value)}
                            placeholder="Group name..."
                            className="h-9 rounded-xl bg-white w-44 text-xs"
                          />
                          <Button type="button" size="sm" onClick={addGroup} className="h-9 rounded-full bg-indigo-600 text-white text-xs">
                            <Plus className="w-3.5 h-3.5 mr-1" /> Add Group
                          </Button>
                        </div>
                      )}
                    </div>

                    {variableGroups.map((g) => (
                      <div key={g.id} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-slate-800">Group: {g.name}</span>
                          {!isStructureLocked && (
                            <button
                              type="button"
                              onClick={() => setVariableGroups((p) => p.filter((x) => x.id !== g.id))}
                              className="text-rose-500 text-xs font-bold hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {g.options.map((opt) => (
                            <span key={opt} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                              {opt}
                              {!isStructureLocked && (
                                <button type="button" onClick={() => removeGroupOption(g.id, opt)}>
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                        {!isStructureLocked && (
                          <div className="flex gap-2">
                            <Input
                              value={newGroupOpt[g.id] || ''}
                              onChange={(e) => setNewGroupOpt((p) => ({ ...p, [g.id]: e.target.value }))}
                              placeholder="Add option (e.g., Round Neck)"
                              className="h-8 rounded-xl text-xs max-w-xs"
                              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addGroupOption(g.id))}
                            />
                            <Button type="button" size="sm" variant="outline" onClick={() => addGroupOption(g.id)} className="h-8 rounded-full text-xs">
                              + Add Option
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Normal Variables */}
                  <div className="rounded-3xl border border-slate-200 bg-slate-50/60 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Normal Variables</h3>
                        <p className="text-[11px] text-slate-500">e.g., Colour, Size, Material</p>
                      </div>
                      {!isStructureLocked && (
                        <div className="flex gap-2">
                          <Input
                            value={newVarName}
                            onChange={(e) => setNewVarName(e.target.value)}
                            placeholder="Variable name..."
                            className="h-9 rounded-xl bg-white w-44 text-xs"
                          />
                          <Button type="button" size="sm" variant="outline" onClick={addNormalVar} className="h-9 rounded-full text-xs">
                            <Plus className="w-3.5 h-3.5 mr-1" /> Add Variable
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {normalVars.map((v) => (
                        <div key={v.id} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-slate-800">{v.name}</span>
                            {!isStructureLocked && (
                              <button
                                type="button"
                                onClick={() => setNormalVars((p) => p.filter((x) => x.id !== v.id))}
                                className="text-rose-500 text-xs font-bold hover:underline"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {v.options.map((opt) => (
                              <span key={opt} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold">
                                {opt}
                                {!isStructureLocked && (
                                  <button type="button" onClick={() => removeNormalVarOption(v.id, opt)}>
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                          {!isStructureLocked && (
                            <div className="flex gap-2">
                              <Input
                                value={newVarOpt[v.id] || ''}
                                onChange={(e) => setNewVarOpt((p) => ({ ...p, [v.id]: e.target.value }))}
                                placeholder={`Add ${v.name} option`}
                                className="h-8 rounded-xl text-xs"
                                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addNormalVarOption(v.id))}
                              />
                              <Button type="button" size="sm" variant="outline" onClick={() => addNormalVarOption(v.id)} className="h-8 rounded-full text-xs shrink-0">
                                + Add
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: AUTO-GENERATED PRICE MATRIX */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black text-slate-900">
                        3. Price Matrix ({priceMatrix.length} rows)
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Final Price (Incl. Packaging) = Base Price + AmazoPrint Brand Packaging Cost.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {!isStructureLocked && (
                        <Button type="button" size="sm" variant="outline" onClick={handleGenerateMatrix} className="rounded-full text-xs font-bold">
                          Regenerate Matrix
                        </Button>
                      )}
                      <Button type="button" size="sm" onClick={handleAddManualRow} className="rounded-full bg-indigo-600 text-white text-xs font-bold">
                        <Plus className="w-3.5 h-3.5 mr-1" /> Add Row
                      </Button>
                    </div>
                  </div>

                  {/* Bulk Update Toolbar */}
                  <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 items-end">
                    <Input placeholder="Base ₹" value={bulkBase} onChange={(e) => setBulkBase(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Input placeholder="MOQ" value={bulkMoq} onChange={(e) => setBulkMoq(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Input placeholder="Pkg ₹" value={bulkPkg} onChange={(e) => setBulkPkg(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Input placeholder="GST %" value={bulkGst} onChange={(e) => setBulkGst(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Input placeholder="HSN" value={bulkHsn} onChange={(e) => setBulkHsn(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Input placeholder="Dispatch" value={bulkDispatch} onChange={(e) => setBulkDispatch(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Input placeholder="Stock" value={bulkStock} onChange={(e) => setBulkStock(e.target.value)} className="h-8 rounded-lg bg-white text-xs" />
                    <Button type="button" size="sm" onClick={handleBulkUpdate} className="h-8 rounded-lg bg-slate-900 text-white text-[11px] font-bold">
                      Bulk Update
                    </Button>
                  </div>

                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#091642] text-white whitespace-nowrap">
                          <th className="p-2.5 text-left">Group</th>
                          {normalVarNames.map((n) => (
                            <th key={n} className="p-2.5 text-left">{n}</th>
                          ))}
                          <th className="p-2.5 text-center">Base Price (₹)</th>
                          <th className="p-2.5 text-center">MOQ</th>
                          <th className="p-2.5 text-center">Packaging (₹)</th>
                          <th className="p-2.5 text-center">GST %</th>
                          <th className="p-2.5 text-center">HSN/SAC</th>
                          <th className="p-2.5 text-center">Dispatch</th>
                          <th className="p-2.5 text-center bg-indigo-900">Final Price (₹)</th>
                          <th className="p-2.5 text-center">Stock</th>
                          <th className="p-2.5 text-center">Del</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {priceMatrix.map((row) => (
                          <tr key={row.rowId} className="hover:bg-slate-50/70">
                            <td className="p-1.5 min-w-[110px]">
                              <span className="font-bold text-slate-800 px-1.5">{row.groupName || '—'}</span>
                            </td>
                            {normalVarNames.map((n) => (
                              <td key={n} className="p-1.5 min-w-[90px] text-slate-700 font-semibold">
                                {row.attributes?.[n] || '—'}
                              </td>
                            ))}
                            <td className="p-1.5 min-w-[88px]">
                              <Input
                                inputMode="decimal"
                                value={row.basePrice}
                                onChange={(e) => updateRow(row.rowId, 'basePrice', e.target.value)}
                                className="h-8 text-center text-xs rounded-lg tabular-nums"
                              />
                            </td>
                            <td className="p-1.5 min-w-[70px]">
                              <Input
                                inputMode="numeric"
                                value={row.moq}
                                onChange={(e) => updateRow(row.rowId, 'moq', e.target.value)}
                                className="h-8 text-center text-xs rounded-lg tabular-nums"
                              />
                            </td>
                            <td className="p-1.5 min-w-[80px]">
                              <Input
                                inputMode="decimal"
                                value={row.packagingCost}
                                onChange={(e) => updateRow(row.rowId, 'packagingCost', e.target.value)}
                                className="h-8 text-center text-xs rounded-lg tabular-nums"
                              />
                            </td>
                            <td className="p-1.5 min-w-[72px]">
                              <select
                                value={row.gstPercentage || '12%'}
                                onChange={(e) => updateRow(row.rowId, 'gstPercentage', e.target.value)}
                                className="h-8 w-full rounded-lg border border-slate-200 bg-white text-center text-xs font-semibold"
                              >
                                {['0%', '5%', '12%', '18%', '28%'].map((g) => (
                                  <option key={g} value={g}>{g}</option>
                                ))}
                              </select>
                            </td>
                            <td className="p-1.5 min-w-[96px]">
                              <Input
                                value={row.hsnCode}
                                onChange={(e) => updateRow(row.rowId, 'hsnCode', e.target.value)}
                                placeholder="61091000"
                                className="h-8 text-center text-xs rounded-lg tabular-nums"
                              />
                            </td>
                            <td className="p-1.5 min-w-[88px]">
                              <select
                                value={row.dispatchDuration || '3 Days'}
                                onChange={(e) => updateRow(row.rowId, 'dispatchDuration', e.target.value)}
                                className="h-8 w-full rounded-lg border border-slate-200 bg-white text-center text-xs font-semibold"
                              >
                                {['1 Day', '2 Days', '3 Days', '5 Days', '7 Days'].map((d) => (
                                  <option key={d} value={d}>{d}</option>
                                ))}
                              </select>
                            </td>
                            <td className="p-1.5 text-center font-black text-indigo-800 bg-indigo-50/70 tabular-nums whitespace-nowrap">
                              ₹{row.finalPrice || calcFinal(row.basePrice, row.packagingCost)}
                            </td>
                            <td className="p-1.5 min-w-[76px]">
                              <Input
                                inputMode="numeric"
                                value={row.stock}
                                onChange={(e) => updateRow(row.rowId, 'stock', e.target.value)}
                                className="h-8 text-center text-xs rounded-lg tabular-nums"
                              />
                            </td>
                            <td className="p-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => setPriceMatrix((p) => p.filter((x) => x.rowId !== row.rowId))}
                                className="text-rose-500 hover:text-rose-700 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* STEP 4: REVIEW & SEND */}
              {step === 4 && (
                <div className="space-y-5">
                  <h2 className="text-base font-black text-slate-900">4. Review &amp; Send</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl border p-4 bg-slate-50">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Product</span>
                      <p className="text-sm font-black text-slate-900 mt-0.5">{name || 'Untitled'}</p>
                      <p className="text-xs text-slate-500">{category} · {productType}</p>
                    </div>
                    <div className="rounded-2xl border p-4 bg-slate-50">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Matrix Rows</span>
                      <p className="text-sm font-black text-slate-900 mt-0.5">{priceMatrix.length} Variant Rows</p>
                      <p className="text-xs text-slate-500">{variableGroups.length} Group(s) · {normalVars.length} Variable(s)</p>
                    </div>
                    <div className="rounded-2xl border p-4 bg-indigo-50 border-indigo-200">
                      <span className="text-[10px] font-bold uppercase text-indigo-500">Lowest Final Price</span>
                      <p className="text-sm font-black text-indigo-900 mt-0.5">
                        ₹{Math.min(...priceMatrix.map((r) => toNum(r.finalPrice || calcFinal(r.basePrice, r.packagingCost)))).toFixed(2)}
                      </p>
                      <p className="text-xs text-indigo-700">Includes Brand Packaging</p>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200 p-5 bg-white">
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <Checkbox checked={confirmCorrect} onCheckedChange={(v) => setConfirmCorrect(Boolean(v))} />
                      I confirm that the product details, price, GST, and stock are correct.
                    </label>
                    <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                      <Checkbox checked={confirmPolicy} onCheckedChange={(v) => setConfirmPolicy(Boolean(v))} />
                      I agree to the AmazoPrint vendor policy.
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="rounded-full px-5 text-xs font-bold"
              >
                <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Previous
              </Button>

              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleSubmit('draft')}
                  className="rounded-full px-5 text-xs font-bold border-slate-300"
                >
                  <Save className="w-3.5 h-3.5 mr-1.5" /> Save as Draft
                </Button>

                {step < 4 ? (
                  <Button
                    type="button"
                    onClick={() => {
                      if (step === 2) {
                        setPriceMatrix(generateMatrixCombinations(variableGroups, normalVars, priceMatrix));
                      }
                      setStep((s) => Math.min(4, s + 1));
                    }}
                    className="rounded-full px-6 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Next Step <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSubmit('submit')}
                    className="rounded-full px-6 bg-gradient-to-r from-indigo-600 to-violet-700 text-white text-xs font-bold shadow-lg shadow-indigo-200"
                  >
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                    Send to Admin for Approval
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
