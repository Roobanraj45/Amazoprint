
'use server';

import { z } from 'zod';
import { db } from '@/db';
import { products, subProducts, subProductPricing } from '@/db/schema';
import { and, eq, asc, desc } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';

const productSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  slug: z.string().min(1, 'Slug is required'),
  description: z.string().optional(),
  category: z.string().optional(),
  basePrice: z.coerce.number().optional(),
  imageUrl: z.string().optional().or(z.literal('')),
  youtubeUrl: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

const deliveryTierSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Name is required'),
  estimatedTime: z.string().min(1, 'Estimated time is required'),
  amount: z.coerce.number().min(0).default(0),
  minCount: z.coerce.number().min(1).default(1),
  maxCount: z.coerce.number().min(1).default(100000),
  isActive: z.boolean().default(true),
});

const sampleFileSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Name is required'),
  fileUrl: z.string().min(1, 'File is required'),
  fileType: z.string().optional().default('PDF'),
  fileSize: z.string().optional().default(''),
});

const taxSlabSchema = z.object({
  id: z.string(),
  name: z.string().min(1, 'Tax name is required'),
  rate: z.coerce.number().min(0, 'Tax rate must be non-negative'),
  type: z.enum(['percentage', 'fixed']).optional().default('percentage'),
  isInclusive: z.boolean().optional().default(false),
  isActive: z.boolean().default(true),
});

const sizeVariantSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  name: z.string().min(1, 'Size name is required'),
  width: z.coerce.number().min(0, 'Width must be non-negative'),
  height: z.coerce.number().min(0, 'Height must be non-negative'),
  unit: z.enum(['mm', 'inch', 'ft', 'cm', 'px']).optional().default('mm'),
  priceAdjustment: z.coerce.number().optional().default(0),
  isDefault: z.boolean().optional().default(false),
  isActive: z.boolean().default(true),
});

const priceSlabSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  quantity: z.coerce.number().min(1, 'Quantity must be at least 1'),
  price: z.coerce.number().min(0, 'Price must be non-negative'),
  isActive: z.boolean().default(true),
});

const customAddonSectionItemSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  name: z.string().optional().default('Option'),
  price: z.coerce.number().optional().default(0),
  pricingType: z.enum(['per_unit', 'fixed']).optional().default('per_unit'),
  description: z.string().nullish().default(''),
  imageUrl: z.string().nullish().default(''),
  isDefault: z.boolean().nullish().default(false),
});

const customAddonSectionSchema = z.object({
  id: z.string().default(() => Math.random().toString(36).substring(2, 9)),
  title: z.string().optional().default('Add-on Section'),
  selectionType: z.enum(['single', 'multiple']).optional().default('single'),
  isRequired: z.boolean().nullish().default(false),
  items: z.array(customAddonSectionItemSchema).optional().default([]),
});

const subProductSchema = z.object({
  productId: z.coerce.number(),
  name: z.string().min(1, 'Name is required'),
  sku: z.string().optional().nullable(),
  price: z.coerce.number().optional().default(0),
  width: z.coerce.number().min(0, 'Width must be non-negative'),
  height: z.coerce.number().min(0, 'Height must be non-negative'),
  imageUrl: z.string().optional().nullable().or(z.literal('')),
  imageUrls: z.array(z.string()).optional().default([]),
  description: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  maxPages: z.preprocess((val) => (val === '' || val === null || val === undefined ? 1 : val), z.coerce.number().min(1)),
  spotUvAllowed: z.boolean().default(false),
  allowedFoils: z.array(z.coerce.number()).optional().default([]),
  allowedDieCuts: z.array(z.coerce.number()).optional().default([]),
  dieCutPrices: z.record(z.string(), z.coerce.number()).optional().default({}),
  allowedCardTextures: z.array(z.coerce.number()).optional().default([]),
  cardTexturePrices: z.record(z.string(), z.coerce.number()).optional().default({}),
  allowedCustomAddons: z.array(z.coerce.number()).optional().default([]),
  customAddonPrices: z.record(z.string(), z.coerce.number()).optional().default({}),
  customAddonSections: z.array(customAddonSectionSchema).optional().default([]),
  unitType: z.enum(['mm', 'inch', 'ft']).optional().default('mm'),
  backSideCost: z.coerce.number().optional().default(0),
  hsnCode: z.string().optional().nullable(),
  minOrderQuantity: z.preprocess((val) => (val === '' || val === null || val === undefined ? 1 : val), z.coerce.number().min(1).default(1)),
  maxOrderQuantity: z.preprocess((val) => (val === '' || val === null || val === undefined ? 100000 : val), z.coerce.number().min(1).default(100000)),
  deliveryDays: z.string().optional().nullable().default('3-5 Business Days'),
  deliveryAmount: z.coerce.number().optional().default(0),
  allowDesignerTool: z.boolean().default(true),
  allowFreelancerContest: z.boolean().default(true),
  allowFileUpload: z.boolean().default(true),
  youtubeUrl: z.string().optional().nullable(),
  sampleFiles: z.array(sampleFileSchema).optional().default([]),
  deliveryTiers: z.array(deliveryTierSchema).optional().default([]),
  taxSlabs: z.array(taxSlabSchema).optional().default([]),
  sizes: z.array(sizeVariantSchema).optional().default([]),
  attributes: z.array(z.any()).optional().default([]),
  variations: z.array(z.any()).optional().default([]),
  priceSlabs: z.array(priceSlabSchema).optional().default([]),
});

export async function getProducts() {
  return await db.query.products.findMany({
    with: {
      collection: true,
      subProducts: {
        orderBy: [asc(subProducts.createdAt)],
        with: {
          pricingRules: {
            where: eq(subProductPricing.isActive, true),
          },
        },
      },
    },
    orderBy: [asc(products.createdAt)],
  });
}

export async function getProductById(id: number) {
  return await db.query.products.findFirst({
    where: eq(products.id, id),
    with: {
      subProducts: {
        orderBy: [asc(subProducts.createdAt)],
        with: {
          pricingRules: {
            where: eq(subProductPricing.isActive, true),
          },
        },
      },
    },
  });
}

export async function getSubProductById(id: number) {
  return await db.query.subProducts.findFirst({
    where: eq(subProducts.id, id),
    with: {
      product: true,
      pricingRules: {
        where: eq(subProductPricing.isActive, true),
      },
    },
  });
}

export async function getProductBySlug(slug: string) {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug).trim();
  } catch {
    decoded = slug.trim();
  }

  let found = await db.query.products.findFirst({
    where: eq(products.slug, decoded),
    with: {
      subProducts: {
        orderBy: [asc(subProducts.createdAt)],
      },
    },
  });

  if (!found && /^\d+$/.test(decoded)) {
    found = await db.query.products.findFirst({
      where: eq(products.id, Number(decoded)),
      with: {
        subProducts: {
          orderBy: [asc(subProducts.createdAt)],
        },
      },
    });
  }

  return found;
}

export async function createProduct(data: z.infer<typeof productSchema>) {
  const validated = productSchema.parse(data);
  const result = await db.insert(products).values(validated).returning();
  revalidatePath('/admin/products');
  revalidatePath('/products');
  revalidatePath('/');
  return result[0];
}

export async function updateProduct(id: number, data: z.infer<typeof productSchema>) {
  const validated = productSchema.parse(data);
  const result = await db.update(products).set({ ...validated, updatedAt: new Date() }).where(eq(products.id, id)).returning();
  revalidatePath('/admin/products');
  revalidatePath('/products');
  revalidatePath('/');
  return result[0];
}

export async function deleteProduct(id: number) {
  await db.delete(products).where(eq(products.id, id));
  revalidatePath('/admin/products');
  revalidatePath('/products');
  revalidatePath('/');
}

export async function createSubProduct(data: z.infer<typeof subProductSchema>) {
  const validated = subProductSchema.parse(data);
  const cleanSku = validated.sku && validated.sku.trim().length > 0 ? validated.sku.trim() : null;
  const cleanImageUrl = validated.imageUrl && validated.imageUrl.trim().length > 0 ? validated.imageUrl.trim() : null;

  const result = await db.insert(subProducts).values({
    ...validated,
    sku: cleanSku,
    imageUrl: cleanImageUrl,
    price: (validated.price ?? 0).toString(),
    width: (validated.width ?? 0).toString(),
    height: (validated.height ?? 0).toString(),
    backSideCost: (validated.backSideCost ?? 0).toString(),
    deliveryAmount: (validated.deliveryAmount ?? 0).toString(),
    deliveryDays: validated.deliveryDays || '3-5 Business Days',
    deliveryTiers: validated.deliveryTiers || [],
    sampleFiles: validated.sampleFiles || [],
    taxSlabs: validated.taxSlabs || [],
    sizes: validated.sizes || [],
    attributes: validated.attributes || [],
    variations: validated.variations || [],
    priceSlabs: validated.priceSlabs || [],
    dieCutPrices: validated.dieCutPrices || {},
    cardTexturePrices: validated.cardTexturePrices || {},
    allowedCustomAddons: validated.allowedCustomAddons || [],
    customAddonPrices: validated.customAddonPrices || {},
    customAddonSections: validated.customAddonSections || [],
  }).returning();
  revalidatePath('/admin/products');
  revalidatePath('/products');
  revalidatePath('/');
  return result[0];
}

export async function updateSubProduct(id: number, data: Omit<z.infer<typeof subProductSchema>, 'productId'>) {
    const validated = subProductSchema.omit({productId: true}).parse(data);
    const cleanSku = validated.sku && validated.sku.trim().length > 0 ? validated.sku.trim() : null;
    const cleanImageUrl = validated.imageUrl && validated.imageUrl.trim().length > 0 ? validated.imageUrl.trim() : null;

    const result = await db.update(subProducts)
        .set({ 
            ...validated, 
            sku: cleanSku,
            imageUrl: cleanImageUrl,
            price: (validated.price ?? 0).toString(),
            width: (validated.width ?? 0).toString(),
            height: (validated.height ?? 0).toString(),
            backSideCost: (validated.backSideCost ?? 0).toString(),
            deliveryAmount: (validated.deliveryAmount ?? 0).toString(),
            deliveryDays: validated.deliveryDays || '3-5 Business Days',
            deliveryTiers: validated.deliveryTiers || [],
            sampleFiles: validated.sampleFiles || [],
            taxSlabs: validated.taxSlabs || [],
            sizes: validated.sizes || [],
            attributes: validated.attributes || [],
            variations: validated.variations || [],
            priceSlabs: validated.priceSlabs || [],
            dieCutPrices: validated.dieCutPrices || {},
            cardTexturePrices: validated.cardTexturePrices || {},
            allowedCustomAddons: validated.allowedCustomAddons || [],
            customAddonPrices: validated.customAddonPrices || {},
            customAddonSections: validated.customAddonSections || [],
            updatedAt: new Date() 
        })
        .where(eq(subProducts.id, id))
        .returning();
    revalidatePath('/admin/products');
    revalidatePath('/products');
    revalidatePath('/');
    return result[0];
}

export async function deleteSubProduct(id: number) {
    await db.delete(subProducts).where(eq(subProducts.id, id));
    revalidatePath('/admin/products');
    revalidatePath('/products');
    revalidatePath('/');
}
