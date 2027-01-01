import type { Timestamp } from 'firebase/firestore';

export type Language = 'bn' | 'en';
export type PaymentMethod = 'bkash' | 'nagad' | 'cod';
export type DeliveryZone = 'dhaka' | 'outside';
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
export type AppTab = 'home' | 'categories' | 'wishlist' | 'cart' | 'profile' | 'admin';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'efootballlover0920@gmail.com';

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  idMax: 128,
  titleMax: 160,
  descriptionMax: 2000,
  categoryMax: 64,
  imageUrlMax: 2000,
  mediaDataUrlMax: 250000,
  storeNameMax: 80,
  taglineMax: 160,
  ownerNameMax: 80,
  announcementMax: 220,
  nameMax: 100,
  emailMax: 160,
  phoneMax: 15,
  addressLabelMax: 40,
  streetMax: 300,
  shippingAddressMax: 400,
  cityMax: 60,
  trxIdMax: 64,
  noteMax: 400,
  orderItemsMax: 30,
  maxProductImages: 4,
  maxPrice: 10000000,
  maxStock: 1000000,
  maxDeliveryFee: 5000,
} as const;

export const BD_PHONE_REGEX = /^01[0-9]{9}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const MEDIA_PREFIX = 'media:';

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeBdPhone(raw: string): string {
  const ascii = raw.replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] ?? d);
  return ascii.replace(/\D/g, '').slice(0, LIMITS.phoneMax);
}

export interface Product {
  id: string;
  title: string;
  titleBn?: string;
  description?: string;
  descriptionBn?: string;
  category: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl?: string;
  mediaId?: string;
  mediaIds?: string[];
  rating?: number;
  reviewCount?: number;
  soldCount?: number;
  isFlashSale: boolean;
  isFeatured: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface StoreSettings {
  storeName: string;
  taglineEn: string;
  taglineBn: string;
  ownerName: string;
  bkashNumber: string;
  nagadNumber: string;
  supportPhone: string;
  deliveryDhaka: number;
  deliveryOutside: number;
  announcementEn: string;
  announcementBn: string;
  updatedBy?: string;
  updatedAt?: Timestamp | Date | null;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'EasyBuy',
  taglineEn: 'Everything You Need, One Place.',
  taglineBn: 'আপনার প্রয়োজনীয় সবকিছু, এক জায়গায়।',
  ownerName: 'EasyBuy Official',
  bkashNumber: '01610573218',
  nagadNumber: '01790556116',
  supportPhone: '01610573218',
  deliveryDhaka: 60,
  deliveryOutside: 120,
  announcementEn: 'Fast delivery nationwide · Pay easily with bKash, Nagad or Cash on Delivery',
  announcementBn: 'সারাদেশে দ্রুত ডেলিভারি · বিকাশ, নগদ অথবা ক্যাশ অন ডেলিভারিতে সহজ পেমেন্ট',
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: 'customer' | 'admin';
  language: Language;
  promotionalNotifications: boolean;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface SavedAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  city: string;
  zone: DeliveryZone;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CartItem {
  productId: string;
  title: string;
  titleBn?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  stock: number;
  imageUrl?: string;
  mediaId?: string;
  category: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  price: number;
  quantity: number;
  imageUrl?: string;
  mediaId?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  deliveryZone: DeliveryZone;
  paymentMethod: PaymentMethod;
  paymentSenderNumber?: string;
  paymentTrxId?: string;
  paymentVerified: boolean;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  customerNote?: string;
  adminNote?: string;
  createdAt?: Timestamp | Date | null;
  updatedAt?: Timestamp | Date | null;
}

export interface CategoryDef {
  id: string;
  labelEn: string;
  labelBn: string;
  icon: 'electronics' | 'mobile' | 'headphones' | 'watch' | 'fashion' | 'home' | 'beauty' | 'other';
}

export const CATEGORIES: CategoryDef[] = [
  { id: 'electronics', labelEn: 'Electronics', labelBn: 'ইলেকট্রনিক্স', icon: 'electronics' },
  { id: 'mobile', labelEn: 'Mobile & Accessories', labelBn: 'মোবাইল ও অ্যাক্সেসরিজ', icon: 'mobile' },
  { id: 'headphones', labelEn: 'Headphones & Audio', labelBn: 'হেডফোন ও অডিও', icon: 'headphones' },
  { id: 'watches', labelEn: 'Smart Watches', labelBn: 'স্মার্ট ওয়াচ', icon: 'watch' },
  { id: 'fashion', labelEn: 'Fashion & Lifestyle', labelBn: 'ফ্যাশন ও লাইফস্টাইল', icon: 'fashion' },
  { id: 'home', labelEn: 'Home & Living', labelBn: 'হোম ও লিভিং', icon: 'home' },
  { id: 'beauty', labelEn: 'Beauty & Care', labelBn: 'বিউটি ও কেয়ার', icon: 'beauty' },
  { id: 'other', labelEn: 'Other', labelBn: 'অন্যান্য', icon: 'other' },
];

export function getCategoryLabel(categoryId: string, lang: Language): string {
  const found = CATEGORIES.find((c) => c.id === categoryId);
  if (found) return lang === 'bn' ? found.labelBn : found.labelEn;
  return categoryId;
}

export function formatTaka(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `৳${safe.toLocaleString('en-US')}`;
}

export function getDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price || originalPrice <= 0) return 0;
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, LIMITS.idMax);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export function generateOrderCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `EB-${num}`;
}
