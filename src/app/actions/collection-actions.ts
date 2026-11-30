'use server';

import { z } from 'zod';
import { db } from '@/db';
import { productCollections, products } from '@/db/schema';
import { asc, eq, inArray, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth';

async function verifyAdmin() {
  const session = await getSession();
  const adminRoles = ['admin', 'super_admin', 'company_admin', 'designer'];
  if (!session?.sub || !adminRoles.includes(session.role)) {
    throw new Error('Unauthorized');
  }
}

const collectionSchema = z.object({
  name: z.string().trim().min(1, 'Collection name is required').max(150),
  slug: z.string().trim().min(1, 'Slug is required').max(150),
  description: z.string().optional().default(''),
  imageUrl: z.string().optional().default(''),
  displayOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export async function getPublicCollections() {
  return await db.query.productCollections.findMany({
    where: eq(productCollections.isActive, true),
    orderBy: [asc(productCollections.displayOrder), asc(productCollections.name)],
  });
}

export async function getCollectionsWithHierarchy() {
  await verifyAdmin();

  const [collections, unassignedProducts] = await Promise.all([
    db.query.productCollections.findMany({
      orderBy: [asc(productCollections.displayOrder), asc(productCollections.name)],
      with: {
        products: {
          orderBy: [asc(products.name)],
          with: {
            subProducts: true,
          },
        },
      },
    }),
    db.query.products.findMany({
      where: isNull(products.collectionId),
      orderBy: [asc(products.name)],
      with: {
        subProducts: true,
      },
    }),
  ]);

  return { collections, unassignedProducts };
}

export async function createCollection(data: z.infer<typeof collectionSchema>) {
  await verifyAdmin();
  const validated = collectionSchema.parse(data);

  const [created] = await db
    .insert(productCollections)
    .values({
      name: validated.name,
      slug: validated.slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      description: validated.description || null,
      imageUrl: validated.imageUrl || null,
      displayOrder: validated.displayOrder,
      isActive: validated.isActive,
    })
    .returning();

  revalidatePath('/admin/collections');
  revalidatePath('/admin/products');
  return { success: true, collection: created };
}

export async function updateCollection(id: number, data: z.infer<typeof collectionSchema>) {
  await verifyAdmin();
  const validated = collectionSchema.parse(data);

  const [updated] = await db
    .update(productCollections)
    .set({
      name: validated.name,
      slug: validated.slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      description: validated.description || null,
      imageUrl: validated.imageUrl || null,
      displayOrder: validated.displayOrder,
      isActive: validated.isActive,
      updatedAt: new Date(),
    })
    .where(eq(productCollections.id, id))
    .returning();

  revalidatePath('/admin/collections');
  revalidatePath('/admin/products');
  return { success: true, collection: updated };
}

export async function deleteCollection(id: number) {
  await verifyAdmin();
  await db.delete(productCollections).where(eq(productCollections.id, id));
  revalidatePath('/admin/collections');
  revalidatePath('/admin/products');
  return { success: true };
}

export async function assignProductsToCollection(
  collectionId: number | null,
  productIds: number[]
) {
  await verifyAdmin();
  if (productIds.length === 0) return { success: true };

  await db
    .update(products)
    .set({ collectionId, updatedAt: new Date() })
    .where(inArray(products.id, productIds));

  revalidatePath('/admin/collections');
  revalidatePath('/admin/products');
  return { success: true };
}
