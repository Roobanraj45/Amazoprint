import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  integer,
  numeric,
  index,
  serial,
  uniqueIndex,
  jsonb,
  bigint,
  date,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const paymentStatusEnum = pgEnum('payment_status', [
    'created',
    'authorized',
    'captured',
    'failed',
    'refunded'
]);

export const paymentProviderEnum = pgEnum('payment_provider', [
    'razorpay',
    'stripe',
    'paypal',
    'dummy'
]);

export const printerStatusEnum = pgEnum('printer_status', ['pending', 'approved', 'rejected']);

export const printerInvoiceStatusEnum = pgEnum('printer_invoice_status', ['pending', 'approved', 'paid', 'rejected']);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  username: varchar('username', { length: 50 }).unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: varchar('role', { length: 20, enum: ['user', 'freelancer'] }).notNull(),
  phone: varchar('phone', { length: 20 }),
  phoneVerified: boolean('phone_verified').default(false).notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  emailVerificationToken: text('email_verification_token'),
  emailVerificationExpires: timestamp('email_verification_expires'),
  gstNumber: varchar('gst_number', { length: 15 }),
  profileImage: text('profile_image'),
  isActive: boolean('is_active').default(true),
  approvalStatus: varchar('approval_status', { length: 20, enum: ['pending', 'approved', 'rejected'] }).default('approved').notNull(),
  acceptTermsConditions: boolean('accept_terms_conditions').default(false).notNull(),
  acceptPrivacyPolicy: boolean('accept_privacy_policy').default(false).notNull(),
  acceptedPoliciesAt: timestamp('accepted_policies_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  
  // Freelancer specific fields
  skills: text('skills').array(),
  experienceYears: integer('experience_years'),
  hourlyRate: numeric('hourly_rate', { precision: 10, scale: 2 }),
  portfolioUrl: text('portfolio_url'),
  bio: text('bio'),
  availabilityStatus: varchar('availability_status', { length: 20, enum: ['available', 'busy', 'offline'] }),
  accountType: varchar('account_type', { length: 30, enum: ['individual', 'agency'] }),
  businessRegistrationStatus: varchar('business_registration_status', { length: 100 }),
  sampleDesigns: text('sample_designs').array(),
}, (table) => {
  return {
    emailIdx: index('idx_users_email').on(table.email),
    usernameIdx: index('idx_users_username').on(table.username),
    phoneIdx: index('idx_users_phone').on(table.phone),
    roleIdx: index('idx_users_role').on(table.role),
    activeIdx: index('idx_users_active').on(table.isActive),
    approvalStatusIdx: index('idx_users_approval_status').on(table.approvalStatus),
    availabilityIdx: index('idx_users_availability').on(table.availabilityStatus),
    skillsIdx: index('idx_users_skills').on(table.skills),
    hourlyRateIdx: index('idx_users_hourly_rate').on(table.hourlyRate),
    createdAtIdx: index('idx_users_created_at').on(table.createdAt),
    roleActiveIdx: index('idx_users_role_active').on(table.role, table.isActive),
  };
});

export const otpVerifications = pgTable('otp_verifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  target: varchar('target', { length: 255 }).notNull(),
  channel: varchar('channel', { length: 20, enum: ['phone', 'email'] }).notNull(),
  otpHash: text('otp_hash').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  attempts: integer('attempts').default(0).notNull(),
  verified: boolean('verified').default(false).notNull(),
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
  return {
    targetChannelIdx: index('idx_otp_target_channel').on(table.target, table.channel),
    expiresAtIdx: index('idx_otp_expires_at').on(table.expiresAt),
  };
});

export const admins = pgTable('admins', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: varchar('role', { length: 50, enum: ['super_admin', 'company_admin', 'designer', 'accounts', 'printer', 'admin'] }).notNull(),
  isActive: boolean('is_active').default(true),
  lastLogin: timestamp('last_login'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    emailIdx: index('idx_admins_email').on(table.email),
    roleIdx: index('idx_admins_role').on(table.role),
    activeIdx: index('idx_admins_active').on(table.isActive),
  };
});

export const printPressUsers = pgTable('print_press_users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: varchar('username', { length: 50 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: varchar('full_name', { length: 150 }).notNull(),
  phone: varchar('phone', { length: 20 }),
  companyName: varchar('company_name', { length: 150 }),
  address: text('address'),
  city: varchar('city', { length: 100 }),
  state: varchar('state', { length: 100 }),
  postalCode: varchar('postal_code', { length: 20 }),
  country: varchar('country', { length: 100 }).default('India'),
  gstNumber: varchar('gst_number', { length: 20 }),
  gstVerified: boolean('gst_verified').default(false).notNull(),
  sameAsBusinessAddress: boolean('same_as_business_address').default(true).notNull(),
  pickupAddress: text('pickup_address'),
  pickupCity: varchar('pickup_city', { length: 100 }),
  pickupState: varchar('pickup_state', { length: 100 }),
  pickupPostalCode: varchar('pickup_postal_code', { length: 20 }),
  pickupContactPerson: varchar('pickup_contact_person', { length: 150 }),
  pickupPhone: varchar('pickup_phone', { length: 20 }),
  printingUnitAreaSqFt: integer('printing_unit_area_sq_ft'),
  totalEmployees: integer('total_employees'),
  availableMachinery: text('available_machinery').array(),
  otherMachinery: text('other_machinery'),
  dailyOrderCapacity: varchar('daily_order_capacity', { length: 100 }),
  approxDailyProduction: varchar('approx_daily_production', { length: 100 }),
  workDescription: text('work_description'),
  shopImages: text('shop_images').array(),
  acceptPrivacyPolicy: boolean('accept_privacy_policy').default(false),
  acceptTermsConditions: boolean('accept_terms_conditions').default(false),
  acceptedPoliciesAt: timestamp('accepted_policies_at'),
  status: printerStatusEnum('status').default('pending'),
  isActive: boolean('is_active').default(true),
  isApproved: boolean('is_approved').default(false),
  emailVerified: boolean('email_verified').default(false),
  emailVerificationToken: text('email_verification_token'),
  passwordResetToken: text('password_reset_token'),
  passwordResetExpires: timestamp('password_reset_expires'),
  lastLogin: timestamp('last_login'),
  loginAttempts: integer('login_attempts').default(0),
  lockedUntil: timestamp('locked_until'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    emailIdx: index('idx_print_press_users_email').on(table.email),
    usernameIdx: index('idx_print_press_users_username').on(table.username),
    activeIdx: index('idx_print_press_users_active').on(table.isActive),
    statusIdx: index('idx_print_press_users_status').on(table.status),
    emailVerifiedIdx: index('idx_print_press_users_email_verified').on(table.emailVerified),
  };
});

export const printPressUsersRelations = relations(printPressUsers, ({ many }) => ({
  assignedOrders: many(orders),
  designProposals: many(newDesignOptions),
  priceLists: many(printPriceLists),
  invoices: many(printerInvoices),
  bankDetails: many(bankDetails),
  printerPayments: many(printerPayments),
  directSellingProducts: many(directSellingProducts),
}));


export const productCollections = pgTable('product_collections', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  slug: varchar('slug', { length: 150 }).notNull().unique(),
  description: text('description'),
  imageUrl: text('image_url'),
  displayOrder: integer('display_order').default(0),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    slugIdx: index('idx_product_collections_slug').on(table.slug),
    activeIdx: index('idx_product_collections_active').on(table.isActive),
  };
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  collectionId: integer('collection_id').references(() => productCollections.id, { onDelete: 'set null' }),
  name: varchar('name', { length: 150 }).notNull(),
  slug: varchar('slug', { length: 150 }).notNull().unique(),
  description: text('description'),
  category: varchar('category', { length: 100 }),
  basePrice: numeric('base_price', { precision: 10, scale: 2 }).default('0.00'),
  imageUrl: text('image_url'),
  youtubeUrl: text('youtube_url'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    collectionIdx: index('idx_products_collection_id').on(table.collectionId),
    slugIdx: index('idx_products_slug').on(table.slug),
    categoryIdx: index('idx_products_category').on(table.category),
    activeIdx: index('idx_products_active').on(table.isActive),
  };
});

export const dieCuts = pgTable('die_cuts', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  imageUrl: text('image_url'),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  allowedSubProductIds: integer('allowed_sub_product_ids').array(),
  description: text('description'),
  amount: numeric('amount', { precision: 10, scale: 2 }).default('0.00'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    allowedSubProductsIdx: index('idx_die_cuts_allowed_sub_products').on(table.allowedSubProductIds),
  };
});

export const cardTextures = pgTable('card_textures', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  allowedSubProductIds: integer('allowed_sub_product_ids').array(),
  description: text('description'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  imageUrl: text('image_url'),
  amount: numeric('amount', { precision: 10, scale: 2 }).default('0.00'),
}, (table) => {
  return {
    allowedSubProductsIdx: index('idx_card_textures_allowed_sub_products').using('gin', table.allowedSubProductIds),
  };
});

export const customAddons = pgTable('custom_addons', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 150 }).notNull().unique(),
  slug: varchar('slug', { length: 150 }).notNull().unique(),
  description: text('description'),
  price: numeric('price', { precision: 10, scale: 2 }).default('0.00'),
  pricingType: varchar('pricing_type', { length: 20 }).default('per_unit'), // 'per_unit' or 'fixed'
  imageUrl: text('image_url'),
  isActive: boolean('is_active').default(true),
  allowedSubProductIds: integer('allowed_sub_product_ids').array(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    allowedSubProductsIdx: index('idx_custom_addons_allowed_sub_products').on(table.allowedSubProductIds),
  };
});

export const subProducts = pgTable('sub_products', {
  id: serial('id').primaryKey(),
  productId: integer('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 150 }).notNull(),
  sku: varchar('sku', { length: 100 }).unique(),
  price: numeric('price', { precision: 10, scale: 2 }).default('0.00'),
  width: numeric('width', { precision: 10, scale: 2 }).notNull(),
  height: numeric('height', { precision: 10, scale: 2 }).notNull(),
  imageUrl: text('image_url'),
  imageUrls: text('image_urls').array().default([]),
  description: text('description'),
  isActive: boolean('is_active').default(true),
  maxPages: integer('max_pages').default(1).notNull(),
  spotUvAllowed: boolean('spot_uv_allowed').default(false).notNull(),
  allowedFoils: integer('allowed_foils').array(),
  allowedDieCuts: integer('allowed_die_cuts').array(),
  dieCutPrices: jsonb('die_cut_prices').$type<Record<string, number>>().default({}),
  allowedCardTextures: integer('allowed_card_textures').array(),
  cardTexturePrices: jsonb('card_texture_prices').$type<Record<string, number>>().default({}),
  allowedCustomAddons: integer('allowed_custom_addons').array(),
  customAddonPrices: jsonb('custom_addon_prices').$type<Record<string, number>>().default({}),
  customAddonSections: jsonb('custom_addon_sections').$type<Array<{
    id: string;
    title: string;
    selectionType: 'single' | 'multiple';
    isRequired?: boolean;
    items: Array<{
      id: string;
      name: string;
      price: number;
      pricingType?: 'per_unit' | 'fixed';
      description?: string;
      imageUrl?: string;
      isDefault?: boolean;
    }>;
  }>>().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  unitType: varchar('unit_type', { length: 10 }).default('mm').notNull(),
  backSideCost: numeric('back_side_cost', { precision: 10, scale: 2 }).default('0.00'),
  hsnCode: varchar('hsn_code', { length: 50 }),
  minOrderQuantity: integer('min_order_quantity').default(1).notNull(),
  maxOrderQuantity: integer('max_order_quantity').default(100000).notNull(),
  deliveryDays: varchar('delivery_days', { length: 100 }).default('3-5 Business Days'),
  deliveryAmount: numeric('delivery_amount', { precision: 10, scale: 2 }).default('0.00'),
  allowDesignerTool: boolean('allow_designer_tool').default(true).notNull(),
  allowFreelancerContest: boolean('allow_freelancer_contest').default(true).notNull(),
  allowFileUpload: boolean('allow_file_upload').default(true).notNull(),
  youtubeUrl: text('youtube_url'),
  sampleFiles: jsonb('sample_files').$type<Array<{
    id: string;
    name: string;
    fileUrl: string;
    fileType?: string;
    fileSize?: string;
  }>>().default([]),
  deliveryTiers: jsonb('delivery_tiers').$type<Array<{
    id: string;
    name: string;
    estimatedTime: string;
    amount: number;
    minCount: number;
    maxCount: number;
    isActive: boolean;
  }>>().default([]),
  taxSlabs: jsonb('tax_slabs').$type<Array<{
    id: string;
    name: string;
    rate: number;
    type?: 'percentage' | 'fixed';
    isInclusive?: boolean;
    isActive: boolean;
  }>>().default([]),
  sizes: jsonb('sizes').$type<Array<{
    id: string;
    name: string;
    width: number;
    height: number;
    unit?: 'mm' | 'inch' | 'ft' | 'cm' | 'px';
    priceAdjustment?: number;
    isDefault?: boolean;
    isActive: boolean;
  }>>().default([]),
  attributes: jsonb('attributes').$type<Array<{
    id: string;
    name: string;
    type?: 'color' | 'button' | 'select' | 'image';
    options: Array<{
      id: string;
      name: string;
      value?: string;
      priceAdjustment?: number;
      basePriceAdjustment?: number;
      stock?: number;
      skuModifier?: string;
      image?: string;
      isDefault?: boolean;
      isActive?: boolean;
    }>;
  }>>().default([]),
  variations: jsonb('variations').$type<Array<{
    id: string;
    attributes: Record<string, string>;
    sku?: string;
    price: number;
    basePrice?: number;
    stock?: number;
    image?: string;
    isActive: boolean;
  }>>().default([]),
  priceSlabs: jsonb('price_slabs').$type<Array<{
    id: string;
    quantity: number;
    price: number;
    isActive?: boolean;
  }>>().default([]),
}, (table) => {
  return {
    productIdx: index('idx_sub_products_product').on(table.productId),
    activeSubIdx: index('idx_sub_products_active').on(table.isActive),
    skuIdx: index('idx_sub_products_sku').on(table.sku),
    allowedDieCutsIdx: index('idx_sub_products_allowed_die_cuts').on(table.allowedDieCuts),
    allowedCardTexturesIdx: index('idx_sub_products_allowed_card_textures').using('gin', table.allowedCardTextures),
    allowedCustomAddonsIdx: index('idx_sub_products_allowed_custom_addons').on(table.allowedCustomAddons),
  };
});

export const subProductPricing = pgTable('sub_product_pricing', {
    id: serial('id').primaryKey(),
    subProductId: integer('sub_product_id').notNull().references(() => subProducts.id, { onDelete: 'cascade' }),
    minQuantity: integer('min_quantity').default(1),
    maxQuantity: integer('max_quantity'),
    unitPrice: numeric('unit_price', { precision: 10, scale: 2 }),
    minParticipants: integer('min_participants'),
    maxParticipants: integer('max_participants'),
    contestPrice: numeric('contest_price', { precision: 10, scale: 2 }),
    discountType: varchar('discount_type', { length: 20 }),
    discountValue: numeric('discount_value', { precision: 10, scale: 2 }).default('0.00'),
    designVerificationFee: numeric('design_verification_fee', { precision: 10, scale: 2 }).default('0.00'),
    isContest: boolean('is_contest').default(false),
    isVerification: boolean('is_verification').default(false),
    isDiscount: boolean('is_discount').default(false),
    isActive: boolean('is_active').default(true),
    // Add-on fields
    addonPriceAmount: numeric('addon_price_amount', { precision: 10, scale: 2 }).default('0.00'),
    addonName: text('addon_name'),
    isAddon: boolean('is_addon').default(false),
    addonImageUrl: text('addon_image_url'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
    subProductIdx: index('idx_spp_sub_product').on(table.subProductId),
    subProductActiveIdx: index('idx_spp_sub_product_active').on(table.subProductId, table.isActive),
    quantityRangeIdx: index('idx_spp_quantity_range').on(table.subProductId, table.minQuantity, table.maxQuantity),
    contestRangeIdx: index('idx_spp_contest_range').on(table.subProductId, table.minParticipants, table.maxParticipants),
}));


export const contests = pgTable('contests', {
  id: serial('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: integer('product_id').notNull().references(() => products.id),
  productName: varchar('product_name', { length: 150 }).notNull(),
  subProductId: integer('sub_product_id').notNull().references(() => subProducts.id),
  subProductName: varchar('sub_product_name', { length: 150 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description'),
  prizeAmount: numeric('prize_amount', { precision: 12, scale: 2 }).notNull(),
  maxFreelancers: integer('max_freelancers').notNull(),
  entryFee: numeric('entry_fee', { precision: 10, scale: 2 }).default('0.00'),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date').notNull(),
  status: varchar('status', { length: 50, enum: ['active', 'completed', 'cancelled'] }).default('active'),
  customisation: jsonb('customisation').default({}),
  imageUrl: text('image_url'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
    return {
        userIdx: index('idx_contests_user').on(table.userId),
        productIdx: index('idx_contests_product').on(table.productId),
        subProductIdx: index('idx_contests_sub_product').on(table.subProductId),
        statusIdx: index('idx_contests_status').on(table.status),
    }
});

export const contestParticipants = pgTable('contest_participants', {
    id: serial('id').primaryKey(),
    contestId: integer('contest_id').notNull().references(() => contests.id, { onDelete: 'cascade' }),
    freelancerId: uuid('freelancer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at').defaultNow(),
    designId: integer('design_id').references(() => designs.id, { onDelete: 'set null' }),
    templateId: integer('template_id').references(() => designUploads.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 50, enum: ['active', 'submitted', 'selected', 'rejected'] }).default('active'),
    // Array columns: history of all design IDs and upload IDs submitted to this contest entry
    designIds: integer('design_ids').array(),
    templateIds: integer('template_ids').array(),
}, (table) => {
    return {
        contestIdx: index('idx_cp_contest').on(table.contestId),
        freelancerIdx: index('idx_cp_freelancer').on(table.freelancerId),
        statusIdx: index('idx_cp_status').on(table.status),
        uniqueParticipant: uniqueIndex('idx_cp_unique_participant').on(table.contestId, table.freelancerId),
    }
});

export const designs = pgTable('designs', {
    id: serial('id').primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    productSlug: varchar('product_slug', { length: 255 }).notNull(),
    thumbnailUrl: text('thumbnail_url'),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    quantity: integer('quantity').default(100).notNull(),
    elements: jsonb('elements').notNull(),
    background: jsonb('background').notNull(),
    guides: jsonb('guides'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    subProductId: integer('sub_product_id').references(() => subProducts.id, { onDelete: 'set null' }),
    customisation: jsonb('customisation').default({}),
}, (table) => {
    return {
        userIdx: index('idx_designs_user_id').on(table.userId),
        productIdx: index('idx_designs_product_id').on(table.productId),
        subProductIdx: index('idx_designs_sub_product_id').on(table.subProductId),
    };
});

export const contestMessages = pgTable('contest_messages', {
  id: serial('id').primaryKey(),
  contestId: integer('contest_id').notNull().references(() => contests.id, { onDelete: 'cascade' }),
  senderId: uuid('sender_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  receiverId: uuid('receiver_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  freelancerId: uuid('freelancer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  message: text('message'),
  attachmentUrl: text('attachment_url'),
  isRead: boolean('is_read').default(false),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
  return {
    contestIdx: index('idx_cm_contest').on(table.contestId),
    senderIdx: index('idx_cm_sender').on(table.senderId),
    receiverIdx: index('idx_cm_receiver').on(table.receiverId),
    freelancerIdx: index('idx_cm_freelancer').on(table.freelancerId),
    createdAtIdx: index('idx_cm_created_at').on(table.createdAt),
  };
});

export const contestWinners = pgTable('contest_winners', {
    id: serial('id').primaryKey(),
    contestId: integer('contest_id').notNull().references(() => contests.id, { onDelete: 'cascade' }),
    freelancerId: uuid('freelancer_id').notNull().references(() => users.id),
    prizeAmount: numeric('prize_amount', { precision: 12, scale: 2 }).notNull(),
    rank: integer('rank').default(1),
    templateUploadId: integer('template_upload_id').references(() => designs.id),
    payoutStatus: varchar('payout_status', { length: 50, enum: ['pending', 'processing', 'paid', 'failed'] }).default('pending').notNull(),
    referenceNumber: varchar('reference_number', { length: 100 }),
    paymentMethod: varchar('payment_method', { length: 50 }).default('bank_transfer'),
    payoutNotes: text('payout_notes'),
    disbursedAt: timestamp('disbursed_at', { withTimezone: true }),
    disbursedBy: uuid('disbursed_by').references(() => admins.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
    return {
        contestIdx: index('idx_winners_contest').on(table.contestId),
        freelancerIdx: index('idx_winners_freelancer').on(table.freelancerId),
        payoutStatusIdx: index('idx_winners_payout_status').on(table.payoutStatus),
        referenceNumberIdx: index('idx_winners_ref_num').on(table.referenceNumber),
    };
});

export const freelancerPayouts = pgTable('freelancer_payouts', {
  id: uuid('id').defaultRandom().primaryKey(),
  contestId: integer('contest_id').notNull().references(() => contests.id, { onDelete: 'cascade' }),
  winnerId: integer('winner_id').references(() => contestWinners.id, { onDelete: 'cascade' }),
  freelancerId: uuid('freelancer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  payoutDate: timestamp('payout_date', { withTimezone: true }).defaultNow().notNull(),
  paymentMethod: varchar('payment_method', { length: 50 }).default('bank_transfer').notNull(),
  referenceNumber: varchar('reference_number', { length: 100 }).notNull(),
  notes: text('notes'),
  status: varchar('status', { length: 50, enum: ['pending', 'processing', 'paid', 'failed'] }).default('paid').notNull(),
  disbursedBy: uuid('disbursed_by').references(() => admins.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  contestIdIdx: index('idx_fp_contest_id').on(table.contestId),
  freelancerIdIdx: index('idx_fp_freelancer_id').on(table.freelancerId),
  winnerIdIdx: index('idx_fp_winner_id').on(table.winnerId),
  referenceNumberIdx: index('idx_fp_reference_number').on(table.referenceNumber),
  payoutDateIdx: index('idx_fp_payout_date').on(table.payoutDate),
}));

export const foilTypes = pgTable('foil_types', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  allowedSubProductIds: integer('allowed_sub_product_ids').array(),
  colorCode: varchar('color_code', { length: 20 }),
  description: text('description'),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    slugIdx: index('idx_foil_types_slug').on(table.slug),
    allowedSubProductsIdx: index('idx_foil_types_allowed_sub_products').using('gin', table.allowedSubProductIds),
  };
});

export const designUploads = pgTable('design_uploads', {
  id: serial('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  filePath: text('file_path').notNull(),
  originalFilename: varchar('original_filename', { length: 255 }).notNull(),
  fileSize: bigint('file_size', { mode: 'number' }).notNull(),
  mimeType: varchar('mime_type', { length: 100 }),
  width: integer('width'),
  height: integer('height'),
  thumbnailPath: text('thumbnail_path'),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  subProductId: integer('sub_product_id').references(() => subProducts.id, { onDelete: 'set null' }),
  contestId: integer('contest_id').references(() => contests.id, { onDelete: 'cascade' }),
  designId: integer('design_id').references(() => designs.id, { onDelete: 'set null' }),
  uploadStatus: varchar('upload_status', { length: 50, enum: ['pending', 'processing', 'completed', 'failed'] }).default('pending'),
  isPublic: boolean('is_public').default(false),
  metadata: jsonb('metadata'),
  customisation: jsonb('customisation').default({}),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
    return {
        userIdx: index('idx_design_uploads_user_id').on(table.userId),
        contestIdx: index('idx_design_uploads_contest_id').on(table.contestId),
        statusIdx: index('idx_design_uploads_status').on(table.uploadStatus),
        createdAtIdx: index('idx_design_uploads_created_at').on(table.createdAt),
        productIdx: index('idx_design_uploads_product_id').on(table.productId),
    }
});

export const designVerifications = pgTable('design_verifications', {
    id: serial('id').primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    designId: integer('design_id').references(() => designs.id, { onDelete: 'set null' }),
    uploadId: integer('upload_id').references(() => designUploads.id, { onDelete: 'set null' }),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    clientNotes: text('client_notes'),
    verificationFee: numeric('verification_fee', { precision: 10, scale: 2 }).notNull(),
    status: varchar('status', { length: 50, enum: ['pending', 'assigned', 'completed', 'cancelled'] }).default('pending').notNull(),
    freelancerId: uuid('freelancer_id').references(() => users.id, { onDelete: 'set null' }),
    freelancerFeedback: text('freelancer_feedback'),
    assignedAt: timestamp('assigned_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
    return {
        userIdx: index('idx_dv_user_id').on(table.userId),
        designIdx: index('idx_dv_design_id').on(table.designId),
        uploadIdx: index('idx_dv_upload_id').on(table.uploadId),
        statusIdx: index('idx_dv_status').on(table.status),
        freelancerIdx: index('idx_dv_freelancer_id').on(table.freelancerId),
        orderIdx: index('idx_dv_order_id').on(table.orderId),
    };
});

export const verificationMessages = pgTable('verification_messages', {
  id: serial('id').primaryKey(),
  verificationId: integer('verification_id').notNull().references(() => designVerifications.id, { onDelete: 'cascade' }),
  senderId: uuid('sender_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  message: text('message'),
  attachmentUrl: text('attachment_url'),
  isRead: boolean('is_read').default(false),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
  return {
    verificationIdx: index('idx_vm_verification').on(table.verificationId),
    senderIdx: index('idx_vm_sender').on(table.senderId),
  };
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  productId: integer('product_id').references(() => products.id),
  subProductId: integer('sub_product_id').references(() => subProducts.id),
  designId: integer('design_id').references(() => designs.id, { onDelete: 'set null' }),
  designUploadId: integer('design_upload_id').references(() => designUploads.id, { onDelete: 'set null' }),
  directSellingProductId: integer('direct_selling_product_id').references(() => directSellingProducts.id, { onDelete: 'set null' }),
  quantity: integer('quantity').notNull().default(1),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
  totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
  shippingAddress: jsonb('shipping_address').notNull(),
  billingAddress: jsonb('billing_address'),
  orderStatus: varchar('order_status', { length: 50, enum: ['pending', 'confirmed', 'quality_check', 'processing', 'under_verification', 'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'refunded'] }).default('pending'),
  paymentStatus: varchar('payment_status', { length: 50, enum: ['pending', 'paid', 'failed', 'refunded'] }).default('pending'),
  paymentMethod: varchar('payment_method', { length: 50 }),
  trackingNumber: varchar('tracking_number', { length: 100 }),
  notes: text('notes'),
  specialInstructions: text('special_instructions'),
  estimatedDeliveryDate: date('estimated_delivery_date'),
  actualDeliveryDate: date('actual_delivery_date'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  paymentId: integer('payment_id').references(() => payments.id, { onDelete: 'set null' }),
  printerAssigned: uuid('printer_assigned').references(() => printPressUsers.id, { onDelete: 'set null' }),
  printerAssignedAt: timestamp('printer_assigned_at'),
  printingAmount: numeric('printing_amount', { precision: 12, scale: 2 }).default('0.00').notNull(),
  selectedSize: varchar('selected_size', { length: 100 }),
  customisation: jsonb('customisation').default({}),
  contestId: integer('contest_id').references(() => contests.id, { onDelete: 'set null' }),
  verificationFileUrl: text('verification_file_url'),
  verificationFileStatus: varchar('verification_file_status', { length: 50, enum: ['pending', 'submitted', 'approved', 'rejected'] }).default('pending'),
  verificationRejectedReason: text('verification_rejected_reason'),
}, (table) => {
    return {
        userIdx: index('idx_orders_user_id').on(table.userId),
        productIdx: index('idx_orders_product_id').on(table.productId),
        subProductIdx: index('idx_orders_sub_product_id').on(table.subProductId),
        statusIdx: index('idx_orders_status').on(table.orderStatus),
        paymentStatusIdx: index('idx_orders_payment_status').on(table.paymentStatus),
        createdAtIdx: index('idx_orders_created_at').on(table.createdAt),
        directSellingProductIdIdx: index('idx_orders_direct_selling_product_id').on(table.directSellingProductId),
        paymentIdIdx: index('idx_orders_payment_id').on(table.paymentId),
        printerAssignedIdx: index('idx_orders_printer_assigned').on(table.printerAssigned),
        contestIdx: index('idx_orders_contest_id').on(table.contestId),
    };
});

export const orderLogs = pgTable('order_logs', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  actionType: varchar('action_type', { length: 50 }).notNull(),
  oldValue: jsonb('old_value'),
  newValue: jsonb('new_value'),
  message: text('message'),
  metadata: jsonb('metadata').default({}),
  performedBy: uuid('performed_by'), // Removed FK as performer can be admin/printer/user in separate tables
  performedByRole: varchar('performed_by_role', { length: 50 }),
  isCustomerVisible: boolean('is_customer_visible').default(true),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => {
  return {
    orderIdIdx: index('idx_order_logs_order_id').on(table.orderId),
    actionTypeIdx: index('idx_order_logs_action_type').on(table.actionType),
    createdAtIdx: index('idx_order_logs_created_at').on(table.createdAt),
    performedByIdx: index('idx_order_logs_performed_by').on(table.performedBy),
  };
});

export const directSellingProducts = pgTable('direct_selling_products', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  slug: varchar('slug', { length: 150 }).notNull().unique(),
  description: text('description'),
  category: varchar('category', { length: 100 }),
  basePrice: numeric('base_price', { precision: 10, scale: 2 }).default('0.00'),
  costPrice: numeric('cost_price', { precision: 10, scale: 2 }).default('0.00'),
  sellingPrice: numeric('selling_price', { precision: 10, scale: 2 }).notNull(),
  sku: varchar('sku', { length: 100 }).unique(),
  stockQuantity: integer('stock_quantity').default(0),
  minStockLevel: integer('min_stock_level').default(5),
  weight: numeric('weight', { precision: 8, scale: 2 }),
  dimensions: jsonb('dimensions'),
  imageUrls: text('image_urls').array(),
  tags: text('tags').array(),
  isFeatured: boolean('is_featured').default(false),
  isActive: boolean('is_active').default(true),
  supplierInfo: jsonb('supplier_info'),
  shippingInfo: jsonb('shipping_info').$type<{
    estimatedDays?: string;
    deliveryCharge?: number;
    freeDeliveryThreshold?: number;
    expressDeliveryAvailable?: boolean;
    expressDays?: string;
    expressCharge?: number;
    codAvailable?: boolean;
    dispatchTime?: string;
    returnPolicy?: string;
    carrier?: string;
    [key: string]: any;
  }>().default({}),
  sizes: jsonb('sizes').$type<Array<{
    id?: string;
    name: string;
    price?: number;
    basePrice?: number;
    stock?: number;
    sku?: string;
    isActive?: boolean;
  } | string>>().default([]),
  attributes: jsonb('attributes').$type<Array<{
    id: string;
    name: string;
    type?: 'color' | 'button' | 'select' | 'image';
    options: Array<{
      id: string;
      name: string;
      value?: string;
      priceAdjustment?: number;
      basePriceAdjustment?: number;
      stock?: number;
      skuModifier?: string;
      image?: string;
      isDefault?: boolean;
      isActive?: boolean;
    }>;
  }>>().default([]),
  variations: jsonb('variations').$type<Array<{
    id: string;
    attributes: Record<string, string>;
    sku?: string;
    price: number;
    basePrice?: number;
    stock?: number;
    image?: string;
    isActive: boolean;
  }>>().default([]),
  taxSlabs: jsonb('tax_slabs').$type<Array<{ id: string; name: string; rate: number; type?: 'percentage' | 'fixed'; isInclusive?: boolean; isActive?: boolean }>>().default([]),
  priceSlabs: jsonb('price_slabs').$type<Array<{ id: string; quantity: number; price: number; isActive?: boolean }>>().default([]),
  offers: jsonb('offers').$type<Array<{
    id: string;
    title: string;
    description?: string;
    code?: string;
    discount?: number;
  }>>().default([]),
  offerBadge: varchar('offer_badge', { length: 100 }),
  specifications: jsonb('specifications').$type<{
    material?: string;
    finish?: string;
    printType?: string;
    dimensionsFormatted?: string;
    brand?: string;
    originCountry?: string;
    minOrderQuantity?: number;
    maxOrderQuantity?: number;
    leadTime?: string;
    warranty?: string;
    careInstructions?: string;
    [key: string]: any;
  }>().default({}),
  hsnCode: varchar('hsn_code', { length: 50 }),
  textAllowed: boolean('text_allowed').default(false),
  addedBy: varchar('added_by', { length: 20, enum: ['admin', 'printer', 'freelancer'] }).default('admin'),
  printerId: uuid('printer_id').references(() => printPressUsers.id, { onDelete: 'set null' }),
  freelancerId: uuid('freelancer_id').references(() => users.id, { onDelete: 'set null' }),
  parentProductId: integer('parent_product_id'),
  allowVendorAutoLoad: boolean('allow_vendor_auto_load').default(true).notNull(),
  variableGroups: jsonb('variable_groups').$type<Array<{
    id: string;
    name: string;
    options: string[];
  }>>().default([]),
  priceMatrix: jsonb('price_matrix').$type<Array<{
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
  }>>().default([]),
  version: integer('version').default(1).notNull(),
  approvalHistory: jsonb('approval_history').$type<Array<{
    version: number;
    status: string;
    actor: string;
    note?: string;
    at: string;
  }>>().default([]),
  approvalStatus: varchar('approval_status', { length: 20, enum: ['draft', 'pending', 'approved', 'rejected'] }).default('approved'),
  rejectionReason: text('rejection_reason'),
  approvedAt: timestamp('approved_at'),
  approvedBy: uuid('approved_by').references(() => admins.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  slugIdx: index('idx_dsp_slug').on(table.slug),
  skuIdx: index('idx_dsp_sku').on(table.sku),
  categoryIdx: index('idx_dsp_category').on(table.category),
  printerIdIdx: index('idx_dsp_printer_id').on(table.printerId),
  freelancerIdIdx: index('idx_dsp_freelancer_id').on(table.freelancerId),
  approvalStatusIdx: index('idx_dsp_approval_status').on(table.approvalStatus),
}));

export const payments = pgTable('payments', {
    id: serial('id').primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    status: paymentStatusEnum('status').notNull().default('created'),
    provider: paymentProviderEnum('provider').notNull().default('razorpay'),
    providerOrderId: varchar('provider_order_id', { length: 255 }).unique(),
    providerPaymentId: varchar('provider_payment_id', { length: 255 }).unique(),
    providerSignature: text('provider_signature'),
    attemptCount: integer('attempt_count').default(0),
    contestId: integer('contest_id').references(() => contests.id, { onDelete: 'set null' }),
    metadata: jsonb('metadata').default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
}, (table) => ({
    userIdx: index('idx_payments_user_id').on(table.userId),
    statusIdx: index('idx_payments_status').on(table.status),
    providerPaymentIdIdx: index('idx_payments_provider_payment_id').on(table.providerPaymentId),
    createdAtIdx: index('idx_payments_created_at').on(table.createdAt),
}));

export const usersRelations = relations(users, ({ many }) => ({
  createdContests: many(contests),
  contestParticipations: many(contestParticipants),
  designs: many(designs),
  uploads: many(designUploads),
  messagesSent: many(contestMessages, { relationName: 'sender' }),
  messagesReceived: many(contestMessages, { relationName: 'receiver' }),
  contestWins: many(contestWinners),
  freelancerPayouts: many(freelancerPayouts),
  verificationRequests: many(designVerifications, { relationName: 'client' }),
  assignedVerifications: many(designVerifications, { relationName: 'freelancer' }),
  orders: many(orders),
  bankDetails: many(bankDetails),
  directSellingProducts: many(directSellingProducts),
}));

export const productCollectionsRelations = relations(productCollections, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  collection: one(productCollections, {
    fields: [products.collectionId],
    references: [productCollections.id],
  }),
  subProducts: many(subProducts),
}));

export const subProductsRelations = relations(subProducts, ({ one, many }) => ({
  product: one(products, {
    fields: [subProducts.productId],
    references: [products.id],
  }),
  pricingRules: many(subProductPricing),
}));

export const subProductPricingRelations = relations(subProductPricing, ({ one }) => ({
    subProduct: one(subProducts, {
        fields: [subProductPricing.subProductId],
        references: [subProducts.id],
    }),
}));

export const contestsRelations = relations(contests, ({ one, many }) => ({
  user: one(users, {
    fields: [contests.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [contests.productId],
    references: [products.id],
  }),
  subProduct: one(subProducts, {
    fields: [contests.subProductId],
    references: [subProducts.id],
  }),
  participants: many(contestParticipants),
  messages: many(contestMessages),
  winners: many(contestWinners),
  payouts: many(freelancerPayouts),
  payments: many(payments),
  orders: many(orders),
}));

export const contestParticipantsRelations = relations(contestParticipants, ({ one }) => ({
  contest: one(contests, {
    fields: [contestParticipants.contestId],
    references: [contests.id],
  }),
  freelancer: one(users, {
    fields: [contestParticipants.freelancerId],
    references: [users.id],
  }),
  submission: one(designs, {
    fields: [contestParticipants.designId],
    references: [designs.id]
  }),
  template: one(designUploads, {
    fields: [contestParticipants.templateId],
    references: [designUploads.id]
  })
}));

export const designsRelations = relations(designs, ({ one }) => ({
  user: one(users, {
    fields: [designs.userId],
    references: [users.id],
  }),
  product: one(products, {
    fields: [designs.productId],
    references: [products.id],
  }),
  subProduct: one(subProducts, {
    fields: [designs.subProductId],
    references: [subProducts.id],
  }),
}));

export const contestMessagesRelations = relations(contestMessages, ({ one }) => ({
  contest: one(contests, {
    fields: [contestMessages.contestId],
    references: [contests.id],
  }),
  sender: one(users, {
    fields: [contestMessages.senderId],
    references: [users.id],
    relationName: 'sender',
  }),
  receiver: one(users, {
    fields: [contestMessages.receiverId],
    references: [users.id],
    relationName: 'receiver',
  }),
}));

export const contestWinnersRelations = relations(contestWinners, ({ one, many }) => ({
  contest: one(contests, {
    fields: [contestWinners.contestId],
    references: [contests.id],
  }),
  freelancer: one(users, {
    fields: [contestWinners.freelancerId],
    references: [users.id],
  }),
  submission: one(designs, {
    fields: [contestWinners.templateUploadId],
    references: [designs.id]
  }),
  disbursedByAdmin: one(admins, {
    fields: [contestWinners.disbursedBy],
    references: [admins.id]
  }),
  payouts: many(freelancerPayouts),
}));

export const freelancerPayoutsRelations = relations(freelancerPayouts, ({ one }) => ({
  contest: one(contests, {
    fields: [freelancerPayouts.contestId],
    references: [contests.id],
  }),
  winner: one(contestWinners, {
    fields: [freelancerPayouts.winnerId],
    references: [contestWinners.id],
  }),
  freelancer: one(users, {
    fields: [freelancerPayouts.freelancerId],
    references: [users.id],
  }),
  disbursedByAdmin: one(admins, {
    fields: [freelancerPayouts.disbursedBy],
    references: [admins.id],
  }),
}));

export const designUploadsRelations = relations(designUploads, ({ one }) => ({
  user: one(users, {
    fields: [designUploads.userId],
    references: [users.id],
  }),
  contest: one(contests, {
    fields: [designUploads.contestId],
    references: [contests.id],
  }),
  design: one(designs, {
    fields: [designUploads.designId],
    references: [designs.id],
  }),
  product: one(products, {
      fields: [designUploads.productId],
      references: [products.id],
  }),
  subProduct: one(subProducts, {
      fields: [designUploads.subProductId],
      references: [subProducts.id],
  }),
}));

export const designVerificationsRelations = relations(designVerifications, ({ one, many }) => ({
    user: one(users, {
        fields: [designVerifications.userId],
        references: [users.id],
        relationName: 'client'
    }),
    freelancer: one(users, {
        fields: [designVerifications.freelancerId],
        references: [users.id],
        relationName: 'freelancer'
    }),
    design: one(designs, {
        fields: [designVerifications.designId],
        references: [designs.id]
    }),
    upload: one(designUploads, {
        fields: [designVerifications.uploadId],
        references: [designUploads.id]
    }),
    order: one(orders, {
        fields: [designVerifications.orderId],
        references: [orders.id]
    }),
    messages: many(verificationMessages),
}));

export const verificationMessagesRelations = relations(verificationMessages, ({ one }) => ({
    verification: one(designVerifications, {
        fields: [verificationMessages.verificationId],
        references: [designVerifications.id],
    }),
    sender: one(users, {
        fields: [verificationMessages.senderId],
        references: [users.id],
    }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
    user: one(users, {
        fields: [orders.userId],
        references: [users.id],
    }),
    product: one(products, {
        fields: [orders.productId],
        references: [products.id],
    }),
    subProduct: one(subProducts, {
        fields: [orders.subProductId],
        references: [subProducts.id],
    }),
    design: one(designs, {
        fields: [orders.designId],
        references: [designs.id],
    }),
    designUpload: one(designUploads, {
        fields: [orders.designUploadId],
        references: [designUploads.id],
    }),
    directSellingProduct: one(directSellingProducts, {
        fields: [orders.directSellingProductId],
        references: [directSellingProducts.id],
    }),
    payment: one(payments, {
        fields: [orders.paymentId],
        references: [payments.id],
    }),
    printer: one(printPressUsers, {
        fields: [orders.printerAssigned],
        references: [printPressUsers.id],
    }),
    contest: one(contests, {
        fields: [orders.contestId],
        references: [contests.id],
    }),
    logs: many(orderLogs),
    printerPayments: many(printerPayments),
    shipment: one(shipments),
    designVerifications: many(designVerifications),
}));

export const directSellingProductsRelations = relations(directSellingProducts, ({ one }) => ({
  printer: one(printPressUsers, {
    fields: [directSellingProducts.printerId],
    references: [printPressUsers.id],
  }),
  freelancer: one(users, {
    fields: [directSellingProducts.freelancerId],
    references: [users.id],
  }),
  approvedByAdmin: one(admins, {
    fields: [directSellingProducts.approvedBy],
    references: [admins.id],
  }),
}));

export const orderLogsRelations = relations(orderLogs, ({ one }) => ({
    order: one(orders, {
        fields: [orderLogs.orderId],
        references: [orders.id],
    }),
}));

export const paymentsRelations = relations(payments, ({ one, many }) => ({
    user: one(users, {
        fields: [payments.userId],
        references: [users.id],
    }),
    contest: one(contests, {
        fields: [payments.contestId],
        references: [contests.id],
    }),
    orders: many(orders),
}));

export const newDesignOptions = pgTable('new_design_options', {
  id: serial('id').primaryKey(),
  printerId: uuid('printer_id').notNull().references(() => printPressUsers.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  optionType: varchar('option_type', { length: 50 }).notNull(), // 'foil', 'texture', 'die_cut', 'lamination', 'other'
  categoryName: varchar('category_name', { length: 150 }),
  productName: varchar('product_name', { length: 255 }),
  specColumns: jsonb('spec_columns').$type<Array<{ name: string; value: string }>>().default([]),
  quantityTiers: jsonb('quantity_tiers').$type<
    Array<{
      quantity: number;
      singleSidePrice: string;
      doubleSidePrice: string;
      workingDays: string;
      hsnCode: string;
      gstPercentage: string;
    }>
  >().default([]),
  shippingType: varchar('shipping_type', { length: 20, enum: ['included', 'excluded'] }).default('excluded'),
  packagingCost: numeric('packaging_cost', { precision: 10, scale: 2 }),
  estimatedCost: numeric('estimated_cost', { precision: 10, scale: 2 }),
  status: varchar('status', { length: 20, enum: ['pending', 'approved', 'rejected'] }).default('pending').notNull(),
  adminNotes: text('admin_notes'),
  images: text('images').array().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    printerIdx: index('idx_ndo_printer_id').on(table.printerId),
    statusIdx: index('idx_ndo_status').on(table.status),
  };
});

export const newDesignOptionsRelations = relations(newDesignOptions, ({ one }) => ({
  printer: one(printPressUsers, {
    fields: [newDesignOptions.printerId],
    references: [printPressUsers.id],
  }),
}));

export const printPriceLists = pgTable('print_price_lists', {
  id: uuid('id').defaultRandom().primaryKey(),
  printPressUserId: uuid('print_press_user_id').notNull().references(() => printPressUsers.id, { onDelete: 'cascade' }),
  catalogName: varchar('catalog_name', { length: 255 }),
  imageUrl: text('image_url'),
  categoryName: varchar('category_name', { length: 255 }).notNull(),
  subCategory: varchar('sub_category', { length: 255 }),
  productName: varchar('product_name', { length: 255 }).notNull(),
  size: varchar('size', { length: 100 }),
  gsm: varchar('gsm', { length: 50 }),
  paperType: varchar('paper_type', { length: 100 }),
  finishType: varchar('finish_type', { length: 100 }),
  colorType: varchar('color_type', { length: 100 }),
  laminationType: varchar('lamination_type', { length: 100 }),
  qty250: numeric('qty_250', { precision: 12, scale: 2 }),
  qty500: numeric('qty_500', { precision: 12, scale: 2 }),
  qty1000: numeric('qty_1000', { precision: 12, scale: 2 }),
  qty5000: numeric('qty_5000', { precision: 12, scale: 2 }),
  specColumns: jsonb('spec_columns').$type<Array<{ name: string; value: string }>>().default([]),
  quantityTiers: jsonb('quantity_tiers').$type<
    Array<{
      quantity: number;
      singleSidePrice: string;
      doubleSidePrice: string;
      workingDays: string;
      hsnCode: string;
      gstPercentage: string;
    }>
  >().default([]),
  sizeMatrices: jsonb('size_matrices').$type<
    Array<{
      sizeId: string;
      sizeLabel: string;
      isActive: boolean;
      quantityTiers: Array<{
        quantity: number;
        singleSidePrice: string;
        doubleSidePrice: string;
        addonPrices: Record<string, string>;
        packagingCost: string;
        workingDays: string;
        hsnCode: string;
        gstPercentage: string;
      }>;
    }>
  >().default([]),
  shippingType: varchar('shipping_type', { length: 20, enum: ['included', 'excluded'] }).default('excluded'),
  packagingCost: numeric('packaging_cost', { precision: 10, scale: 2 }),
  approvalStatus: varchar('approval_status', { length: 20, enum: ['draft', 'pending', 'approved', 'rejected'] }).default('pending').notNull(),
  adminNotes: text('admin_notes'),
  currency: varchar('currency', { length: 10 }).default('INR'),
  isGlossy: boolean('is_glossy').default(false),
  isMatt: boolean('is_matt').default(false),
  isFAndB: boolean('is_f_and_b').default(false),
  isActive: boolean('is_active').default(true),
  displayOrder: integer('display_order').default(0),
  remarks: text('remarks'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => {
  return {
    ppUserIdx: index('idx_pp_user').on(table.printPressUserId),
    ppCategoryIdx: index('idx_pp_category').on(table.categoryName),
    ppProductIdx: index('idx_pp_product').on(table.productName),
    ppGsmIdx: index('idx_pp_gsm').on(table.gsm),
    ppActiveIdx: index('idx_pp_active').on(table.isActive),
    ppCatProductIdx: index('idx_pp_category_product').on(table.categoryName, table.productName),
  };
});

export const printPriceListsRelations = relations(printPriceLists, ({ one }) => ({
  printer: one(printPressUsers, {
    fields: [printPriceLists.printPressUserId],
    references: [printPressUsers.id],
  }),
}));

// ── Printer Invoices ─────────────────────────────────────────────────────────
export const printerInvoices = pgTable('printer_invoices', {
  id: serial('id').primaryKey(),
  printerId: uuid('printer_id').notNull().references(() => printPressUsers.id, { onDelete: 'cascade' }),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  invoiceNumber: varchar('invoice_number', { length: 50 }).notNull().unique(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  invoiceItems: jsonb('invoice_items'),
  notes: text('notes'),
  status: printerInvoiceStatusEnum('status').notNull().default('pending'),
  adminNote: text('admin_note'),
  sentAt: timestamp('sent_at').defaultNow(),
  invoiceUrl: text('invoice_url'),
  approvedAt: timestamp('approved_at'),
  paidAt: timestamp('paid_at'),
  rejectedAt: timestamp('rejected_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
}, (table) => ({
  printerIdx: index('idx_pi_printer_id').on(table.printerId),
  orderIdx: index('idx_pi_order_id').on(table.orderId),
  statusIdx: index('idx_pi_status').on(table.status),
  invoiceNumberIdx: uniqueIndex('idx_pi_invoice_number').on(table.invoiceNumber),
  createdAtIdx: index('idx_pi_created_at').on(table.createdAt),
}));

export const printerInvoicesRelations = relations(printerInvoices, ({ one }) => ({
  printer: one(printPressUsers, {
    fields: [printerInvoices.printerId],
    references: [printPressUsers.id],
  }),
  order: one(orders, {
    fields: [printerInvoices.orderId],
    references: [orders.id],
  }),
}));



// ── Bank Details ─────────────────────────────────────────────────────────────
export const bankDetails = pgTable('bank_details', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  printPressUserId: uuid('print_press_user_id').references(() => printPressUsers.id, { onDelete: 'cascade' }),
  accountHolderName: varchar('account_holder_name', { length: 150 }).notNull(),
  accountNumber: varchar('account_number', { length: 50 }).notNull(),
  bankName: varchar('bank_name', { length: 100 }).notNull(),
  branchName: varchar('branch_name', { length: 100 }),
  ifscCode: varchar('ifsc_code', { length: 20 }).notNull(),
  accountType: varchar('account_type', { length: 20 }).default('savings').notNull(),
  isPrimary: boolean('is_primary').default(true).notNull(),
  isVerified: boolean('is_verified').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index('idx_bank_details_user_id').on(table.userId),
  printPressUserIdIdx: index('idx_bank_details_print_press_user_id').on(table.printPressUserId),
  isPrimaryIdx: index('idx_bank_details_is_primary').on(table.isPrimary),
}));

export const bankDetailsRelations = relations(bankDetails, ({ one }) => ({
  user: one(users, {
    fields: [bankDetails.userId],
    references: [users.id],
  }),
  printer: one(printPressUsers, {
    fields: [bankDetails.printPressUserId],
    references: [printPressUsers.id],
  }),
}));

export const printerPayments = pgTable('printer_payments', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  printerId: uuid('printer_id').notNull().references(() => printPressUsers.id, { onDelete: 'cascade' }),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  paymentDate: timestamp('payment_date').defaultNow().notNull(),
  paymentMethod: varchar('payment_method', { length: 50 }).default('bank_transfer').notNull(),
  referenceNumber: varchar('reference_number', { length: 100 }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  orderIdIdx: index('idx_printer_payments_order_id').on(table.orderId),
  printerIdIdx: index('idx_printer_payments_printer_id').on(table.printerId),
}));

export const printerPaymentsRelations = relations(printerPayments, ({ one }) => ({
  order: one(orders, {
    fields: [printerPayments.orderId],
    references: [orders.id],
  }),
  printer: one(printPressUsers, {
    fields: [printerPayments.printerId],
    references: [printPressUsers.id],
  }),
}));

export const shipments = pgTable('shipments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  shipmentId: varchar('shipment_id', { length: 100 }),
  shiprocketOrderId: varchar('shiprocket_order_id', { length: 100 }),
  awbCode: varchar('awb_code', { length: 100 }),
  courierName: varchar('courier_name', { length: 100 }),
  status: varchar('status', { length: 100 }),
  labelUrl: text('label_url'),
  manifestUrl: text('manifest_url'),
  trackingUrl: text('tracking_url'),
  pickupScheduledDate: timestamp('pickup_scheduled_date'),
  deliveredDate: timestamp('delivered_date'),
  cancelledAt: timestamp('cancelled_at'),
  cancelReason: text('cancel_reason'),
  estimatedDelivery: varchar('estimated_delivery', { length: 100 }),
  currentStatus: varchar('current_status', { length: 100 }),
  lastTrackingUpdate: timestamp('last_tracking_update'),
  trackingData: jsonb('tracking_data'),
  attachmentsUrl: text('attachments_url'),
  shippingMethod: varchar('shipping_method', { length: 30, enum: ['shiprocket', 'custom'] }).default('shiprocket'),
  // ── Shipping request workflow ─────────────────────────────────────────────────
  shippingRequestStatus: varchar('shipping_request_status', { length: 30, enum: ['requested', 'approved', 'rejected'] }).default('requested'),
  shippingRequestedAt: timestamp('shipping_requested_at'),
  shippingApprovedAt: timestamp('shipping_approved_at'),
  shippingRejectedAt: timestamp('shipping_rejected_at'),
  shippingRejectionReason: text('shipping_rejection_reason'),
  requestedDimensions: jsonb('requested_dimensions').$type<{ length?: number; breadth?: number; height?: number; weight?: number }>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  orderIdIdx: index('idx_shipments_order_id').on(table.orderId),
  shipmentIdIdx: index('idx_shipments_shipment_id').on(table.shipmentId),
  awbCodeIdx: index('idx_shipments_awb_code').on(table.awbCode),
  statusIdx: index('idx_shipments_status').on(table.status),
}));

export const shipmentsRelations = relations(shipments, ({ one }) => ({
  order: one(orders, {
    fields: [shipments.orderId],
    references: [orders.id],
  }),
}));

export const printersMessaging = pgTable('printers_messaging', {
  id: serial('id').primaryKey(),
  senderId: uuid('sender_id').notNull(),
  senderType: varchar('sender_type', { length: 20, enum: ['printer', 'admin'] }).notNull(),
  receiverId: uuid('receiver_id').notNull(),
  receiverType: varchar('receiver_type', { length: 20, enum: ['printer', 'admin'] }).notNull(),
  message: text('message').notNull(),
  attachmentUrl: text('attachment_url'),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => {
  return {
    senderIdx: index('idx_printers_messaging_sender').on(table.senderId, table.senderType),
    receiverIdx: index('idx_printers_messaging_receiver').on(table.receiverId, table.receiverType),
    createdAtIdx: index('idx_printers_messaging_created_at').on(table.createdAt),
    isReadIdx: index('idx_printers_messaging_is_read').on(table.isRead),
  };
});

export const printersMessagingRelations = relations(printersMessaging, ({ one }) => ({
  senderPrinter: one(printPressUsers, {
    fields: [printersMessaging.senderId],
    references: [printPressUsers.id],
  }),
  receiverPrinter: one(printPressUsers, {
    fields: [printersMessaging.receiverId],
    references: [printPressUsers.id],
  }),
  senderAdmin: one(admins, {
    fields: [printersMessaging.senderId],
    references: [admins.id],
  }),
  receiverAdmin: one(admins, {
    fields: [printersMessaging.receiverId],
    references: [admins.id],
  }),
}));

export const usersMessaging = pgTable('users_messaging', {
  id: serial('id').primaryKey(),
  senderId: uuid('sender_id').notNull(),
  senderType: varchar('sender_type', { length: 20, enum: ['user', 'admin'] }).notNull(),
  receiverId: uuid('receiver_id').notNull(),
  receiverType: varchar('receiver_type', { length: 20, enum: ['user', 'admin'] }).notNull(),
  message: text('message').notNull(),
  attachmentUrl: text('attachment_url'),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => {
  return {
    senderIdx: index('idx_users_messaging_sender').on(table.senderId, table.senderType),
    receiverIdx: index('idx_users_messaging_receiver').on(table.receiverId, table.receiverType),
    createdAtIdx: index('idx_users_messaging_created_at').on(table.createdAt),
    isReadIdx: index('idx_users_messaging_is_read').on(table.isRead),
  };
});

export const usersMessagingRelations = relations(usersMessaging, ({ one }) => ({
  senderUser: one(users, {
    fields: [usersMessaging.senderId],
    references: [users.id],
  }),
  receiverUser: one(users, {
    fields: [usersMessaging.receiverId],
    references: [users.id],
  }),
  senderAdmin: one(admins, {
    fields: [usersMessaging.senderId],
    references: [admins.id],
  }),
  receiverAdmin: one(admins, {
    fields: [usersMessaging.receiverId],
    references: [admins.id],
  }),
}));

export const printerSubscriptionPlans = pgTable('printer_subscription_plans', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  price: numeric('price', { precision: 10, scale: 2 }).default('0.00').notNull(),
  durationType: varchar('duration_type', { length: 20, enum: ['monthly', 'yearly', 'lifetime'] }).notNull(),
  description: text('description'),
  features: text('features').array(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const printerSubscriptions = pgTable('printer_subscriptions', {
  id: serial('id').primaryKey(),
  printerId: uuid('printer_id').notNull(),
  planId: integer('plan_id').notNull().references(() => printerSubscriptionPlans.id),
  status: varchar('status', { length: 20, enum: ['active', 'expired', 'cancelled', 'pending'] }).default('pending').notNull(),
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date'),
  paymentStatus: varchar('payment_status', { length: 50 }),
  paymentId: varchar('payment_id', { length: 100 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => {
  return {
    printerIdx: index('idx_printer_subscriptions_printer').on(table.printerId),
    statusIdx: index('idx_printer_subscriptions_status').on(table.status),
  };
});

export const printerSubscriptionPlansRelations = relations(printerSubscriptionPlans, ({ many }) => ({
  subscriptions: many(printerSubscriptions),
}));

export const printerSubscriptionsRelations = relations(printerSubscriptions, ({ one }) => ({
  printer: one(printPressUsers, {
    fields: [printerSubscriptions.printerId],
    references: [printPressUsers.id],
  }),
  plan: one(printerSubscriptionPlans, {
    fields: [printerSubscriptions.planId],
    references: [printerSubscriptionPlans.id],
  }),
}));




