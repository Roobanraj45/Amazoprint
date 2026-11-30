
'use server';

import { z } from 'zod';
import { db } from '@/db';
import { designs, designVerifications, contestParticipants, orders } from '@/db/schema';
import { and, eq, desc, inArray, isNotNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth';

const designSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    productSlug: z.string(),
    width: z.number(),
    height: z.number(),
    quantity: z.number(),
    elements: z.any(),
    background: z.any(),
    guides: z.any().optional(),
    productId: z.number().optional().nullable(),
    subProductId: z.number().optional().nullable(),
    customisation: z.record(z.any()).optional(),
    thumbnailUrl: z.string().optional().nullable(),
});

const updateDesignSchema = designSchema.extend({
    id: z.number(),
    verificationId: z.string().optional().nullable(),
    contestId: z.string().optional().nullable(),
});


export async function getSavedDesigns(productSlug: string) {
    const session = await getSession();
    if (!session?.sub) {
        return [];
    }

    return await db.query.designs.findMany({
        where: and(
            eq(designs.userId, session.sub),
            eq(designs.productSlug, productSlug)
        ),
        orderBy: [desc(designs.createdAt)]
    });
}

export async function saveDesign(data: z.infer<typeof designSchema>) {
    const session = await getSession();
    if (!session?.sub) {
        throw new Error('You must be logged in to save a design.');
    }

    const validated = designSchema.parse(data);

    // If admin, use the system admin ID (template user ID)
    const adminRoles = ['admin', 'super_admin', 'company_admin', 'designer'];
    const saveUserId = (session.role && adminRoles.includes(session.role))
        ? '00000000-0000-0000-0000-000000000000'
        : session.sub;

    const result = await db.insert(designs).values({
        ...validated,
        userId: saveUserId,
        productId: validated.productId,
        subProductId: validated.subProductId,
        customisation: validated.customisation || {},
    }).returning();

    revalidatePath('/design/*');
    revalidatePath('/freelancer/designs');
    return result[0];
}

export async function updateDesign(data: z.infer<typeof updateDesignSchema>) {
    const session = await getSession();
    if (!session?.sub) {
        throw new Error('You must be logged in to update a design.');
    }

    const validated = updateDesignSchema.parse(data);
    const { id, verificationId, elements, background, guides } = validated;


    const existingDesign = await db.query.designs.findFirst({
        where: eq(designs.id, id),
    });

    if (!existingDesign) {
        throw new Error('Design not found.');
    }

    // Authorization check
    let isAuthorized = false;
    // Case 1: User is the owner of the design.
    if (existingDesign.userId === session.sub) {
        isAuthorized = true;
    }

    // Case 2: User is an admin or authorized staff.
    const adminRoles = ['admin', 'super_admin', 'company_admin', 'designer', 'printer', 'accounts'];
    if (!isAuthorized && session.role && adminRoles.includes(session.role)) {
        isAuthorized = true;
    }

    // Case 3: User is a freelancer working on a verification job.
    if (!isAuthorized && session.role === 'freelancer' && verificationId) {
        const verification = await db.query.designVerifications.findFirst({
            where: and(
                eq(designVerifications.id, Number(verificationId)),
                eq(designVerifications.freelancerId, session.sub),
                eq(designVerifications.designId, id)
            )
        });
        if (verification) {
            isAuthorized = true;
        }
    }

    // Case 4: User is a freelancer working on a contest submission.
    if (!isAuthorized && session.role === 'freelancer' && contestId) {
        const participant = await db.query.contestParticipants.findFirst({
            where: and(
                eq(contestParticipants.contestId, Number(contestId)),
                eq(contestParticipants.freelancerId, session.sub),
                eq(contestParticipants.designId, id)
            )
        });
        if (participant) {
            isAuthorized = true;
        }
    }

    // Case 5: User is the assigned freelancer for this design's active verification
    if (!isAuthorized && session.role === 'freelancer') {
        const verification = await db.query.designVerifications.findFirst({
            where: and(
                eq(designVerifications.designId, id),
                eq(designVerifications.freelancerId, session.sub),
                eq(designVerifications.status, 'assigned')
            )
        });
        if (verification) {
            isAuthorized = true;
        }
    }


    if (!isAuthorized) {
        throw new Error('You are not authorized to update this design.');
    }

    const isAdmin = session.role && adminRoles.includes(session.role);
    if (!isAdmin) {
        // Check if there is an active freelancer verification assigned for this design
        const hasVerification = await db.query.designVerifications.findFirst({
            where: and(
                eq(designVerifications.designId, id),
                eq(designVerifications.status, 'assigned'),
                isNotNull(designVerifications.freelancerId)
            )
        });

        if (!hasVerification) {
            // Check if design is part of a processing/shipped/delivered order
            const activeOrder = await db.query.orders.findFirst({
                where: and(
                    eq(orders.designId, id),
                    inArray(orders.orderStatus, ['processing', 'shipped', 'delivered'])
                )
            });

            if (activeOrder) {
                throw new Error(`This design is locked because Order #${activeOrder.id} is already in production.`);
            }
        }
    }

    const result = await db.update(designs)
        .set({
            name: validated.name,
            quantity: validated.quantity,
            width: validated.width,
            height: validated.height,
            productSlug: validated.productSlug,
            elements,
            background,
            guides,
            productId: validated.productId,
            subProductId: validated.subProductId,
            customisation: validated.customisation,
            thumbnailUrl: validated.thumbnailUrl || undefined,
            updatedAt: new Date()
        })
        .where(eq(designs.id, id))
        .returning();

    revalidatePath('/design/*');
    revalidatePath('/freelancer/designs');
    if (verificationId) {
        revalidatePath(`/freelancer/verifications`);
    }
    return result[0];
}

export async function deleteDesign(id: number) {
    const session = await getSession();
    if (!session?.sub) {
        throw new Error('Authentication required.');
    }

    const design = await db.query.designs.findFirst({
        where: eq(designs.id, id)
    });

    if (!design) {
        throw new Error('Design not found.');
    }

    if (design.userId !== session.sub) {
        throw new Error('You are not authorized to delete this design.');
    }

    await db.delete(designs).where(eq(designs.id, id));

    revalidatePath('/design/*');
    revalidatePath('/freelancer/designs');
}

export async function getTemplatesForProduct(productSlug: string) {
    return await db.query.designs.findMany({
        where: eq(designs.productSlug, productSlug),
        with: {
            subProduct: {
                columns: {
                    name: true,
                }
            }
        },
        orderBy: [desc(designs.createdAt)]
    });
}

export async function getAllTemplates() {
    try {
        const allDesigns = await db.query.designs.findMany({
            with: {
                subProduct: {
                    columns: {
                        name: true,
                        id: true,
                    }
                },
                user: {
                    columns: {
                        name: true,
                    }
                }
            },
            orderBy: [desc(designs.createdAt)]
        });
        return allDesigns;
    } catch (error) {
        console.error('Error in getAllTemplates:', error);
        return [];
    }
}

export async function getDesign(id: number) {
    return await db.query.designs.findFirst({
        where: eq(designs.id, id),
        with: {
            user: {
                columns: {
                    id: true,
                    name: true,
                    email: true,
                    profileImage: true,
                }
            },
            product: {
                columns: {
                    name: true,
                }
            },
            subProduct: {
                columns: {
                    name: true,
                }
            }
        }
    });
}

export async function getMyDesigns() {
    const session = await getSession();
    if (!session?.sub) {
        return [];
    }

    return await db.query.designs.findMany({
        where: eq(designs.userId, session.sub),
        orderBy: [desc(designs.createdAt)]
    });
}

export async function getAdminAllDesigns() {
    const session = await getSession();
    const adminRoles = ['admin', 'super_admin', 'company_admin', 'designer'];
    if (!session?.sub || !adminRoles.includes(session.role)) {
        throw new Error('You are not authorized to view this page.');
    }

    const allDesigns = await db.query.designs.findMany({
        with: {
            user: {
                columns: {
                    id: true,
                    name: true,
                    email: true,
                    profileImage: true,
                }
            }
        },
        orderBy: [desc(designs.createdAt)]
    });

    return allDesigns;
}
