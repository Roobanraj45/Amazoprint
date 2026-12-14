'use client';

import React, { useState, useCallback, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
  SidebarRail,
  useSidebar,
  Sidebar,
  SidebarContent,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import {
  Download,
  Save,
  BringToFront,
  SendToBack,
  ChevronsUp,
  ChevronsDown,
  Home,
  ZoomIn,
  ZoomOut,
  Group,
  Ungroup,
  Redo,
  Loader2,
  Layers,
  Eye,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  MoreVertical,
  SlidersHorizontal,
  Library,
  Undo,
  AlignLeft,
  Blend,
  Copy,
  Trash2,
  PlayCircle,
  LayoutDashboard,
  Lock,
} from 'lucide-react';
import { PropertiesPanel } from '@/components/design/properties-panel';
import { DesignCanvas } from '@/components/design/design-canvas';
import { TextAddPanel } from '@/components/design/panels/text-add-panel';
import { MediaPanel } from '@/components/design/panels/media-panel';
import { QrCodePanel } from '@/components/design/panels/qrcode-panel';
import { BrushToolPanel } from '@/components/design/brush-tool-panel';
import { PenToolPanel } from '@/components/design/pen-tool-panel';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { DesignElement, Product, Background, Guide, ViewState, Page, RenderData, FoilType, PathPoint } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';
import { ElementToolbar } from '@/components/design/element-toolbar';
import { LayersPanel } from '@/components/design/layers-panel';
import { EditorHeader } from '@/components/design/editor-header';
import { AdvancedColorPicker } from '@/components/design/advanced-color-picker';
import { buildBrushTip, renderBristleSegment, BristleProfile, BrushEngineTip } from '@/lib/brush-engine';
import { ImageMaskEditor } from '@/components/design/image-mask-editor';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuSeparator, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { getDesign, saveDesign, updateDesign, getMyDesigns } from '@/app/actions/design-actions';
import { submitContestEntry, linkDesignToContest } from '@/app/actions/contest-actions';
import { linkDesignToVerification } from '@/app/actions/verification-actions';
import { LoadDesignDialog } from '@/components/design/load-design-dialog';
import { toPng } from 'html-to-image';
import { useIsMobile } from '@/hooks/use-mobile';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn, measureTextDimensions, resolveImagePath } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CropDialog } from '@/components/design/crop-dialog';
import { useUndoRedo } from '@/hooks/use-undo-redo';
import { AmazoprintLogo } from '@/components/ui/logo';
import { EditorSidebarLeft } from '@/components/design/editor-sidebar-left';
import { AnimatePresence } from 'framer-motion';

const DPI = 300;
const MM_PER_INCH = 25.4;
const PX_TO_MM = MM_PER_INCH / DPI;
const MM_TO_PX = DPI / MM_PER_INCH;
const RULER_SIZE = 60;

// High-precision crosshair cursor for pen tool
const PEN_CURSOR = `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><line x1="16" y1="8" x2="16" y2="24" stroke="white" stroke-width="3" stroke-linecap="round"/><line x1="8" y1="16" x2="24" y2="16" stroke="white" stroke-width="3" stroke-linecap="round"/><line x1="16" y1="8" x2="16" y2="24" stroke="black" stroke-width="1" stroke-linecap="round"/><line x1="8" y1="16" x2="24" y2="16" stroke="black" stroke-width="1" stroke-linecap="round"/></svg>') 16 16, crosshair`;

type DesignEditorProps = {
  product: Product;
  quantity: number;
  totalPages?: number;
  initialElements?: DesignElement[] | DesignElement[][];
  initialBackground?: Background | Background[];
  initialDesignId?: number | null;
  initialDesignName?: string | null;
  isAdmin?: boolean;
  allFoils?: FoilType[];
  availableFoils?: FoilType[];
  spotUvAllowed?: boolean;
  spotUv?: boolean;
  selectedAddons?: number[];
  selectedDie?: number | null;
  selectedTexture?: number | null;
  deliveryOption?: { id: string; name: string; days: string; fee: number };
  pricingRules?: any[];
  dieCuts?: any[];
  cardTextures?: any[];
  verificationId?: string | null;
  contestId?: string | null;
  currentUserId?: string | null;
  initialDesign?: any;
  isReadonly?: boolean;
};

function DesignEditorInternal({
  product: initialProduct,
  quantity: initialQuantity,
  totalPages = 1,
  initialElements,
  initialBackground,
  initialDesignId,
  initialDesignName,
  isAdmin,
  initialDesign,
  allFoils = [],
  availableFoils = [],
  spotUvAllowed = false,
  spotUv: initialSpotUv = false,
  selectedAddons: initialSelectedAddons = [],
  selectedDie: initialSelectedDie = null,
  selectedTexture: initialSelectedTexture = null,
  deliveryOption,
  pricingRules = [],
  dieCuts = [],
  cardTextures = [],
  verificationId,
  contestId,
  currentUserId,
  isReadonly = false,
}: DesignEditorProps) {
  const router = useRouter();
  const { setLeftOpen, rightOpen, setRightOpen } = useSidebar();
  const [currentPage, setCurrentPage] = useState(0);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const { toast } = useToast();
  const [isLoadDialogOpen, setIsLoadDialogOpen] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isOrdering, setIsOrdering] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaveDialogOpen, setIsSaveDialogOpen] = useState(false);
  const [saveNameInput, setSaveNameInput] = useState('');
  const [saveActionType, setSaveActionType] = useState<'save' | 'order'>('save');

  const searchParams = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [currentDesignId, setCurrentDesignId] = useState<number | null>(initialDesignId || null);
  const [currentDesignName, setCurrentDesignName] = useState<string | null>(initialDesignName || null);
  const [croppingElementId, setCroppingElementId] = useState<string | null>(null);
  const [maskingElementId, setMaskingElementId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Canvas settings
  const [showRulers, setShowRulers] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [gridSize, setGridSize] = useState(20);
  const [showPrintGuidelines, setShowPrintGuidelines] = useState(true);
  const [bleed, setBleed] = useState(18);
  const [safetyMargin, setSafetyMargin] = useState(18);
  const [canvasUnit, setCanvasUnit] = useState<'mm' | 'inch' | 'ft'>((searchParams.get('unit') as any) || 'mm');

  const mainCanvasRef = useRef<HTMLDivElement>(null);

  const generateAndUploadThumbnail = async (): Promise<string | null> => {
    if (!mainCanvasRef.current) return null;
    try {
      const printArea = mainCanvasRef.current.querySelector('.print-area') as HTMLElement;
      if (!printArea) return null;
      
      const dataUrl = await toPng(printArea, {
        cacheBust: true,
        backgroundColor: '#ffffff',
        style: {
          transform: 'none',
          transformOrigin: 'top left',
        }
      });
      
      const response = await fetch(dataUrl);
      const blob = await response.blob();
      const formData = new FormData();
      formData.append('file', new File([blob], `design-${Date.now()}.png`, { type: 'image/png' }));
      formData.append('folder', 'designs');
      
      const uploadRes = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (uploadData.success) {
        return uploadData.url;
      }
    } catch (err) {
      console.error('Failed to generate thumbnail:', err);
    }
    return null;
  };

  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });
  const [activeSmartGuides, setActiveSmartGuides] = useState<Guide[]>([]);

  const [mousePos, setMousePos] = useState<{ x: number, y: number, screenX?: number, screenY?: number } | null>(null);

  const [activeTool, setActiveTool] = useState<'select' | 'brush' | 'pen' | 'eraser'>('select');
  const [activeLeftPanel, setActiveLeftPanel] = useState<string>('media');
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingPointsRef = useRef<[number, number][]>([]);
  const bristleTipRef = useRef<BristleProfile>([]);
  const [livePencilPath, setLivePencilPath] = useState<{
    path: [number, number][];
    strokeColor: string;
    flow: number;
    softness: number;
    brushTip: BrushEngineTip;
    bristleTipData: BristleProfile;
  } | null>(null);

  const [brushOptions, setBrushOptions] = useState<{
    brushTip: BrushEngineTip;
    size: number;
    flow: number;
    color: string;
    cmyk?: { c: number; m: number; y: number; k: number; } | null;
    softness: number;
  }>({
    brushTip: 'chisel' as BrushEngineTip,
    size: 60,
    flow: 0.25,
    color: '#222222',
    cmyk: { c: 0, m: 0, y: 0, k: 100 },
    softness: 0.8,
  });

  const [eraserOptions, setEraserOptions] = useState<{
    size: number;
    brushTip: 'soft_round' | 'hard_round' | 'square';
    opacity: number;
  }>({
    size: 40,
    brushTip: 'hard_round',
    opacity: 1,
  });
  const [liveEraserPath, setLiveEraserPath] = useState<[number, number][] | null>(null);

  // Pen Tool States
  const [livePath, setLivePath] = useState<PathPoint[] | null>(null);
  const livePathRef = useRef<PathPoint[] | null>(null); // always mirrors livePath for stale-closure-safe reads
  const [draggingPoint, setDraggingPoint] = useState<{ index: number; type: 'anchor' | 'cp1' | 'cp2' } | null>(null);
  // Tracks whether the user clicked the start point and is dragging to curve the closing segment
  const isPenClosingDragRef = useRef(false);
  // ID of an already-finalized path element currently being node-edited
  const [pathEditingElementId, setPathEditingElementId] = useState<string | null>(null);

  const isMobile = useIsMobile();
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [activeMobilePanel, setActiveMobilePanel] = useState<string | null>(null);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const clipboardRef = useRef<DesignElement[]>([]);
  const currentElementsRef = useRef<DesignElement[]>([]);
  const selectedElementIdsRef = useRef<string[]>([]);
  const currentPageRef = useRef(0);


  // Advanced Color Picker State
  const [colorPicker, setColorPicker] = useState<{
    isOpen: boolean;
    color: string;
    cmyk?: { c: number, m: number, y: number, k: number } | null;
    label: string;
    onChange: (color: string, cmyk?: { c: number, m: number, y: number, k: number } | null) => void;
  }>({
    isOpen: false,
    color: '#ffffff',
    label: 'Color inspector',
    onChange: () => {},
  });

  type DesignState = {
    pages: Page[];
    guides: Guide[];
    product: Product;
    quantity: number;
  };

  const {
    state: currentState,
    set: setState,
    undo,
    redo,
    canUndo,
    canRedo,
    reset: resetHistory,
    beginTransaction,
    endTransaction,
  } = useUndoRedo<DesignState>({
    pages: Array.from({ length: totalPages }, () => ({
      elements: [],
      background: { type: 'solid', color: '#ffffff' }
    })),
    guides: [],
    product: initialProduct,
    quantity: initialQuantity,
  });

  const { pages, guides, product, quantity } = currentState;
  const currentElements = pages[currentPage]?.elements || [];
  const currentBackground = pages[currentPage]?.background || { type: 'solid', color: '#ffffff' };

  // Pricing State
  const [calculatedPrice, setCalculatedPrice] = useState<{ 
    original: number; 
    final: number; 
    discount: number; 
    description: string | null;
    addons: { name: string; totalAmount: number }[];
  } | null>(null);

  useEffect(() => {
    if (!initialProduct || !pricingRules) return;

    const qty = quantity;
    const subProduct = initialProduct; 
    
    let basePrice = 0;
    const standardRule = pricingRules.find((r: any) => !r.isDiscount && !r.isContest && !r.isVerification && qty >= (r.minQuantity || 1) && (!r.maxQuantity || qty <= r.maxQuantity));
    if (standardRule && standardRule.unitPrice) {
        basePrice = Number(standardRule.unitPrice);
    } else {
        basePrice = Number((subProduct as any).price || 0);
    }

    let finalPrice = basePrice;
    let discount = 0;
    let discountDescription: string | null = null;

    const discountRule = pricingRules.find((r: any) => r.isDiscount && qty >= (r.minQuantity || 1) && (!r.maxQuantity || qty <= r.maxQuantity));
    if (discountRule && discountRule.discountValue) {
        if (discountRule.discountType === 'percentage') {
            discount = basePrice * (Number(discountRule.discountValue) / 100);
            discountDescription = `${discountRule.discountValue}% off`;
        } else if (discountRule.discountType === 'fixed') {
            discount = Number(discountRule.discountValue);
            discountDescription = `₹${discountRule.discountValue} off`;
        }
        finalPrice = basePrice - discount;
    }

    let addonTotalPerUnit = 0;
    const addonBreakdown: { name: string; totalAmount: number }[] = [];

    // Extra pages / Back side printing check
    const extraPages = Math.max(0, totalPages - 1);
    const backSideUnitCost = Number((subProduct as any).backSideCost || 0);
    if (extraPages > 0 && backSideUnitCost > 0) {
        const extraCostPerUnit = backSideUnitCost * extraPages;
        addonTotalPerUnit += extraCostPerUnit;
        addonBreakdown.push({
            name: totalPages === 2 ? 'Back Side Printing' : `Extra Pages Printing (${extraPages} extra)`,
            totalAmount: extraCostPerUnit * qty
        });
    }

    if (initialSpotUv) {
        addonBreakdown.push({
            name: 'Spot UV',
            totalAmount: 0
        });
    }

    initialSelectedAddons.forEach(id => {
        const rule = pricingRules.find((r: any) => r.id === id);
        if (rule && rule.addonPriceAmount) {
            const amount = Number(rule.addonPriceAmount);
            addonTotalPerUnit += amount;
            addonBreakdown.push({
                name: rule.addonName || 'Extra Add-on',
                totalAmount: amount * qty
            });
        }
    });

    if (initialSelectedDie) {
        const die = dieCuts.find((d: any) => d.id === initialSelectedDie);
        if (die) {
            const customPrices = (subProduct as any).dieCutPrices || {};
            const amount = Number(customPrices[initialSelectedDie] || 0);
            
            addonTotalPerUnit += amount;
            addonBreakdown.push({
                name: `Die Cut: ${die.name}`,
                totalAmount: amount * qty
            });
        }
    }

    if (initialSelectedTexture) {
        const texture = cardTextures.find((c: any) => c.id === initialSelectedTexture);
        if (texture) {
            const customPrices = (subProduct as any).cardTexturePrices || {};
            const amount = Number(customPrices[initialSelectedTexture] || 0);
            
            addonTotalPerUnit += amount;
            addonBreakdown.push({
                name: `Card Texture: ${texture.name}`,
                totalAmount: amount * qty
            });
        }
    }

    const deliveryFee = Number(deliveryOption?.fee || (subProduct as any)?.deliveryAmount || 0);
    const deliveryName = deliveryOption?.name || 'Standard Delivery';
    const deliveryDays = deliveryOption?.days || (subProduct as any)?.deliveryDays || '3-5 Business Days';

    const subtotal = (finalPrice + addonTotalPerUnit) * qty;
    const originalSubtotal = (basePrice + addonTotalPerUnit) * qty;

    // Tax Slabs Calculation
    const taxSlabs = (subProduct as any)?.taxSlabs || [];
    const activeTaxes = Array.isArray(taxSlabs) ? taxSlabs.filter((t: any) => t.isActive && Number(t.rate) > 0) : [];
    
    let totalExclusiveTax = 0;
    let totalInclusiveTax = 0;
    const taxesBreakdown: { id: string; name: string; rate: number; amount: number; isInclusive: boolean }[] = [];

    activeTaxes.forEach((t: any) => {
        const rate = Number(t.rate || 0);
        if (t.isInclusive) {
            const taxAmt = subtotal - (subtotal / (1 + (rate / 100)));
            totalInclusiveTax += taxAmt;
            taxesBreakdown.push({
                id: t.id,
                name: t.name || `Tax (${rate}%)`,
                rate,
                amount: taxAmt,
                isInclusive: true,
            });
        } else {
            const taxAmt = subtotal * (rate / 100);
            totalExclusiveTax += taxAmt;
            taxesBreakdown.push({
                id: t.id,
                name: t.name || `GST / Tax (${rate}%)`,
                rate,
                amount: taxAmt,
                isInclusive: false,
            });
        }
    });

    const finalAmount = subtotal + totalExclusiveTax + deliveryFee;
    const originalAmount = originalSubtotal + (originalSubtotal * (activeTaxes.filter((t: any) => !t.isInclusive).reduce((acc: number, t: any) => acc + Number(t.rate || 0), 0) / 100)) + deliveryFee;

    setCalculatedPrice({
        basePriceTotal: basePrice * qty,
        subtotal,
        original: originalAmount,
        final: finalAmount,
        discount: discount * qty,
        description: discountDescription,
        addons: addonBreakdown,
        taxes: taxesBreakdown,
        totalTax: totalExclusiveTax + totalInclusiveTax,
        delivery: {
            id: deliveryOption?.id || 'standard',
            name: deliveryName,
            days: deliveryDays,
            fee: deliveryFee,
        }
    });

  }, [quantity, initialProduct, pricingRules, initialSelectedAddons, totalPages, initialSelectedDie, dieCuts, initialSelectedTexture, cardTextures, initialSpotUv, deliveryOption]);

  useEffect(() => {
    currentElementsRef.current = currentElements;
    selectedElementIdsRef.current = selectedElementIds;
    currentPageRef.current = currentPage;
  }, [currentElements, selectedElementIds, currentPage]);

  const [viewState, setViewState] = useState<ViewState>({ zoom: 1, pan: { x: 0, y: 0 } });
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  // --- Unsaved Changes Protection ---
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Close color picker when selection changes to prevent editing wrong element
  useEffect(() => {
    if (colorPicker.isOpen) {
      setColorPicker(prev => ({ ...prev, isOpen: false }));
    }
  }, [selectedElementIds]);

  const confirmNavigation = useCallback((e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => {
    if (isDirty) {
      if (!window.confirm("You have unsaved changes. Are you sure you want to leave?")) {
        e.preventDefault();
        return false;
      }
    }
    return true;
  }, [isDirty]);

  const updatePage = useCallback((pageIndex: number, newPageData: Partial<Page>) => {
    if (isReadonly) return;
    setIsDirty(true);
    setState(prev => {
      if (!prev) return prev;
      const newPages = [...prev.pages];
      newPages[pageIndex] = { ...newPages[pageIndex], ...newPageData };
      return { ...prev, pages: newPages };
    })
  }, [setState, isReadonly]);

  const finalizePath = useCallback((pathOverride?: PathPoint[], forceClosed?: boolean) => {
    const pathToFinalize = pathOverride || livePath;
    if (!pathToFinalize || pathToFinalize.length < 2) {
      setLivePath(null);
      setDraggingPoint(null);
      setActiveTool('select');
      return;
    }

    const finalPath = [...pathToFinalize];

    const firstPoint = finalPath[0];
    const lastPoint = finalPath[finalPath.length - 1];
    const isClosed = forceClosed || (finalPath.length > 2 && Math.hypot(lastPoint.x - firstPoint.x, lastPoint.y - firstPoint.y) < 25 / viewState.zoom);

    // Bounding box calculation for the new element
    const allX = finalPath.flatMap(p => [p.x, p.cp1x, p.cp2x]);
    const allY = finalPath.flatMap(p => [p.y, p.cp1y, p.cp2y]);

    const minX = Math.min(...allX) - 2;
    const minY = Math.min(...allY) - 2;
    const maxX = Math.max(...allX) + 2;
    const maxY = Math.max(...allY) + 2;

    const newPathElement: DesignElement = {
      id: crypto.randomUUID(),
      type: 'path',
      fillType: isClosed ? 'solid' : 'none',
      x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY),
      rotation: 0, opacity: 1, color: '#cccccc', borderColor: '#000000', borderWidth: 2, borderStyle: 'solid',
      isPathClosed: isClosed,
      pathPoints: finalPath.map(p => ({
        ...p,
        x: p.x - minX, y: p.y - minY,
        cp1x: p.cp1x - minX, cp1y: p.cp1y - minY,
        cp2x: p.cp2x - minX, cp2y: p.cp2y - minY,
      })),
      content: '', fontSize: 0, fontFamily: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', src: '', objectFit: 'cover', filterBrightness: 1, filterContrast: 1, filterSaturate: 1, shapeType: 'rectangle', backgroundColor: 'transparent', boxShadow: 'none',
    };

    updatePage(currentPage, { elements: [...currentElements, newPathElement] });
    setLivePath(null);
    livePathRef.current = null;
    setDraggingPoint(null);
    // Stay in path-edit mode so the user can immediately tweak nodes
    setSelectedElementIds([newPathElement.id]);
    setPathEditingElementId(newPathElement.id);
    setActiveTool('select');
  }, [livePath, viewState.zoom, currentPage, currentElements, updatePage]);


  useEffect(() => {
    const pagesToCreate = totalPages || 1;
    let newPages: Page[] = [];

    const isMultiPageElements = initialElements && initialElements.length > 0 && Array.isArray(initialElements[0]);
    const isMultiPageBackground = initialBackground && Array.isArray(initialBackground);

    for (let i = 0; i < pagesToCreate; i++) {
      const pageElements = isMultiPageElements ? (initialElements as DesignElement[][])[i] : (i === 0 ? initialElements as DesignElement[] : []);
      const pageBackground = isMultiPageBackground ? (initialBackground as Background[])[i] : (i === 0 ? initialBackground as Background : { type: 'solid', color: '#ffffff' });

      newPages.push({
        elements: pageElements?.map(el => ({ ...el, visible: el.visible ?? true, locked: el.locked ?? false })) || [],
        background: (pageBackground || { type: 'solid', color: '#ffffff' }) as Background
      });
    }

    resetHistory({
      pages: newPages,
      guides: [],
      product: initialProduct,
      quantity: initialQuantity,
    });

    setCurrentDesignId(initialDesignId || null);
    setCurrentDesignName(initialDesignName || null);
    setCurrentPage(0);
    setSelectedElementIds([]);
    setIsDirty(false);
  }, [initialProduct, initialQuantity, initialElements, initialBackground, initialDesignId, initialDesignName, totalPages, resetHistory]);

  const editorCanvasWidth = product.width + (safetyMargin * 2);
  const editorCanvasHeight = product.height + (safetyMargin * 2);

  const resetView = useCallback(() => {
    if (!mainCanvasRef.current) return;
    const { width: containerWidth, height: containerHeight } = mainCanvasRef.current.getBoundingClientRect();

    const rulerSize = showRulers ? RULER_SIZE : 0;
    const canvasWidthWithRulers = editorCanvasWidth + rulerSize;
    const canvasHeightWithRulers = editorCanvasHeight + rulerSize;

    const zoomX = containerWidth / canvasWidthWithRulers;
    const zoomY = containerHeight / canvasHeightWithRulers;
    const newZoom = Math.min(zoomX, zoomY) * 0.9;

    const newPanX = (containerWidth - canvasWidthWithRulers * newZoom) / 2;
    const newPanY = (containerHeight - canvasHeightWithRulers * newZoom) / 2;

    setViewState({ zoom: newZoom, pan: { x: newPanX, y: newPanY } });
  }, [editorCanvasWidth, editorCanvasHeight, showRulers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      resetView();
    }, 100);
    return () => clearTimeout(timer);
  }, [resetView, product.width, product.height]);




  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!mainCanvasRef.current) return;

    const rect = mainCanvasRef.current.getBoundingClientRect();
    const zoomFactor = 1.1;
    const newZoom = e.deltaY < 0 ? viewState.zoom * zoomFactor : viewState.zoom / zoomFactor;
    const clampedZoom = Math.max(0.1, Math.min(5, newZoom));

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const worldX = (mouseX - viewState.pan.x) / viewState.zoom;
    const worldY = (mouseY - viewState.pan.y) / viewState.zoom;

    const newPanX = mouseX - worldX * clampedZoom;
    const newPanY = mouseY - worldY * clampedZoom;

    setViewState({ zoom: clampedZoom, pan: { x: newPanX, y: newPanY } });
  };

  const getPointInCanvas = (e: React.MouseEvent | MouseEvent): [number, number] => {
    if (!mainCanvasRef.current) return [0, 0];
    const parent = mainCanvasRef.current;
    if (!parent) return [0, 0];

    const rect = parent.getBoundingClientRect();
    const rulerOffset = showRulers ? RULER_SIZE : 0;

    const x = (e.clientX - rect.left - viewState.pan.x) / viewState.zoom - rulerOffset - safetyMargin;
    const y = (e.clientY - rect.top - viewState.pan.y) / viewState.zoom - rulerOffset - safetyMargin;
    return [x, y];
  };

  const getPointInElementSpace = (canvasX: number, canvasY: number, element: DesignElement): [number, number] => {
    // Rotation is around the center
    const cx = element.x + element.width / 2;
    const cy = element.y + element.height / 2;

    const rad = (-element.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    // Relative to center
    const dx = canvasX - cx;
    const dy = canvasY - cy;

    // Un-rotate
    const ux = dx * cos - dy * sin;
    const uy = dx * sin + dy * cos;

    // Relative to top-left of element
    return [ux + element.width / 2, uy + element.height / 2];
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (activeTool === 'eraser') {
      const selectedEl = selectedElements[0];
      if (selectedEl?.type === 'image' || selectedEl?.type === 'shape') {
        e.stopPropagation();
        beginTransaction();
        setIsDrawing(true);
        const [x, y] = getPointInCanvas(e);
        drawingPointsRef.current = [[x, y]];
        setLiveEraserPath([[x, y]]);
      }
      return;
    }
    if (activeTool === 'brush') {
      e.stopPropagation();
      beginTransaction();
      setIsDrawing(true);
      const [x, y] = getPointInCanvas(e);
      drawingPointsRef.current = [[x, y]];

      // Generate the bristle profile for this stroke
      bristleTipRef.current = buildBrushTip(brushOptions.brushTip as BrushEngineTip, brushOptions.size);

      setLivePencilPath({
        path: [[x, y], [x, y]],
        strokeColor: brushOptions.color,
        flow: brushOptions.flow,
        softness: brushOptions.softness,
        brushTip: brushOptions.brushTip as BrushEngineTip,
        bristleTipData: bristleTipRef.current
      });
      return;
    }
    if (activeTool === 'pen') {
      e.stopPropagation();
      beginTransaction();
      const [x, y] = getPointInCanvas(e);

      if (livePath && livePath.length > 2) {
        const firstPoint = livePath[0];
        const hitRadius = 25 / viewState.zoom;
        if (Math.hypot(x - firstPoint.x, y - firstPoint.y) < hitRadius) {
          // Clicking (or click-dragging) the start point:
          // First reset the closing-segment handles to straight-line defaults
          // so a plain click produces a clean straight closing segment.
          // If the user drags, the drag handler will pull cp1[0] and cp2[last]
          // out to form a curve.
          setLivePath(prev => {
            if (!prev) return null;
            const newPath = prev.map(p => ({ ...p }));
            // Straight incoming handle at first point
            newPath[0].cp1x = newPath[0].x;
            newPath[0].cp1y = newPath[0].y;
            // Straight outgoing handle at last point
            const last = newPath[newPath.length - 1];
            last.cp2x = last.x;
            last.cp2y = last.y;
            livePathRef.current = newPath;
            return newPath;
          });
          isPenClosingDragRef.current = true;
          setDraggingPoint({ index: 0, type: 'cp1' });
          return;
        }

        for (let i = 0; i < livePath.length; i++) {
          const p = livePath[i];
          // Check anchor
          if (Math.hypot(x - p.x, y - p.y) < hitRadius) {
            setDraggingPoint({ index: i, type: 'anchor' });
            return;
          }
          // Check cp1
          if (Math.hypot(x - p.cp1x, y - p.cp1y) < hitRadius) {
            setDraggingPoint({ index: i, type: 'cp1' });
            return;
          }
          // Check cp2
          if (Math.hypot(x - p.cp2x, y - p.cp2y) < hitRadius) {
            setDraggingPoint({ index: i, type: 'cp2' });
            return;
          }
        }
      }

      let updatedPath = livePath ? [...livePath] : [];
      if (updatedPath.length > 0) {
        const lastIdx = updatedPath.length - 1;
        updatedPath[lastIdx] = { ...updatedPath[lastIdx], cp2x: updatedPath[lastIdx].x, cp2y: updatedPath[lastIdx].y };
      }

      const newPoint: PathPoint = { x, y, cp1x: x, cp1y: y, cp2x: x, cp2y: y };
      updatedPath.push(newPoint);
      livePathRef.current = updatedPath;
      setLivePath(updatedPath);
      setDraggingPoint({ index: updatedPath.length - 1, type: 'cp2' });
      return;
    }

    // --- Path Node Editing (for already-finalized path elements) ---
    if (pathEditingElementId && activeTool === 'select') {
      const editingEl = findElementRecursive(currentElements, pathEditingElementId);
      if (editingEl?.pathPoints && editingEl.pathPoints.length > 0) {
        e.stopPropagation();
        const [x, y] = getPointInCanvas(e);
        const hitRadius = 14 / viewState.zoom;
        const ox = editingEl.x; // element origin offset
        const oy = editingEl.y;

        // 1. Check if clicking start point to close the path
        if (!editingEl.isPathClosed && editingEl.pathPoints.length > 2) {
          const p = editingEl.pathPoints[0];
          if (Math.hypot(x - (p.x + ox), y - (p.y + oy)) < hitRadius) {
            beginTransaction();
            const newPoints = editingEl.pathPoints.map(pt => ({ ...pt }));
            newPoints[0].cp1x = newPoints[0].x;
            newPoints[0].cp1y = newPoints[0].y;
            const last = newPoints[newPoints.length - 1];
            last.cp2x = last.x;
            last.cp2y = last.y;
            updateElement(pathEditingElementId, { pathPoints: newPoints, isPathClosed: true, fillType: 'solid' });
            isPenClosingDragRef.current = true;
            setDraggingPoint({ index: 0, type: 'cp1' });
            return;
          }
        }

        // 2. Check existing nodes
        for (let i = 0; i < editingEl.pathPoints.length; i++) {
          const p = editingEl.pathPoints[i];
          // Check anchor
          if (Math.hypot(x - (p.x + ox), y - (p.y + oy)) < hitRadius) {
            beginTransaction();
            setDraggingPoint({ index: i, type: 'anchor' });
            return;
          }
          // Check cp1
          if (Math.hypot(x - (p.cp1x + ox), y - (p.cp1y + oy)) < hitRadius) {
            beginTransaction();
            setDraggingPoint({ index: i, type: 'cp1' });
            return;
          }
          // Check cp2
          if (Math.hypot(x - (p.cp2x + ox), y - (p.cp2y + oy)) < hitRadius) {
            beginTransaction();
            setDraggingPoint({ index: i, type: 'cp2' });
            return;
          }
        }

        // 3. Missed all nodes: append a new point if the path is open
        if (!editingEl.isPathClosed) {
          beginTransaction();
          const newPoints = editingEl.pathPoints.map(p => ({ ...p }));
          const localX = x - ox;
          const localY = y - oy;

          if (newPoints.length > 0) {
            const lastIdx = newPoints.length - 1;
            newPoints[lastIdx] = { ...newPoints[lastIdx], cp2x: newPoints[lastIdx].x, cp2y: newPoints[lastIdx].y };
          }

          const newPoint: PathPoint = { x: localX, y: localY, cp1x: localX, cp1y: localY, cp2x: localX, cp2y: localY };
          newPoints.push(newPoint);
          updateElement(pathEditingElementId, { pathPoints: newPoints });
          setDraggingPoint({ index: newPoints.length - 1, type: 'cp2' });
          return;
        }
      }
    }

    const target = e.target as HTMLElement;
    const isCanvasBackground = target.classList.contains('print-area');

    if (isCanvasBackground) {
      // Clicking canvas background while in path-edit mode exits edit mode
      if (pathEditingElementId) {
        setPathEditingElementId(null);
        setDraggingPoint(null);
      }
      handleSelectElement(null, e.shiftKey);
    }

    if ((e.button === 0 && isCanvasBackground) || isSpacePressed || e.button === 1) {
      isPanning.current = true;
      panStart.current = { x: e.clientX - viewState.pan.x, y: e.clientY - viewState.pan.y };
      e.currentTarget.style.cursor = 'grabbing';
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const [x, y] = getPointInCanvas(e);
    setMousePos({ x, y, screenX: e.clientX, screenY: e.clientY });

    if (isDrawing && activeTool === 'eraser') {
        const points = drawingPointsRef.current;
        const lastPoint = points[points.length - 1];
        if (!lastPoint) return;

        const dist = Math.hypot(x - lastPoint[0], y - lastPoint[1]);
        if (dist > 1) {
            points.push([x, y]);
            setLiveEraserPath([...points]);
        }
        return;
    }

    if (isDrawing && activeTool === 'brush') {
      const points = drawingPointsRef.current;
      const lastPoint = points[points.length - 1];
      if (!lastPoint) return;

      // Add point if we moved
      const dist = Math.hypot(x - lastPoint[0], y - lastPoint[1]);
      if (dist > 1) {
        points.push([x, y]);

        // Limit memory usage
        if (points.length > 2000) {
          points.splice(0, points.length - 2000);
        }

        setLivePencilPath(prev => prev ? {
          ...prev,
          path: [...points]
        } : null);
      }
      return;
    }

    if (activeTool === 'pen' && draggingPoint) {
      setLivePath(prev => {
        if (!prev) return null;
        const newPath = prev.map(p => ({ ...p }));
        const point = newPath[draggingPoint.index];
        if (!point) return prev;

        if (draggingPoint.type === 'anchor') {
          const dx = x - point.x;
          const dy = y - point.y;
          point.x = x; point.y = y;
          point.cp1x += dx; point.cp1y += dy;
          point.cp2x += dx; point.cp2y += dy;
        } else if (draggingPoint.type === 'cp2') {
          point.cp2x = x;
          point.cp2y = y;
          point.cp1x = point.x - (x - point.x);
          point.cp1y = point.y - (y - point.y);
        } else if (draggingPoint.type === 'cp1') {
          point.cp1x = x;
          point.cp1y = y;
          if (isPenClosingDragRef.current && newPath.length > 1) {
            // Closing drag: only touch cp2 of the LAST point (outgoing handle
            // for the closing segment). Do NOT mirror cp2 of point[0] — that
            // would bend the 1→2 segment which should stay untouched.
            const last = newPath[newPath.length - 1];
            last.cp2x = last.x + (x - point.x);
            last.cp2y = last.y + (y - point.y);
          } else {
            // Normal handle edit: mirror cp2 symmetrically.
            point.cp2x = point.x - (x - point.x);
            point.cp2y = point.y - (y - point.y);
          }
        }
        livePathRef.current = newPath; // keep ref in sync
        return newPath;
      });
      return;
    }

    // --- Path Node Editing drag (finalized path elements) ---
    if (pathEditingElementId && draggingPoint && activeTool === 'select') {
      const editingEl = findElementRecursive(currentElements, pathEditingElementId);
      if (!editingEl?.pathPoints) return;
      const ox = editingEl.x;
      const oy = editingEl.y;
      const newPoints = editingEl.pathPoints.map(p => ({ ...p }));
      const pt = newPoints[draggingPoint.index];
      if (!pt) return;

      if (draggingPoint.type === 'anchor') {
        const dx = (x - ox) - pt.x;
        const dy = (y - oy) - pt.y;
        pt.x += dx; pt.y += dy;
        pt.cp1x += dx; pt.cp1y += dy;
        pt.cp2x += dx; pt.cp2y += dy;
      } else if (draggingPoint.type === 'cp2') {
        pt.cp2x = x - ox;
        pt.cp2y = y - oy;
        pt.cp1x = pt.x - (pt.cp2x - pt.x);
        pt.cp1y = pt.y - (pt.cp2y - pt.y);
      } else if (draggingPoint.type === 'cp1') {
        pt.cp1x = x - ox;
        pt.cp1y = y - oy;
        if (isPenClosingDragRef.current && newPoints.length > 1) {
          const last = newPoints[newPoints.length - 1];
          last.cp2x = last.x + ((x - ox) - pt.x);
          last.cp2y = last.y + ((y - oy) - pt.y);
        } else {
          pt.cp2x = pt.x - (pt.cp1x - pt.x);
          pt.cp2y = pt.y - (pt.cp1y - pt.y);
        }
      }
      updateElement(pathEditingElementId, { pathPoints: newPoints });
      return;
    }

    if (isPanning.current) {
      const newPan = { x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y };
      setViewState({ ...viewState, pan: newPan });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDrawing && activeTool === 'eraser') {
        setIsDrawing(false);
        setLiveEraserPath(null);
        endTransaction();

        const selectedEl = selectedElements[0];
        if (selectedEl?.type === 'image' || selectedEl?.type === 'shape') {
            const points = drawingPointsRef.current;
            if (points.length >= 1) {
                // Convert to element-local coordinates (accounting for rotation)
                const localPoints: [number, number][] = points.map(([px, py]) => 
                    getPointInElementSpace(px, py, selectedEl)
                );

                const newEraserPath = {
                    points: localPoints,
                    brushTip: eraserOptions.brushTip,
                    strokeWidth: eraserOptions.size,
                    opacity: eraserOptions.opacity,
                };

                const updatedEraserPaths = [...(selectedEl.eraserPaths || []), newEraserPath];
                updateElement(selectedEl.id, { eraserPaths: updatedEraserPaths });
            }
        }
        drawingPointsRef.current = [];
        return;
    }

    if (isDrawing && activeTool === 'brush') {
      setIsDrawing(false);
      setLivePencilPath(null);
      endTransaction();

      const points = drawingPointsRef.current;
      const bristleTipData = bristleTipRef.current;

      if (points.length >= 2) {
        const allX = points.map(p => p[0]);
        const allY = points.map(p => p[1]);

        // Add padding for the stroke thickness and bristle spread
        const padding = brushOptions.size * 1.5;
        const minX = Math.min(...allX) - padding;
        const minY = Math.min(...allY) - padding;
        const maxX = Math.max(...allX) + padding;
        const maxY = Math.max(...allY) + padding;

        const width = Math.max(1, maxX - minX);
        const height = Math.max(1, maxY - minY);

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { alpha: true });

        if (ctx) {
          // Adjust points relative to the new cropped canvas
          const localPoints = points.map(([px, py]) => [px - minX, py - minY]);

          // Render the finalized stroke using the same engine
          for (let i = 1; i < localPoints.length; i++) {
            const [x1, y1] = localPoints[i - 1];
            const [x2, y2] = localPoints[i];

            renderBristleSegment(
              ctx,
              x1, y1, x2, y2,
              bristleTipData,
              brushOptions.brushTip as BrushEngineTip,
              brushOptions.color,
              brushOptions.flow,
              brushOptions.softness
            );
          }

          const dataUrl = canvas.toDataURL();
          // We save it as an image layer to lock in the rendering. Fast and deterministic!
          const newElement: DesignElement = {
            id: crypto.randomUUID(), type: 'image', x: minX, y: minY, width, height, rotation: 0, opacity: 1, visible: true, locked: false,
            src: dataUrl, objectFit: 'contain', backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
            content: '', fontSize: 0, fontFamily: '', color: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', shapeType: 'rectangle', filterBrightness: 1, filterContrast: 1, filterSaturate: 1,
          };
          updatePage(currentPage, { elements: [...currentElements, newElement] });
          setSelectedElementIds([newElement.id]);
        }
      }
      drawingPointsRef.current = [];
      bristleTipRef.current = [];
      return;
    }

    if (activeTool === 'pen') {
      if (isPenClosingDragRef.current) {
        // User released after clicking (or dragging from) the start point → close the path
        isPenClosingDragRef.current = false;
        setDraggingPoint(null);
        endTransaction();
        // livePathRef is always current (synced in mousedown & mousemove), safe to read here
        finalizePath(livePathRef.current ?? undefined, true);
        return;
      }
      setDraggingPoint(null);
      endTransaction();
    }

    // Commit path node edit on any path element
    if (pathEditingElementId && draggingPoint) {
      isPenClosingDragRef.current = false;
      setDraggingPoint(null);
      endTransaction();
    }

    if (isPanning.current) {
      isPanning.current = false;
      let newCursor = 'default';
      if (isSpacePressed) newCursor = 'grab';
      else if (activeTool === 'pen' || pathEditingElementId) newCursor = PEN_CURSOR;
      else if (activeTool === 'brush') newCursor = 'none';
      e.currentTarget.style.cursor = newCursor;
    }
  };

  const handleZoomIn = () => setViewState(vs => ({ ...vs, zoom: Math.min(vs.zoom * 1.2, 5) }));
  const handleZoomOut = () => setViewState(vs => ({ ...vs, zoom: Math.max(vs.zoom / 1.2, 0.1) }));

  const handlePreview = () => {
    try {
      const designData = {
        pages: pages,
        product: currentState.product,
        bleed: bleed,
        safetyMargin: safetyMargin,
        currentPage: currentPage, // Default to the page the user was looking at
      };
      localStorage.setItem('design_preview', JSON.stringify(designData));
      window.open('/design/preview', '_blank');
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not open preview' });
    }
  };

  const handleDownload = () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    toast({ title: 'Opening Print Preview...' });
    try {
      const designData: RenderData = {
        pages: pages,
        product: product,
        guides: guides,
        bleed: bleed,
        safetyMargin: safetyMargin,
      };
      localStorage.setItem('pdf_render_data', JSON.stringify(designData));
      const renderUrl = '/pdf-render';
      const pdfWindow = window.open(renderUrl, '_blank');
      if (!pdfWindow) throw new Error("Could not open new window. Please disable your pop-up blocker.");
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not prepare PDF' });
    } finally {
      setTimeout(() => setIsDownloadingPdf(false), 3000);
    }
  };

  const getCenterPosition = (elementWidth: number, elementHeight: number) => {
    const centerX = (product.width - elementWidth) / 2;
    const centerY = (product.height - elementHeight) / 2;
    return { x: centerX, y: centerY };
  };

  const addQrCodeElement = (value: string, style: string) => {
    const size = 300;
    const { x, y } = getCenterPosition(size, size);
    const newElement: DesignElement = {
      id: crypto.randomUUID(), type: 'qrcode', x, y, width: size, height: size, rotation: 0, opacity: 1, visible: true, locked: false,
      backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
      qrValue: value || 'https://amazoprint.com',
      qrColor: '#000000',
      qrBgColor: '#FFFFFF',
      qrLevel: 'M',
      qrIconSize: 20,
      qrStylePreset: style as any || 'default',
      content: '', fontSize: 0, fontFamily: '', color: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', src: '', objectFit: 'cover', filterBrightness: 1, filterContrast: 1, filterSaturate: 1, shapeType: 'rectangle'
    };
    updatePage(currentPage, { elements: [...currentElements, newElement] });
    setSelectedElementIds([newElement.id]);
    if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
  };

  const addTextElement = (options: Partial<DesignElement>) => {
    const defaultTextElement: DesignElement = {
      id: crypto.randomUUID(), type: 'text', x: 0, y: 0, width: 250, height: 50, rotation: 0, opacity: 1, visible: true, locked: false,
      backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid', borderRadius: 0,
      content: 'Hello World', fontSize: 24, fontFamily: 'Inter', color: '#000000', fontWeight: 'normal', fontStyle: 'normal',
      textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', textTransform: 'none', verticalAlign: 'middle',
      src: '', objectFit: 'cover', filterBrightness: 1, filterContrast: 1, filterSaturate: 1,
      filterGrayscale: 0, filterSepia: 0, filterInvert: 0, filterHueRotate: 0, filterBlur: 0, flipHorizontal: false, flipVertical: false,
      shapeType: 'rectangle',
    };

    const newElement = { ...defaultTextElement, ...options };

    if (newElement.fontSize && !options.width && !options.height) {
      const dims = measureTextDimensions(newElement.content || '', newElement, product.width - 40);
      newElement.width = dims.width;
      newElement.height = dims.height;
    }


    const { x, y } = getCenterPosition(newElement.width || 250, newElement.height || 50);
    newElement.x = x;
    newElement.y = y;

    updatePage(currentPage, { elements: [...currentElements, newElement] });
    setSelectedElementIds([newElement.id]);
    if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
  };

  const handleAddImageFromLibrary = (src: string) => {
    if (selectedElement && selectedElement.type === 'shape' && !selectedElement.locked) {
      updateElement(selectedElement.id, {
        fillType: 'image',
        fillImageSrc: src,
        fillImageScale: (selectedElement as any).fillImageScale || 1,
        fillImageOffsetX: (selectedElement as any).fillImageOffsetX || 0,
        fillImageOffsetY: (selectedElement as any).fillImageOffsetY || 0,
      });
      setMaskingElementId(selectedElement.id);
      if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
      return;
    }

    // Load image to get aspect ratio
    const img = new Image();
    img.src = resolveImagePath(src);
    img.onload = () => {
      const aspectRatio = img.width / img.height;
      const baseSize = 400;
      let width = baseSize;
      let height = baseSize;

      if (aspectRatio > 1) {
        height = baseSize / aspectRatio;
      } else {
        width = baseSize * aspectRatio;
      }

      const { x, y } = getCenterPosition(width, height);
      const newElement: DesignElement = {
        id: crypto.randomUUID(), type: 'image', x, y, width, height, rotation: 0, opacity: 1, visible: true, locked: false,
        backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
        src, objectFit: 'contain', filterBrightness: 1, filterContrast: 1, filterSaturate: 1,
        content: '', fontSize: 0, fontFamily: '', color: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', shapeType: 'rectangle',
      };
      updatePage(currentPage, { elements: [...currentElements, newElement] });
      setSelectedElementIds([newElement.id]);
      setMaskingElementId(newElement.id); // Automatically open mask editor
      if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
    };
  };

  const handleAddImageNoMask = (src: string) => {
    // Load image to get aspect ratio
    const img = new Image();
    img.src = resolveImagePath(src);
    img.onload = () => {
      const aspectRatio = img.width / img.height;
      const baseSize = 400;
      let width = baseSize;
      let height = baseSize;

      if (aspectRatio > 1) {
        height = baseSize / aspectRatio;
      } else {
        width = baseSize * aspectRatio;
      }

      const { x, y } = getCenterPosition(width, height);
      const newElement: DesignElement = {
        id: crypto.randomUUID(), type: 'image', x, y, width, height, rotation: 0, opacity: 1, visible: true, locked: false,
        backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
        src, objectFit: 'contain', filterBrightness: 1, filterContrast: 1, filterSaturate: 1,
        content: '', fontSize: 0, fontFamily: '', color: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', shapeType: 'rectangle',
      };
      updatePage(currentPage, { elements: [...currentElements, newElement] });
      setSelectedElementIds([newElement.id]);
      if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
    };
  };

  const handleAddShape = (shapeType: string) => {
    const isLine = shapeType === 'line';
    const width = isLine ? 400 : 300;
    const height = isLine ? 2 : 300;
    const { x, y } = getCenterPosition(width, height);
    const newElement: DesignElement = {
      id: crypto.randomUUID(), type: 'shape', shapeType, x, y, width, height, rotation: 0, opacity: 1, visible: true, locked: false,
      backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 1, borderColor: '#000000', borderStyle: 'solid',
      color: '#cccccc', fillType: 'solid',
      content: '', fontSize: 0, fontFamily: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', src: '', objectFit: 'cover', filterBrightness: 1, filterContrast: 1, filterSaturate: 1,
    };
    updatePage(currentPage, { elements: [...currentElements, newElement] });
    setSelectedElementIds([newElement.id]);
    if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
  };

  const handleAddSvgShape = (src: string) => {
    // Load image to get aspect ratio
    const img = new Image();
    img.src = resolveImagePath(src);
    img.onload = () => {
      const aspectRatio = img.width / img.height || 1;
      const baseSize = 300;
      let width = baseSize;
      let height = baseSize;

      if (aspectRatio > 1) {
        height = baseSize / aspectRatio;
      } else {
        width = baseSize * aspectRatio;
      }

      const { x, y } = getCenterPosition(width, height);
      const newElement: DesignElement = {
        id: crypto.randomUUID(), type: 'shape', shapeType: 'custom-svg', x, y, width, height, rotation: 0, opacity: 1, visible: true, locked: false,
        backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
        src, objectFit: 'contain', filterBrightness: 1, filterContrast: 1, filterSaturate: 1,
        color: '#000000', fillType: 'solid',
        content: '', fontSize: 0, fontFamily: '', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none', letterSpacing: 0, lineHeight: 1.2, textAlign: 'left', shapeType: 'custom-svg',
      };
      updatePage(currentPage, { elements: [...currentElements, newElement] });
      setSelectedElementIds([newElement.id]);
      if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
    };
  };

  const handleAddEmoji = (emoji: string) => {
    const size = 250;
    const { x, y } = getCenterPosition(size, size);
    const newElement: DesignElement = {
      id: crypto.randomUUID(), type: 'text', x, y, width: size, height: size, rotation: 0, opacity: 1, backgroundColor: 'transparent', visible: true, locked: false,
      boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid', borderRadius: 0, content: emoji,
      fontSize: 200, fontFamily: 'Inter', color: '#000000', fontWeight: 'normal', fontStyle: 'normal', textDecoration: 'none',
      letterSpacing: 0, lineHeight: 1, textAlign: 'center', textTransform: 'none', verticalAlign: 'middle', src: '', objectFit: 'cover',
      filterBrightness: 1, filterContrast: 1, filterSaturate: 1, filterGrayscale: 0, filterSepia: 0, filterInvert: 0, filterHueRotate: 0, filterBlur: 0,
      flipHorizontal: false, flipVertical: false, shapeType: 'rectangle',
    };
    updatePage(currentPage, { elements: [...currentElements, newElement] });
    setSelectedElementIds([newElement.id]);
    if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
  };

  const handleAddGroupedElements = (elements: Partial<DesignElement>[]) => {
    if (elements.length === 0) return;

    const newElements = elements.map(el => ({
      ...el,
      id: crypto.randomUUID(),
    })) as DesignElement[];

    const minX = Math.min(...newElements.map(el => el.x));
    const minY = Math.min(...newElements.map(el => el.y));
    const maxX = Math.max(...newElements.map(el => el.x + el.width));
    const maxY = Math.max(...newElements.map(el => el.y + el.height));

    const groupWidth = maxX - minX;
    const groupHeight = maxY - minY;

    const { x: groupX, y: groupY } = getCenterPosition(groupWidth, groupHeight);

    const newGroup: DesignElement = {
      id: crypto.randomUUID(), type: 'group', x: groupX, y: groupY, width: groupWidth, height: groupHeight, rotation: 0, opacity: 1, visible: true, locked: false,
      children: newElements.map(el => ({ ...el, x: el.x - minX, y: el.y - minY })),
      backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
      borderRadius: 0, content: '', fontSize: 1, fontFamily: '', color: '', fontWeight: 'normal', fontStyle: 'normal',
      textDecoration: 'none', letterSpacing: 0, lineHeight: 1, textAlign: 'left', src: '', objectFit: 'cover',
      filterBrightness: 1, filterContrast: 1, filterSaturate: 1, filterGrayscale: 0, filterSepia: 0, filterInvert: 0,
      filterHueRotate: 0, filterBlur: 0, flipHorizontal: false, flipVertical: false, shapeType: 'rectangle', textTransform: 'none', verticalAlign: 'top',
    };

    updatePage(currentPage, { elements: [...currentElements, newGroup] });
    setSelectedElementIds([newGroup.id]);
    if (isMobile) { setMobileSheetOpen(false); } else { setLeftOpen(false); }
  };

  const findElementRecursive = (elements: DesignElement[], id: string): DesignElement | undefined => {
    for (const el of elements) {
      if (el.id === id) return el;
      if (el.type === 'group' && el.children) {
        const found = findElementRecursive(el.children, id);
        if (found) return found;
      }
    }
    return undefined;
  };

  const handleSelectElement = (id: string | null, isShift?: boolean) => {
    if (croppingElementId) return;
    // While drawing a new live path, don't allow selection
    if (activeTool === 'brush') return;
    if (activeTool === 'pen' && livePath) return;

    // If we're in path-edit mode and user clicks a DIFFERENT element, exit edit mode first
    if (pathEditingElementId && id !== pathEditingElementId) {
      setPathEditingElementId(null);
      setDraggingPoint(null);
    }

    if (id) {
      const element = findElementRecursive(currentElements, id);
      if (element?.locked) {
        if (!isShift) setSelectedElementIds([]);
        return;
      }
      // Re-entering path edit mode when clicking a path element that is already selected
      if (element?.type === 'path' && selectedElementIds.includes(id) && !isShift) {
        setPathEditingElementId(id);
        return;
      }
    }

    setActiveTool('select');
    if (isShift) {
      setSelectedElementIds(prev => id === null ? prev : (prev.includes(id) ? prev.filter(sId => sId !== id) : [...prev, id]));
    } else {
      setSelectedElementIds(id ? [id] : []);
    }
  };

  const updateElement = (id: string, newProps: Partial<DesignElement>) => {
    if (isReadonly) return;
    const recursiveUpdate = (els: DesignElement[], targetId: string, props: Partial<DesignElement>): DesignElement[] => {
      return els.map(el => {
        if (el.id === targetId) return { ...el, ...props };
        if (el.type === 'group' && el.children) {
          const newChildren = recursiveUpdate(el.children, targetId, props);
          if (newChildren !== el.children) return { ...el, children: newChildren };
        }
        return el;
      });
    };

    setIsDirty(true);
    setState(prev => {
      if (!prev) return prev;
      
      let propsToUpdate = { ...newProps };

      // --- Auto-Resize Logic for Text Elements ---
      const isSizeAffectingChange = 
        propsToUpdate.content !== undefined || 
        propsToUpdate.fontSize !== undefined || 
        propsToUpdate.fontFamily !== undefined || 
        propsToUpdate.letterSpacing !== undefined || 
        propsToUpdate.lineHeight !== undefined;

      if (isSizeAffectingChange && propsToUpdate.width === undefined && propsToUpdate.height === undefined) {
          const currentElementsForPage = prev.pages[currentPage]?.elements || [];
          const element = findElementRecursive(currentElementsForPage, id);
          if (element && element.type === 'text' && (!element.textWarp || element.textWarp.style === 'none')) {
              const dims = measureTextDimensions(
                  propsToUpdate.content ?? element.content, 
                  { ...element, ...propsToUpdate }, 
                  product.width - 40
              );
              propsToUpdate.width = dims.width;
              propsToUpdate.height = dims.height;
          }
      }
      if (snapToGrid) {
        if (propsToUpdate.x) propsToUpdate.x = Math.round(propsToUpdate.x / gridSize) * gridSize;
        if (propsToUpdate.y) propsToUpdate.y = Math.round(propsToUpdate.y / gridSize) * gridSize;
        if (propsToUpdate.width) propsToUpdate.width = Math.round(propsToUpdate.width / gridSize) * gridSize;
        if (propsToUpdate.height) propsToUpdate.height = Math.round(propsToUpdate.height / gridSize) * gridSize;
      }

      const currentElementsForPage = prev.pages[currentPage]?.elements || [];
      const newPageElements = recursiveUpdate(currentElementsForPage, id, propsToUpdate);
      
      const newPages = [...prev.pages];
      newPages[currentPage] = { ...newPages[currentPage], elements: newPageElements };
      return { ...prev, pages: newPages };
    });
  };

  const addGuide = (orientation: 'horizontal' | 'vertical', position: number) => {
    const newGuide = { id: crypto.randomUUID(), orientation, position };
    setIsDirty(true);
    setState((prev) => ({ ...prev, guides: [...prev.guides, newGuide] }));
    return newGuide.id;
  };

  const updateGuide = (id: string, position: number) => {
    setIsDirty(true);
    setState((prev) => ({ ...prev, guides: prev.guides.map((g) => (g.id === id ? { ...g, position } : g)) }));
  };

  const removeGuide = (id: string) => {
    setIsDirty(true);
    setState((prev) => ({ ...prev, guides: prev.guides.filter((g) => g.id !== id) }));
  };

  const selectedElements = selectedElementIds.map(id => findElementRecursive(currentElements, id)).filter((el): el is DesignElement => !!el);
  const selectedElement = selectedElements[0];

  const handleProductUpdate = (newProps: Partial<Product>) => {
    setIsDirty(true);
    setState(s => ({ ...s, product: { ...s.product, ...newProps } }));
  };

  const handleRotateCanvas = () => {
    if (!window.confirm("Rotating the canvas orientation may cause your elements to be misplaced or misaligned relative to the new boundaries. Do you want to proceed?")) {
      return;
    }
    beginTransaction();
    handleProductUpdate({
      width: product.height,
      height: product.width
    });
    endTransaction();
  };

  const onQuantityChange = (newQuantity: number) => {
    setIsDirty(true);
    setState(s => ({ ...s, quantity: newQuantity }));
  };

  const onBackgroundChange = (newBackground: Background) => updatePage(currentPage, { background: newBackground });

  const validateNotEmpty = (): boolean => {
    const totalElementsCount = pages.reduce((acc, p) => acc + p.elements.length, 0);
    if (totalElementsCount === 0) {
      toast({
        variant: 'destructive',
        title: 'Empty Canvas',
        description: 'Cannot save or order an empty design. Please add text, images, or shapes first!'
      });
      return false;
    }
    return true;
  };

  const handleSaveConfirm = async () => {
    const trimmedName = saveNameInput.trim();
    if (!trimmedName) {
      toast({ variant: 'destructive', title: 'Name Required', description: 'Please enter a name for your design.' });
      return;
    }
    setIsSaveDialogOpen(false);
    if (saveActionType === 'save') {
      await executeSaveFlow(trimmedName);
    } else {
      await executeOrderFlow(trimmedName);
    }
  };

  const getCustomisationPayload = () => {
    const selectedSize = searchParams.get('selectedSize') || (initialDesign as any)?.customisation?.selectedSize || (initialDesign as any)?.customisation?.sizeDisplay || (product as any)?.subProductName || 'Standard Size';
    const sizeId = searchParams.get('sizeId') || (initialDesign as any)?.customisation?.sizeId || null;
    const widthInUnits = searchParams.get('width') || String(Math.round(product.width * PX_TO_MM));
    const heightInUnits = searchParams.get('height') || String(Math.round(product.height * PX_TO_MM));
    const unit = searchParams.get('unit') || canvasUnit || 'mm';

    const resolvedDieCut = (() => {
      if (!initialSelectedDie) return null;
      if (typeof initialSelectedDie === 'object') return initialSelectedDie;
      const matched = dieCuts.find((d: any) => String(d.id) === String(initialSelectedDie) || d.slug === String(initialSelectedDie));
      return matched 
        ? { id: matched.id, name: matched.name, slug: matched.slug, imageUrl: matched.imageUrl, description: matched.description } 
        : { id: initialSelectedDie, name: `Die Cut #${initialSelectedDie}` };
    })();

    const resolvedTexture = (() => {
      if (!initialSelectedTexture) return null;
      if (typeof initialSelectedTexture === 'object') return initialSelectedTexture;
      const matched = cardTextures.find((t: any) => String(t.id) === String(initialSelectedTexture) || t.slug === String(initialSelectedTexture));
      return matched 
        ? { id: matched.id, name: matched.name, slug: matched.slug, imageUrl: matched.imageUrl, description: matched.description } 
        : { id: initialSelectedTexture, name: `Texture #${initialSelectedTexture}` };
    })();

    return JSON.parse(JSON.stringify({
      selectedSize,
      size: selectedSize,
      sizeDisplay: selectedSize,
      sizeId,
      width: widthInUnits,
      height: heightInUnits,
      unit,
      spotUv: initialSpotUv,
      addons: initialSelectedAddons,
      dieCut: resolvedDieCut,
      cardTexture: resolvedTexture,
      deliveryOption: deliveryOption || null,
      priceBreakup: calculatedPrice,
      pricing: calculatedPrice,
      pages: totalPages
    }));
  };

  const executeSaveFlow = async (designName: string) => {
    setIsSaving(true);
    const customisation = getCustomisationPayload();

    let thumbnailUrl: string | null = null;
    try {
      thumbnailUrl = await generateAndUploadThumbnail();
    } catch (e) {
      console.error("Failed to generate thumbnail on save:", e);
    }

    const saveData = {
      productSlug: product.id,
      elements: pages.map(p => p.elements),
      background: pages.map(p => p.background),
      guides,
      quantity,
      width: Math.round(product.width * PX_TO_MM),
      height: Math.round(product.height * PX_TO_MM),
      productId: product.productId,
      subProductId: product.subProductId,
      customisation,
      thumbnailUrl
    };

    try {
      const savedDesign = await saveDesign({ name: designName, ...saveData });
      setCurrentDesignId(savedDesign.id);
      setCurrentDesignName(savedDesign.name);
      toast({ title: 'Design Saved!' });
      setIsDirty(false);

      if (verificationId) {
        await linkDesignToVerification(Number(verificationId), savedDesign.id);
      } else if (contestId) {
        await linkDesignToContest(Number(contestId), savedDesign.id);
      }
    } catch (error) {
      console.error("Save Error:", error);
      toast({ 
        variant: 'destructive', 
        title: 'Error Saving Design', 
        description: error instanceof Error ? error.message : 'Unknown error occurred' 
      });
    } finally {
      setIsSaving(false);
    }
  };

  const executeOrderFlow = async (designName: string) => {
    setIsOrdering(true);
    let designId = currentDesignId;

    let thumbnailUrl: string | null = null;
    try {
      thumbnailUrl = await generateAndUploadThumbnail();
    } catch (e) {
      console.error("Failed to generate thumbnail on order:", e);
    }

    try {
      const customisation = getCustomisationPayload();

      const saveData = {
        name: designName,
        productSlug: product.id,
        elements: pages.map(p => p.elements),
        background: pages.map(p => p.background),
        guides,
        quantity,
        width: Math.round(product.width * PX_TO_MM),
        height: Math.round(product.height * PX_TO_MM),
        productId: product.productId,
        subProductId: product.subProductId,
        customisation,
        thumbnailUrl
      };
      const savedDesign = await saveDesign(saveData);
      setCurrentDesignId(savedDesign.id);
      setCurrentDesignName(savedDesign.name);
      designId = savedDesign.id;
      setIsDirty(false);
      toast({ title: 'Design Saved!' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error Saving Design', description: 'Could not save your design before ordering.' });
      setIsOrdering(false);
    }

    if (designId) {
      router.push(`/checkout?designId=${designId}&quantity=${quantity}`);
    } else {
      setIsOrdering(false);
    }
  };

  const handleSave = async () => {
    if (!validateNotEmpty()) return;
    if (isReadonly) {
      toast({ variant: 'destructive', title: 'Design Locked', description: 'This design is locked because the associated order is currently in active production.' });
      return;
    }
    if (!currentUserId) {
      toast({ 
        variant: 'destructive', 
        title: 'Login Required', 
        description: 'Redirecting to login. Please log in to save your work.' 
      });
      const currentUrl = window.location.pathname + window.location.search;
      setTimeout(() => {
        router.push(`/login?redirect_url=${encodeURIComponent(currentUrl)}`);
      }, 1500);
      return;
    }

    if (currentDesignId && currentDesignName) {
      setIsSaving(true);
      const customisation = getCustomisationPayload();

      let thumbnailUrl: string | null = null;
      try {
        thumbnailUrl = await generateAndUploadThumbnail();
      } catch (e) {
        console.error("Failed to generate thumbnail on save:", e);
      }

      const saveData = {
        productSlug: product.id,
        elements: pages.map(p => p.elements),
        background: pages.map(p => p.background),
        guides,
        quantity,
        width: Math.round(product.width * PX_TO_MM),
        height: Math.round(product.height * PX_TO_MM),
        productId: product.productId,
        subProductId: product.subProductId,
        customisation,
        thumbnailUrl
      };

      try {
        await updateDesign({ 
          id: currentDesignId, 
          name: currentDesignName, 
          verificationId: verificationId || null, 
          contestId: contestId || null,
          ...saveData 
        });
        toast({ title: 'Design Updated!' });
        setIsDirty(false);

        if (contestId) {
          await linkDesignToContest(Number(contestId), currentDesignId);
        }
      } catch (error) {
        console.error("Save Error:", error);
        toast({ 
          variant: 'destructive', 
          title: 'Error Saving Design', 
          description: error instanceof Error ? error.message : 'Unknown error occurred' 
        });
      } finally {
        setIsSaving(false);
      }
    } else {
      const defaultName = initialDesignName ? `${initialDesignName} (Copy)` : '';
      setSaveNameInput(defaultName);
      setSaveActionType('save');
      setIsSaveDialogOpen(true);
    }
  };

  const handleOrder = async () => {
    if (!validateNotEmpty()) return;
    if (isReadonly) {
      toast({ variant: 'destructive', title: 'Design Locked', description: 'This design is locked because the associated order is currently in active production.' });
      return;
    }
    if (contestId) {
      toast({ variant: 'destructive', title: 'Action Denied', description: 'Ordering is disabled during contest designing.' });
      return;
    }

    let designId = currentDesignId;

    if (!designId) {
      if (currentDesignName) {
        await executeOrderFlow(currentDesignName);
      } else {
        setSaveNameInput('');
        setSaveActionType('order');
        setIsSaveDialogOpen(true);
      }
    } else {
      setIsOrdering(true);
      let thumbnailUrl: string | null = null;
      try {
        thumbnailUrl = await generateAndUploadThumbnail();
      } catch (e) {
        console.error("Failed to generate thumbnail on order:", e);
      }

      try {
        const customisation = getCustomisationPayload();

        const saveData = {
            productSlug: product.id,
            elements: pages.map(p => p.elements),
            background: pages.map(p => p.background),
            guides,
            quantity,
            width: Math.round(product.width * PX_TO_MM),
            height: Math.round(product.height * PX_TO_MM),
            productId: product.productId,
            subProductId: product.subProductId,
            customisation,
            thumbnailUrl
        };
        await updateDesign({ 
            id: designId, 
            name: currentDesignName!, 
            verificationId: verificationId || null, 
            contestId: contestId || null,
            ...saveData 
        });
      } catch (error) {
          console.error("Failed to update design before order", error);
      }

      router.push(`/checkout?designId=${designId}&quantity=${quantity}`);
    }
  };

  const handleLoadDesign = (design: Awaited<ReturnType<typeof getMyDesigns>>[0]) => {
    const isMultiPageElements = design.elements && Array.isArray(design.elements) && design.elements.length > 0 && Array.isArray(design.elements[0]);
    const isMultiPageBackground = design.background && Array.isArray(design.background);

    const newTotalPages = isMultiPageElements ? (design.elements as DesignElement[][]).length : 1;

    let newPages: Page[] = [];
    for (let i = 0; i < newTotalPages; i++) {
      const pageElements = isMultiPageElements ? (design.elements as DesignElement[][])[i] : (i === 0 ? design.elements as DesignElement[] : []);
      const pageBackground = isMultiPageBackground ? (initialBackground as Background[])[i] : (i === 0 ? design.background as Background : { type: 'solid', color: '#ffffff' });

      newPages.push({
        elements: pageElements?.map(el => ({ ...el, visible: el.visible ?? true, locked: el.locked ?? false })) || [],
        background: (pageBackground || { type: 'solid', color: '#ffffff' }) as Background
      })
    }

    const loadedProduct: Product = {
      id: design.productSlug,
      name: design.name,
      description: '',
      imageId: design.thumbnailUrl || '',
      width: Math.round(design.width * MM_TO_PX),
      height: Math.round(design.height * MM_TO_PX),
      type: design.productSlug.replace('-', ' '),
      productId: design.productId || undefined,
      subProductId: design.subProductId || undefined,
      subProductName: (design as any).subProduct?.name,
      categoryName: (design as any).product?.name,
    };

    setCurrentDesignId(design.id);
    setCurrentDesignName(design.name);

    resetHistory({
      pages: newPages,
      guides: (design.guides as Guide[]) || [],
      product: loadedProduct,
      quantity: design.quantity,
    });

    setIsLoadDialogOpen(false);
    setIsDirty(false);
    toast({
      title: "Design Loaded",
      description: `"${design.name}" is now ready for editing.`,
    });
  };

  const handleSubmitToContest = async () => {
    if (!contestId) return;
    setIsSubmitting(true);
    try {
      let thumbnailUrl: string | null = null;
      try {
        thumbnailUrl = await generateAndUploadThumbnail();
      } catch (e) {
        console.error("Failed to generate thumbnail for contest submission:", e);
      }

      const designData = {
        productSlug: product.id,
        elements: currentElements,
        guides, quantity: quantity,
        width: Math.round(product.width * PX_TO_MM),
        height: Math.round(product.height * PX_TO_MM),
        background: currentBackground,
        thumbnailUrl,
      };
      const result = await submitContestEntry(Number(contestId), designData, currentDesignId);
      if (result.success && result.designId) {
        setCurrentDesignId(result.designId);
      }
      toast({ title: 'Submission Successful!' });
    } catch (error) {
      toast({ variant: 'destructive', title: 'Submission Failed' });
    } finally {
      setIsSubmitting(false);
    }
  }

  const handleSetSpecialFinish = (active: boolean, foil?: FoilType | null) => {
    if (selectedElementIds.length !== 1) return;
    const selectedId = selectedElementIds[0];
    const props = active ? { spotUv: true, foilId: foil?.id } : { spotUv: false, foilId: undefined };

    const applyRecursive = (el: DesignElement): DesignElement => {
      const updated = { ...el, ...props };
      if (updated.type === 'group' && updated.children) {
        updated.children = updated.children.map(applyRecursive);
      }
      return updated;
    };

    setIsDirty(true);
    setState(prev => {
      if (!prev) return prev;
      
      const recursiveUpdateWithChildren = (els: DesignElement[], targetId: string): DesignElement[] => {
        return els.map(el => {
          if (el.id === targetId) return applyRecursive(el);
          if (el.type === 'group' && el.children) {
            const newChildren = recursiveUpdateWithChildren(el.children, targetId);
            if (newChildren !== el.children) return { ...el, children: newChildren };
          }
          return el;
        });
      };

      const currentElementsForPage = prev.pages[currentPage]?.elements || [];
      const newPageElements = recursiveUpdateWithChildren(currentElementsForPage, selectedId);
      const newPages = [...prev.pages];
      newPages[currentPage] = { ...newPages[currentPage], elements: newPageElements };
      return { ...prev, pages: newPages };
    });
  };

  const handleDuplicateElement = () => {
    const selecteds = selectedElementIdsRef.current.map(id => findElementRecursive(currentElementsRef.current, id)).filter((el): el is DesignElement => !!el);
    if (selecteds.length === 0) return;
    
    const duplicateRecursive = (element: DesignElement): DesignElement => {
      const newEl = { ...element, id: crypto.randomUUID(), x: element.x + 10, y: element.y + 10, locked: false, visible: true };
      if (newEl.type === 'group' && newEl.children) {
        newEl.children = newEl.children.map(child => duplicateRecursive(child));
      }
      return newEl;
    }

    const newElementsToPush = selecteds.map(element => duplicateRecursive(element));
    
    setIsDirty(true);
    setState(prev => {
      if (!prev) return prev;
      const currentElementsForPage = prev.pages[currentPage]?.elements || [];
      const newPages = [...prev.pages];
      newPages[currentPage] = { 
        ...newPages[currentPage], 
        elements: [...currentElementsForPage, ...newElementsToPush] 
      };
      return { ...prev, pages: newPages };
    });
    
    setSelectedElementIds(newElementsToPush.map(el => el.id));
  };

  const handleDeleteElement = () => {
    const idsToDelete = selectedElementIdsRef.current;
    if (idsToDelete.length === 0) return;
    
    const recursiveDelete = (els: DesignElement[], targetIds: string[]): DesignElement[] => {
      const filtered = els.filter(el => !targetIds.includes(el.id));
      return filtered.map(el => {
        if (el.type === 'group' && el.children) {
          return { ...el, children: recursiveDelete(el.children, targetIds) };
        }
        return el;
      });
    };

    beginTransaction();
    const newElements = recursiveDelete(currentElementsRef.current, idsToDelete);
    updatePage(currentPageRef.current, { elements: newElements });
    setSelectedElementIds([]);
    endTransaction();
  };

  const handleDuplicateLayer = (id: string) => {
    const duplicateRecursive = (element: DesignElement): DesignElement => {
      const newEl = { ...element, id: crypto.randomUUID(), x: element.x + 10, y: element.y + 10, locked: false, visible: true };
      if (newEl.type === 'group' && newEl.children) {
        newEl.children = newEl.children.map(child => duplicateRecursive(child));
      }
      return newEl;
    }

    setIsDirty(true);
    setState(prev => {
      if (!prev) return prev;
      const currentElementsForPage = prev.pages[currentPage]?.elements || [];
      const elementToDuplicate = findElementRecursive(currentElementsForPage, id);
      if (!elementToDuplicate) return prev;

      const newElement = duplicateRecursive(elementToDuplicate);
      const topLevelIndex = currentElementsForPage.findIndex(el => el.id === id || (el.children && findElementRecursive(el.children, id)));
      
      const newElements = [...currentElementsForPage];
      if (topLevelIndex !== -1) {
        newElements.splice(topLevelIndex + 1, 0, newElement);
      } else {
        newElements.push(newElement);
      }

      const newPages = [...prev.pages];
      newPages[currentPage] = { ...newPages[currentPage], elements: newElements };
      setSelectedElementIds([newElement.id]);
      return { ...prev, pages: newPages };
    });
  };


  const handleDeleteLayer = (id: string) => {
    const recursiveDelete = (els: DesignElement[], idToRemove: string): DesignElement[] => {
      const filtered = els.filter(el => el.id !== idToRemove);
      return filtered.map(el => {
        if (el.type === 'group' && el.children) {
          return { ...el, children: recursiveDelete(el.children, idToRemove) };
        }
        return el;
      });
    };
    updatePage(currentPage, { elements: recursiveDelete(currentElements, id) });
    if (selectedElementIds.includes(id)) {
      setSelectedElementIds(ids => ids.filter(selectedId => selectedId !== id));
    }
  };

  const handleAlign = (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!selectedElement) return;
    const el = selectedElement;
    let newX = el.x;
    let newY = el.y;
    if (alignment === 'left') newX = 0;
    if (alignment === 'center') newX = (product.width - (el.width || 0)) / 2;
    if (alignment === 'right') newX = product.width - (el.width || 0);
    if (alignment === 'top') newY = 0;
    if (alignment === 'middle') newY = (product.height - (el.height || 0)) / 2;
    if (alignment === 'bottom') newY = product.height - (el.height || 0);
    updateElement(el.id, { x: newX, y: newY });
  };

  const handleDeleteAll = () => {
    updatePage(currentPage, { elements: [] });
    setSelectedElementIds([]);
  };

  const moveLayer = (direction: 'front' | 'back' | 'forward' | 'backward') => {
    if (selectedElementIds.length !== 1) return;
    const selectedId = selectedElementIds[0];
    let newElements = [...currentElements];
    const currentIndex = newElements.findIndex(el => el.id === selectedId);
    if (currentIndex === -1) return;
    const [element] = newElements.splice(currentIndex, 1);
    if (direction === 'front') newElements.push(element);
    else if (direction === 'back') newElements.unshift(element);
    else if (direction === 'forward') newElements.splice(Math.min(newElements.length, currentIndex + 1), 0, element);
    else if (direction === 'backward') newElements.splice(Math.max(0, currentIndex - 1), 0, element);
    updatePage(currentPage, { elements: newElements });
  };

  const handleGroup = () => {
    if (selectedElements.length < 2) return;
    const minX = Math.min(...selectedElements.map(el => el.x));
    const minY = Math.min(...selectedElements.map(el => el.y));
    const maxX = Math.max(...selectedElements.map(el => el.x + el.width));
    const maxY = Math.max(...selectedElements.map(el => el.y + el.height));

    const newGroup: DesignElement = {
      id: crypto.randomUUID(), type: 'group', x: minX, y: minY, width: maxX - minX, height: maxY - minY, rotation: 0, opacity: 1, visible: true, locked: false,
      children: selectedElements.map(el => ({ ...el, x: el.x - minX, y: el.y - minY })),
      backgroundColor: 'transparent', boxShadow: 'none', borderWidth: 0, borderColor: '#000000', borderStyle: 'solid',
      borderRadius: 0, content: '', fontSize: 1, fontFamily: '', color: '', fontWeight: 'normal', fontStyle: 'normal',
      textDecoration: 'none', letterSpacing: 0, lineHeight: 1, textAlign: 'left', src: '', objectFit: 'cover',
      filterBrightness: 1, filterContrast: 1, filterSaturate: 1, filterGrayscale: 0, filterSepia: 0, filterInvert: 0,
      filterHueRotate: 0, filterBlur: 0, flipHorizontal: false, flipVertical: false, shapeType: 'rectangle', textTransform: 'none', verticalAlign: 'top',
    };
    const elementsWithoutGrouped = currentElements.filter(el => !selectedElementIds.includes(el.id));
    updatePage(currentPage, { elements: [...elementsWithoutGrouped, newGroup] });
    setSelectedElementIds([newGroup.id]);
  };

  const handleUngroup = () => {
    if (!selectedElement || selectedElement.type !== 'group' || !selectedElement.children) return;
    const ungroupedChildren = selectedElement.children.map(child => ({ ...child, x: selectedElement.x + child.x, y: selectedElement.y + child.y, rotation: selectedElement.rotation + child.rotation }));
    const elementsWithoutGroup = currentElements.filter(el => el.id !== selectedElement.id);
    updatePage(currentPage, { elements: [...elementsWithoutGroup, ...ungroupedChildren] });
    setSelectedElementIds(ungroupedChildren.map(c => c.id));
  };

  const handleToggleLayerVisibility = (id: string) => {
    const recursiveToggle = (els: DesignElement[]): DesignElement[] => {
      return els.map(el => {
        if (el.id === id) {
          return { ...el, visible: !(el.visible ?? true) };
        }
        if (el.children) {
          return { ...el, children: recursiveToggle(el.children) };
        }
        return el;
      });
    };
    updatePage(currentPage, { elements: recursiveToggle(currentElements) });
  };

  const handleToggleLayerLock = (id: string) => {
    const recursiveToggle = (els: DesignElement[]): DesignElement[] => {
      return els.map(el => {
        if (el.id === id) {
          return { ...el, locked: !el.locked };
        }
        if (el.children) {
          return { ...el, children: recursiveToggle(el.children) };
        }
        return el;
      });
    };
    updatePage(currentPage, { elements: recursiveToggle(currentElements) });
    if (selectedElementIds.includes(id)) {
      setSelectedElementIds(ids => ids.filter(selectedId => selectedId !== id));
    }
  };

  const handleClearBrushStrokes = () => {
    // Remove brush-type elements and dataURL images (created by spray/complex brush tools)
    const filtered = currentElements.filter(el =>
      el.type !== 'brush' && !(el.type === 'image' && el.src?.startsWith('data:image'))
    );
    updatePage(currentPage, { elements: filtered });
    setSelectedElementIds([]);
  };

  const isMultiSelect = selectedElements.length > 1;
  const isSingleElementSelected = selectedElements.length === 1;
  const isGroupSelected = isSingleElementSelected && selectedElement?.type === 'group';

  const handleMobilePanelOpen = (panel: string) => {
    setActiveMobilePanel(panel);
    setMobileSheetOpen(true);
    if (panel === 'brush' || panel === 'pen') {
      setActiveTool(panel as any);
    } else {
      setActiveTool('select');
    }
  }

  const renderMobilePanelContent = () => {
    switch (activeMobilePanel) {
      case 'elements': return <TextAddPanel onAddText={addTextElement} onAddGroupedElements={handleAddGroupedElements} />;
      case 'media': return <MediaPanel onImageSelect={handleAddImageFromLibrary} onAddSvgShape={handleAddSvgShape} onAddShape={handleAddShape} onEmojiSelect={handleAddEmoji} isAdmin={isAdmin} />;
      case 'qrcode': return <QrCodePanel onAddQrCode={addQrCodeElement} />;
      case 'brush': return <BrushToolPanel options={brushOptions} setOptions={setBrushOptions} onClear={handleClearBrushStrokes} />;
      case 'pen': return <PenToolPanel onFinish={() => finalizePath()} />;
      case 'properties': return (
        <div className="p-4">
          <PropertiesPanel
            element={selectedElement} onUpdate={updateElement} product={product} onProductUpdate={handleProductUpdate}
            quantity={quantity} onQuantityChange={onQuantityChange} background={currentBackground} onBackgroundChange={onBackgroundChange}
            canvasSettings={{ showRulers, setShowRulers, showGrid, setShowGrid, snapToGrid, setSnapToGrid, gridSize, setGridSize, showPrintGuidelines, setShowPrintGuidelines, bleed, setBleed, safetyMargin, setSafetyMargin }}
            croppingElementId={croppingElementId}
            setCroppingElementId={setCroppingElementId}
            isAdmin={isAdmin}
            onMoveLayer={moveLayer}
            onOpenColorPicker={(label, color, onChange, cmyk) => setColorPicker({ isOpen: true, label, color, onChange, cmyk })}
          />
        </div>
      );
      default: return null;
    }
  }

  if (!currentState) {
    return <div className="flex h-screen w-full items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  const elementToCrop = croppingElementId === 'background' 
    ? { id: 'background', type: 'image', src: currentBackground.imageSrc, crop: currentBackground.crop } as any
    : (croppingElementId ? findElementRecursive(currentElements, croppingElementId) : undefined);
  const elementToMask = maskingElementId ? findElementRecursive(currentElements, maskingElementId) : undefined;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable || target.closest('.cm-editor') !== null;

      if (isInput) {
        // Allow undo/redo in inputs but don't trigger our design shortcuts
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
          e.preventDefault();
          handleSave();
        }
        return;
      }

      // --- ESCAPE ---
      if (e.key === 'Escape') {
        e.preventDefault();
        if (croppingElementId) {
          setCroppingElementId(null);
        } else if (activeTool === 'pen') {
          finalizePath();
        } else if (pathEditingElementId) {
          setPathEditingElementId(null);
          setDraggingPoint(null);
        } else {
          setSelectedElementIds([]);
          setActiveTool('select');
        }
      }

      // --- PEN TOOL DRAWING ---
      if (activeTool === 'pen' && livePath && livePath.length > 0) {
        if (e.altKey && e.key.toLowerCase() === 'x') {
          e.preventDefault();
          setLivePath(prev => {
            if (!prev || prev.length === 0) return null;
            const newPath = prev.slice(0, -1);
            if (newPath.length === 0) {
              livePathRef.current = null;
              return null;
            }
            livePathRef.current = newPath;
            return newPath;
          });
          return;
        }
      }

      // --- PATH EDITING ---
      if (pathEditingElementId) {
        if (e.altKey && e.key.toLowerCase() === 'x') {
          e.preventDefault();
          const editingEl = findElementRecursive(currentElementsRef.current, pathEditingElementId);
          if (editingEl?.pathPoints) {
            if (editingEl.isPathClosed) {
              // If the path is closed, Alt+x "un-closes" it (removes the closing segment)
              updateElement(pathEditingElementId, { isPathClosed: false, fillType: 'none' });
            } else if (editingEl.pathPoints.length > 2) {
              // If the path is open, remove the last point
              const newPoints = editingEl.pathPoints.slice(0, -1);
              updateElement(pathEditingElementId, { pathPoints: newPoints });
            }
          }
          return;
        }
      }

      // --- TOOLS ---
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key.toLowerCase() === 'p') { 
          e.preventDefault(); 
          if (activeTool === 'pen') {
            finalizePath();
          } else { 
            setActiveTool('pen'); 
            setActiveLeftPanel('pen');
            setLeftOpen(false); 
          } 
        }
        if (e.key.toLowerCase() === 't') { 
            e.preventDefault(); 
            setActiveLeftPanel('elements');
            setLeftOpen(true);
            setActiveTool('select');
        }
        if (e.key.toLowerCase() === 'a') { 
            e.preventDefault(); 
            setActiveLeftPanel('ai');
            setLeftOpen(true);
            setActiveTool('select');
        }
        if (e.key.toLowerCase() === 'd') { 
            e.preventDefault(); 
            setActiveLeftPanel('brush');
            setActiveTool('brush');
            setLeftOpen(true);
        }
        if (e.key.toLowerCase() === 'q') { 
            e.preventDefault(); 
            setActiveLeftPanel('qrcode');
            setLeftOpen(true);
            setActiveTool('select');
        }
      }

      // --- HELP ---
      if (e.key === 'F1') {
        e.preventDefault();
        setIsHelpOpen(true);
      }

      // --- EDIT & CLIPBOARD ---
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'a') { 
            e.preventDefault(); 
            setSelectedElementIds(currentElementsRef.current.map(el => el.id)); 
        }
        if (e.key === 'd') { 
            e.preventDefault(); 
            handleDuplicateElement(); 
        }
        if (e.key === 'c') {
            const selecteds = selectedElementIdsRef.current.map(id => findElementRecursive(currentElementsRef.current, id)).filter((el): el is DesignElement => !!el);
            if (selecteds.length > 0) {
                e.preventDefault();
                clipboardRef.current = JSON.parse(JSON.stringify(selecteds));
                toast({ title: 'Copied to clipboard' });
            }
        }
        if (e.key === 'x') {
            const selecteds = selectedElementIdsRef.current.map(id => findElementRecursive(currentElementsRef.current, id)).filter((el): el is DesignElement => !!el);
            if (selecteds.length > 0) {
                e.preventDefault();
                clipboardRef.current = JSON.parse(JSON.stringify(selecteds));
                handleDeleteElement();
                toast({ title: 'Cut to clipboard' });
            }
        }
        if (e.key === 'v') {
            if (clipboardRef.current.length > 0) {
                e.preventDefault();
                const newElements = clipboardRef.current.map(el => ({
                    ...el,
                    id: crypto.randomUUID(),
                    x: el.x + 20,
                    y: el.y + 20
                }));
                updatePage(currentPageRef.current, { elements: [...currentElementsRef.current, ...newElements] });
                setSelectedElementIds(newElements.map(el => el.id));
                toast({ title: `Pasted ${newElements.length} elements` });
            }
        }
      }

      // --- LAYERS & ARRANGE ---
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'g') {
          e.preventDefault();
          if (e.shiftKey) handleUngroup();
          else handleGroup();
        }
        if (e.key === '[') { e.preventDefault(); moveLayer(e.shiftKey ? 'back' : 'backward'); }
        if (e.key === ']') { e.preventDefault(); moveLayer(e.shiftKey ? 'front' : 'forward'); }
        if (e.key === '\\') { e.preventDefault(); setRightOpen(!rightOpen); }
        if (e.ctrlKey || e.metaKey) {
            if (e.altKey && e.key.toLowerCase() === 'm') {
                e.preventDefault();
                if (selectedElement) setMaskingElementId(selectedElement.id);
            }
        }
      }

      // --- DELETE ---
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!isInput && selectedElementIds.length > 0) {
          e.preventDefault();
          handleDeleteElement();
        }
      }

      // --- FILE ---
      if ((e.ctrlKey || e.metaKey)) {
        if (e.key === 's') { e.preventDefault(); handleSave(); }
        if (e.shiftKey && e.key.toLowerCase() === 'p') { e.preventDefault(); handlePreview(); }
      }

      // --- HISTORY ---
      if ((e.ctrlKey || e.metaKey)) {
        if (e.key === 'z') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        }
        if (e.key === 'y') { e.preventDefault(); redo(); }
      }

      // --- VIEW (Zoom) ---
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') { e.preventDefault(); handleZoomIn(); }
        if (e.key === '-' || e.key === '_') { e.preventDefault(); handleZoomOut(); }
        if (e.key === '0') { e.preventDefault(); resetView(); }
      }

      // --- NAVIGATION (Layers) ---
      if (e.key === 'Tab') {
          if (!isInput && currentElements.length > 0) {
              e.preventDefault();
              const currentIndex = selectedElementIds.length === 1 
                ? currentElements.findIndex(el => el.id === selectedElementIds[0])
                : -1;
              const nextIndex = (currentIndex + 1) % currentElements.length;
              setSelectedElementIds([currentElements[nextIndex].id]);
          }
      }

      // --- MOVEMENT ---
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        if (!isInput && selectedElements.length > 0) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          beginTransaction();
          selectedElements.forEach(el => {
            let dx = 0, dy = 0;
            if (e.key === 'ArrowLeft') dx = -step;
            if (e.key === 'ArrowRight') dx = step;
            if (e.key === 'ArrowUp') dy = -step;
            if (e.key === 'ArrowDown') dy = step;
            updateElement(el.id, { x: el.x + dx, y: el.y + dy });
          });
          endTransaction();
        }
      }

      // --- PANNING ---
      if (e.key === ' ' && !e.repeat && !isInput) {
        e.preventDefault();
        setIsSpacePressed(true);
        if (mainCanvasRef.current) {
          mainCanvasRef.current.style.cursor = 'grab';
        }
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        setIsSpacePressed(false);
        if (mainCanvasRef.current && !isPanning.current) {
          mainCanvasRef.current.style.cursor = '';
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [undo, redo, activeTool, finalizePath, croppingElementId, setLeftOpen, handleSave, handleDeleteElement, handleDuplicateElement, moveLayer]);

  return (
    <>
      <div className="grid grid-rows-[auto_1fr] h-screen w-full bg-background print:hidden">
        <EditorHeader
          product={product}
          currentDesignName={currentDesignName}
          currentDesignId={currentDesignId}
          verificationId={verificationId}
          contestId={contestId}
          undo={undo}
          redo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
          currentElements={currentElements}
          selectedElementIds={selectedElementIds}
          selectedElement={selectedElement}
          selectedElements={selectedElements}
          handleSelectElement={handleSelectElement}
          handleToggleLayerVisibility={handleToggleLayerVisibility}
          handleToggleLayerLock={handleToggleLayerLock}
          handleDuplicateLayer={handleDuplicateLayer}
          handleDeleteLayer={handleDeleteLayer}
          handleDeleteAll={handleDeleteAll}
          handleDuplicateElement={handleDuplicateElement}
          handleDeleteElement={handleDeleteElement}
          handleGroup={handleGroup}
          handleUngroup={handleUngroup}
          moveLayer={moveLayer}
          handleAlign={handleAlign}
          updateElement={updateElement}
          isSingleElementSelected={isSingleElementSelected}
          showRulers={showRulers}
          setShowRulers={setShowRulers}
          showGrid={showGrid}
          setShowGrid={setShowGrid}
          showPrintGuidelines={showPrintGuidelines}
          setShowPrintGuidelines={setShowPrintGuidelines}
          snapToGrid={snapToGrid}
          setSnapToGrid={setSnapToGrid}
          setIsLoadDialogOpen={setIsLoadDialogOpen}
          handleSave={handleSave}
          handlePreview={handlePreview}
          handleDownload={handleDownload}
          handleOrder={handleOrder}
          handleSubmitToContest={handleSubmitToContest}
          isAdmin={isAdmin}
          isDownloadingPdf={isDownloadingPdf}
          isOrdering={isOrdering}
          isSaving={isSaving}
          isSubmitting={isSubmitting}
          confirmNavigation={confirmNavigation}
          onRotateCanvas={handleRotateCanvas}
          currentPage={currentPage}
          totalPages={totalPages}
          setCurrentPage={setCurrentPage}
          isReadonly={isReadonly}
        />

        <div className="flex flex-col overflow-hidden relative">
          {isReadonly && (
            <div className="bg-amber-500 text-slate-950 font-extrabold text-xs px-4 py-2 flex items-center justify-center gap-2 shadow-md z-40">
              <Lock className="w-4 h-4 shrink-0" />
              <span>View Only Mode: This design is locked because the associated order is currently in active production. Editing and saving are disabled.</span>
            </div>
          )}
          <div className="flex flex-1 overflow-hidden relative">
            <EditorSidebarLeft
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            activePanel={activeLeftPanel}
            setActivePanel={setActiveLeftPanel}
            isAdmin={isAdmin}
            onAddImage={handleAddImageFromLibrary}
            onAddImageNoMask={handleAddImageNoMask}
            onAddSvgShape={handleAddSvgShape}
            onAddShape={handleAddShape}
            onAddEmoji={handleAddEmoji}
            onAddText={addTextElement}
            onAddGroupedElements={handleAddGroupedElements}
            onAddQrCode={addQrCodeElement}
            onAddAIElements={(els) => {
              const mergedElements = [...currentElements];
              els.forEach(newEl => {
                const index = mergedElements.findIndex(el => el.id === newEl.id);
                if (index !== -1) {
                  mergedElements[index] = newEl;
                } else {
                  mergedElements.push(newEl);
                }
              });
              updatePage(currentPage, { elements: mergedElements });
            }}
            brushOptions={brushOptions}
            setBrushOptions={setBrushOptions}
            onClearBrush={handleClearBrushStrokes}
            finalizePath={finalizePath}
            onOpenColorPicker={(label, color, onChange, cmyk) => setColorPicker({ isOpen: true, label, color, onChange, cmyk })}
            product={product}
            canvasWidth={product.width}
            canvasHeight={product.height}
            currentElements={currentElements}
          />
          <SidebarRail side="left" />

          <SidebarInset className="min-h-0 flex-1 p-0 m-0 lg:pb-0" style={{ paddingBottom: isMobile ? '80px' : '0' }}>
            <div
              ref={mainCanvasRef}
              className="flex-1 overflow-hidden p-0 relative"
              style={{ cursor: isSpacePressed ? 'grab' : (activeTool === 'pen' || pathEditingElementId) ? PEN_CURSOR : (activeTool === 'brush' || activeTool === 'eraser' ? 'crosshair' : 'default'), backgroundColor: 'hsl(var(--muted))' }}
              onWheel={handleWheel} onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}
            >


              {selectedElements.length > 0 &&
                <ElementToolbar
                  selectedElements={selectedElements}
                  viewState={viewState}
                  onDuplicate={handleDuplicateElement}
                  onDelete={handleDeleteElement}
                  spotUvAllowed={spotUvAllowed}
                  availableFoils={availableFoils}
                  onSetSpecialFinish={handleSetSpecialFinish}
                  showRulers={showRulers}
                  safetyMargin={safetyMargin}
                />}
              <DesignCanvas
                product={product} elements={currentElements} selectedElementIds={selectedElementIds} onSelectElement={handleSelectElement} onUpdateElement={updateElement} background={currentBackground}
                showRulers={showRulers} showGrid={showGrid} gridSize={gridSize} guides={guides} smartGuides={activeSmartGuides}
                onAddGuide={addGuide} onUpdateGuide={updateGuide} onRemoveGuide={removeGuide} onSmartGuidesChange={setActiveSmartGuides}
                showPrintGuidelines={showPrintGuidelines} bleed={bleed} safetyMargin={safetyMargin} viewState={viewState}
                unit={canvasUnit}
                onInteractionStart={beginTransaction} onInteractionEnd={endTransaction}
                livePencilPath={livePencilPath}
                liveEraserPath={liveEraserPath}
                eraserOptions={eraserOptions}
                livePath={livePath}
                mousePos={mousePos}
                activeTool={activeTool}
                croppingElementId={croppingElementId}
                setCroppingElementId={setCroppingElementId}
                editingTextId={editingTextId}
                setEditingId={setEditingTextId}
                pathEditingElement={pathEditingElementId ? findElementRecursive(currentElements, pathEditingElementId) ?? null : null}
              />
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-2 max-w-[92vw]">
                {totalPages >= 1 && (
                  <div className="flex items-center gap-1 rounded-xl bg-card/95 backdrop-blur-md p-1 shadow-lg border border-border/60 overflow-x-auto max-w-[65vw]">
                    {Array.from({ length: totalPages }).map((_, idx) => (
                      <Button
                        key={idx}
                        variant={currentPage === idx ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setCurrentPage(idx)}
                        className={cn(
                          "h-8 px-3 text-xs font-bold rounded-lg transition-all shrink-0",
                          currentPage === idx 
                            ? "bg-primary text-primary-foreground shadow-xs" 
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {totalPages === 2 ? `Page ${idx + 1} (${idx === 0 ? 'Front' : 'Back'})` : `Page ${idx + 1}`}
                      </Button>
                    ))}
                  </div>
                )}
                <div className="hidden lg:flex items-center gap-1 rounded-xl bg-card/95 backdrop-blur-md p-1 shadow-lg border border-border/60">
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={handleZoomOut}><ZoomOut className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" className="h-8 text-xs w-16 font-semibold rounded-lg" onClick={resetView}>{Math.round(viewState.zoom * 100)}%</Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={handleZoomIn}><ZoomIn className="h-4 w-4" /></Button>
                </div>
              </div>
            </div>

            {/* Right Floating Properties Panel */}
            <div className={cn(
              "absolute right-4 top-4 bottom-4 w-[340px] z-[40] transition-all duration-500 cubic-bezier(0.4, 0, 0.2, 1) hidden lg:block",
              rightOpen ? "translate-x-0 opacity-100" : "translate-x-[calc(100%+32px)] opacity-0 pointer-events-none"
            )}>
              <div className="h-full bg-card border border-border/60 rounded-[1.25rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.25)] overflow-hidden flex flex-col">
                <ScrollArea className="flex-1">
                  <div className="p-1.5">
                    <PropertiesPanel
                      element={selectedElement} onUpdate={updateElement} product={product} onProductUpdate={handleProductUpdate}
                      quantity={quantity} onQuantityChange={onQuantityChange} background={currentBackground} onBackgroundChange={onBackgroundChange}
                      canvasSettings={{ showRulers, setShowRulers, showGrid, setShowGrid, snapToGrid, setSnapToGrid, gridSize, setGridSize, showPrintGuidelines, setShowPrintGuidelines, bleed, setBleed, safetyMargin, setSafetyMargin, unit: canvasUnit, setUnit: setCanvasUnit }}
                      croppingElementId={croppingElementId}
                      setCroppingElementId={setCroppingElementId}
                      maskingElementId={maskingElementId}
                      setMaskingElementId={setMaskingElementId}
                      isAdmin={isAdmin}
                      onMoveLayer={moveLayer}
                      onOpenColorPicker={(label, color, onChange, cmyk) => setColorPicker({ isOpen: true, label, color, onChange, cmyk })}
                      activeTool={activeTool} setActiveTool={setActiveTool}
                      eraserOptions={eraserOptions} setEraserOptions={setEraserOptions}
                      design={initialDesign}
                    />
                  </div>
                </ScrollArea>
              </div>
            </div>

            {/* Sidebar Toggle Button (Floating) */}
            <div className={cn(
              "absolute top-1/2 -translate-y-1/2 z-[70] transition-all duration-500 cubic-bezier(0.4, 0, 0.2, 1) hidden lg:block",
              rightOpen ? "right-[336px]" : "right-4"
            )}>
              <Button
                variant="secondary"
                size="icon"
                className={cn(
                  "h-10 w-10 rounded-full shadow-2xl border border-white/10 bg-zinc-950/90 text-white backdrop-blur-md hover:bg-black transition-all group",
                  !rightOpen && "animate-pulse shadow-primary/20"
                )}
                onClick={() => setRightOpen(!rightOpen)}
              >
                {rightOpen ? <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" /> : <ChevronLeft className="w-5 h-5 group-hover:-translate-x-0.5 transition-transform" />}
              </Button>
            </div>
          </SidebarInset>

          {isMobile && (
            <div className="lg:hidden">
              <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
                <SheetContent side="bottom" className="h-[70vh] flex flex-col p-0">
                  <SheetHeader className="p-4 border-b">
                    <SheetTitle className="capitalize">{activeMobilePanel} Panel</SheetTitle>
                  </SheetHeader>
                  <ScrollArea className="flex-1">
                    {renderMobilePanelContent()}
                  </ScrollArea>
                </SheetContent>
              </Sheet>

              <footer className="fixed bottom-0 left-0 right-0 z-10 bg-card border-t p-2">
                <ScrollArea className="w-full">
                  <div className="flex gap-1 justify-center px-4">
                    <Button
                      variant={activeMobilePanel === 'properties' ? 'selected' : 'ghost'}
                      size="sm"
                      className="flex flex-col h-auto p-2 gap-1"
                      disabled={!selectedElement}
                      onClick={() => handleMobilePanelOpen('properties')}
                    >
                      <SlidersHorizontal className="h-6 w-6" />
                      <span className="text-[10px] font-bold tracking-tight">Properties</span>
                    </Button>
                  </div>
                </ScrollArea>
              </footer>
            </div>
          )}
        </div>
      </div>
    </div>
    <LoadDesignDialog isOpen={isLoadDialogOpen} onOpenChange={setIsLoadDialogOpen} onLoad={handleLoadDesign} />
      
      <Sheet open={isHelpOpen} onOpenChange={setIsHelpOpen}>
          <SheetContent side="right" className="w-[400px] sm:w-[540px] overflow-y-auto">
              <SheetHeader className="mb-6">
                  <SheetTitle className="text-2xl font-bold flex items-center gap-2">
                      <AmazoprintLogo className="h-6 w-auto" /> Keyboard Shortcuts
                  </SheetTitle>
              </SheetHeader>
              <div className="space-y-8 pr-4">
                  <ShortcutSection title="🎨 Tools" shortcuts={[
                      { key: 'P', desc: 'Pen Tool' },
                      { key: 'T', desc: 'Text Tool' },
                      { key: 'A', desc: 'AI Tool' },
                      { key: 'D', desc: 'Draw Tool' },
                      { key: 'Q', desc: 'QR Tool' },
                  ]} />
                  <ShortcutSection title="📦 Layers" shortcuts={[
                      { key: 'Ctrl + G', desc: 'Group Elements' },
                      { key: 'Ctrl + Shift + G', desc: 'Ungroup Elements' },
                      { key: 'Delete', desc: 'Delete Selection' },
                      { key: 'Ctrl + Alt + M', desc: 'Mask Layer' },
                  ]} />
                  <ShortcutSection title="✂️ Edit" shortcuts={[
                      { key: 'Ctrl + X', desc: 'Cut' },
                      { key: 'Ctrl + C', desc: 'Copy' },
                      { key: 'Ctrl + V', desc: 'Paste' },
                      { key: 'Ctrl + A', desc: 'Select All' },
                      { key: 'Ctrl + D', desc: 'Duplicate' },
                  ]} />
                  <ShortcutSection title="💾 File" shortcuts={[
                      { key: 'Ctrl + S', desc: 'Save Design' },
                      { key: 'Ctrl + Shift + P', desc: 'Preview' },
                  ]} />
                  <ShortcutSection title="🔄 History" shortcuts={[
                      { key: 'Ctrl + Z', desc: 'Undo' },
                      { key: 'Ctrl + Shift + Z', desc: 'Redo' },
                  ]} />
                  <ShortcutSection title="🔍 View" shortcuts={[
                      { key: 'Ctrl + +', desc: 'Zoom In' },
                      { key: 'Ctrl + -', desc: 'Zoom Out' },
                      { key: 'Ctrl + 0', desc: 'Reset Zoom' },
                  ]} />
                  <ShortcutSection title="🧭 Navigation" shortcuts={[
                      { key: 'Tab', desc: 'Next Element' },
                      { key: 'Ctrl + \\', desc: 'Toggle Panels' },
                      { key: 'F1', desc: 'Open Help' },
                  ]} />
                  <ShortcutSection title="🎯 Movement" shortcuts={[
                      { key: 'Arrows', desc: 'Move (1px)' },
                      { key: 'Shift + Arrows', desc: 'Move (10px)' },
                  ]} />
                  <ShortcutSection title="📐 Arrange" shortcuts={[
                      { key: 'Ctrl + ]', desc: 'Bring Forward' },
                      { key: 'Ctrl + [', desc: 'Send Backward' },
                      { key: 'Ctrl + Shift + ]', desc: 'Bring to Front' },
                      { key: 'Ctrl + Shift + [', desc: 'Send to Back' },
                  ]} />
              </div>
          </SheetContent>
      </Sheet>

      {elementToCrop && (
        <CropDialog
          element={elementToCrop}
          onClose={() => setCroppingElementId(null)}
          onApply={(cropData) => {
            const { processedSrc, crop, removeColor, threshold, newAspectRatio } = cropData;

            if (croppingElementId === 'background') {
              onBackgroundChange({
                ...currentBackground,
                imageSrc: processedSrc,
                crop,
              });
            } else {
              const currentElement = findElementRecursive(currentElements, elementToCrop.id);
              if (!currentElement) return;

              let newHeight = currentElement.height;
              if (newAspectRatio && isFinite(newAspectRatio) && newAspectRatio > 0) {
                newHeight = currentElement.width / newAspectRatio;
              }

              updateElement(elementToCrop.id, {
                src: processedSrc,
                crop,
                removeColor,
                colorThreshold: threshold,
                height: newHeight,
              });
            }
            setCroppingElementId(null);
          }}
        />
      )}
      
      {elementToMask && (
        <ImageMaskEditor
            isOpen={!!maskingElementId}
            onClose={() => setMaskingElementId(null)}
            element={elementToMask}
            product={product}
            onUpdate={updateElement}
        />
      )}
      
      <AnimatePresence>
        {colorPicker.isOpen && (
          <AdvancedColorPicker
            label={colorPicker.label}
            color={colorPicker.color}
            cmyk={colorPicker.cmyk}
            onChange={(newColor, newCmyk) => {
              setColorPicker(prev => ({ ...prev, color: newColor, cmyk: newCmyk }));
              colorPicker.onChange(newColor, newCmyk);
            }}
            onClose={() => setColorPicker(prev => ({ ...prev, isOpen: false }))}
          />
        )}
      </AnimatePresence>

      <Dialog open={isSaveDialogOpen} onOpenChange={setIsSaveDialogOpen}>
        <DialogContent className="sm:max-w-[425px] rounded-2xl border border-border/40 bg-card/95 backdrop-blur-xl shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-black font-headline tracking-tight">
              Name Your Design
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs font-medium">
              Please enter a name for your custom print layout to save it to your workspace.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <input
              type="text"
              placeholder="e.g. My Business Card"
              value={saveNameInput}
              onChange={(e) => setSaveNameInput(e.target.value)}
              className="w-full bg-muted/50 border border-border/50 focus:border-primary/50 focus:ring-2 focus:ring-primary/10 rounded-xl px-4 py-3 text-sm font-semibold outline-none transition-all"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSaveConfirm();
                }
              }}
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="ghost"
              onClick={() => setIsSaveDialogOpen(false)}
              className="rounded-xl font-bold text-sm"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveConfirm}
              className="bg-primary hover:bg-primary/95 text-white font-bold text-sm rounded-xl px-6 shadow-md shadow-primary/10"
            >
              Save Design
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isSaving && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/60 backdrop-blur-md text-white">
          <div className="flex flex-col items-center gap-4 bg-slate-900/90 border border-slate-800/80 p-8 rounded-3xl max-w-sm text-center shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <Loader2 className="h-10 w-10 text-indigo-500 animate-spin" />
            <h3 className="text-lg font-black tracking-tight mt-2 text-white">Saving Design</h3>
            <p className="text-slate-300 text-xs font-semibold leading-relaxed">
              We are exporting your print layout and generating high-resolution templates. Please don't close this window.
            </p>
          </div>
        </div>
      )}
      {isOrdering && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/60 backdrop-blur-md text-white">
          <div className="flex flex-col items-center gap-4 bg-slate-900/90 border border-slate-800/80 p-8 rounded-3xl max-w-sm text-center shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <Loader2 className="h-10 w-10 text-indigo-500 animate-spin" />
            <h3 className="text-lg font-black tracking-tight mt-2 text-white font-headline">Preparing Secure Checkout</h3>
            <p className="text-slate-300 text-xs font-semibold leading-relaxed">
              Saving layout modifications and securing design assets. You are being redirected to the order checkout page. This might take a few moments.
            </p>
          </div>
        </div>
      )}
    </>
  );
}

function ShortcutSection({ title, shortcuts }: { title: string, shortcuts: { key: string, desc: string }[] }) {
    return (
        <div className="space-y-3">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">{title}</h3>
            <div className="grid gap-2">
                {shortcuts.map((s, i) => (
                    <div key={i} className="flex items-center justify-between group">
                        <span className="text-sm text-foreground/80">{s.desc}</span>
                        <kbd className="pointer-events-none inline-flex h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                            {s.key}
                        </kbd>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function DesignEditor(props: DesignEditorProps) {
  return (
    <SidebarProvider defaultLeftOpen={false} defaultRightOpen={true}>
      <DesignEditorInternal {...props} />
    </SidebarProvider>
  );
}

