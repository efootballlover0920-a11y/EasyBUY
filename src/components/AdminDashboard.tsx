import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { copy, getStatusClasses, statusLabels } from '../i18n';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clearCachedMedia,
  compressProductImage,
  formatBytes,
  primeMediaCache,
  type CompressedImage,
} from '../lib/imageUtils';
import { SAMPLE_PRODUCTS } from '../lib/sampleCatalog';
import {
  BD_PHONE_REGEX,
  CATEGORIES,
  LIMITS,
  formatTaka,
  generateId,
  getCategoryLabel,
  normalizeBdPhone,
  type Language,
  type Order,
  type OrderStatus,
  type Product,
  type StoreSettings,
} from '../types';
import { ProductImage } from './ProductImage';

interface AdminDashboardProps {
  user: User;
  products: Product[];
  settings: StoreSettings;
  lang: Language;
  onBack: () => void;
  onNotify: (msg: string) => void;
}

type AdminTab = 'products' | 'orders' | 'settings';

type PhotoSlot =
  | { kind: 'existing'; key: string; mediaId: string }
  | { kind: 'upload'; key: string; compressed: CompressedImage };

export function AdminDashboard({
  user,
  products,
  settings,
  lang,
  onBack,
  onNotify,
}: AdminDashboardProps) {
  const t = copy[lang];
  const [tab, setTab] = useState<AdminTab>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [seeding, setSeeding] = useState(false);

  // Product Form State
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [title, setTitle] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionBn, setDescriptionBn] = useState('');
  const [category, setCategory] = useState('electronics');
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [legacyImageUrl, setLegacyImageUrl] = useState('');
  const [photos, setPhotos] = useState<PhotoSlot[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [isFlashSale, setIsFlashSale] = useState(false);
  const [isFeatured, setIsFeatured] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [productError, setProductError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Settings Form State
  const [storeName, setStoreName] = useState(settings.storeName);
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [taglineBn, setTaglineBn] = useState(settings.taglineBn);
  const [taglineEn, setTaglineEn] = useState(settings.taglineEn);
  const [bkashNumber, setBkashNumber] = useState(settings.bkashNumber);
  const [nagadNumber, setNagadNumber] = useState(settings.nagadNumber);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [deliveryDhaka, setDeliveryDhaka] = useState(String(settings.deliveryDhaka));
  const [deliveryOutside, setDeliveryOutside] = useState(String(settings.deliveryOutside));
  const [announcementBn, setAnnouncementBn] = useState(settings.announcementBn);
  const [announcementEn, setAnnouncementEn] = useState(settings.announcementEn);
  const [settingsError, setSettingsError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  // Sync settings form when Firestore updates
  useEffect(() => {
    setStoreName(settings.storeName);
    setOwnerName(settings.ownerName);
    setTaglineBn(settings.taglineBn);
    setTaglineEn(settings.taglineEn);
    setBkashNumber(settings.bkashNumber);
    setNagadNumber(settings.nagadNumber);
    setSupportPhone(settings.supportPhone);
    setDeliveryDhaka(String(settings.deliveryDhaka));
    setDeliveryOutside(String(settings.deliveryOutside));
    setAnnouncementBn(settings.announcementBn);
    setAnnouncementEn(settings.announcementEn);
  }, [settings]);

  // Live orders listener for admin (bounded to 100)
  useEffect(() => {
    const q = query(collection(db, 'orders'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: Order[] = snap.docs.map((d) => ({
          ...(d.data() as Order),
          id: d.id,
        }));
        list.sort((a, b) => {
          const tA = a.createdAt && 'toMillis' in a.createdAt ? a.createdAt.toMillis() : 0;
          const tB = b.createdAt && 'toMillis' in b.createdAt ? b.createdAt.toMillis() : 0;
          return tB - tA;
        });
        setOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
    );
    return unsubscribe;
  }, []);

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;

  const openNewProductForm = () => {
    setEditingProduct(null);
    setTitle('');
    setTitleBn('');
    setDescription('');
    setDescriptionBn('');
    setCategory('electronics');
    setPrice('');
    setOriginalPrice('');
    setStock('10');
    setLegacyImageUrl('');
    setPhotos([]);
    setIsFlashSale(false);
    setIsFeatured(true);
    setIsActive(true);
    setProductError('');
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    const existingIds =
      p.mediaIds && p.mediaIds.length > 0
        ? p.mediaIds.slice(0, LIMITS.maxProductImages)
        : p.mediaId
          ? [p.mediaId]
          : [];
    setEditingProduct(p);
    setTitle(p.title);
    setTitleBn(p.titleBn || '');
    setDescription(p.description || '');
    setDescriptionBn(p.descriptionBn || '');
    setCategory(p.category);
    setPrice(String(p.price));
    setOriginalPrice(p.originalPrice ? String(p.originalPrice) : '');
    setStock(String(p.stock));
    setLegacyImageUrl(existingIds.length === 0 ? p.imageUrl || '' : '');
    setPhotos(existingIds.map((mediaId) => ({ kind: 'existing', key: `ex_${mediaId}`, mediaId })));
    setIsFlashSale(p.isFlashSale);
    setIsFeatured(p.isFeatured);
    setIsActive(p.isActive);
    setProductError('');
    setShowProductForm(true);
  };

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remainingSlots = LIMITS.maxProductImages - photos.length;
    if (remainingSlots <= 0) {
      setProductError(t.maxFourPhotos);
      return;
    }

    setProductError('');
    setCompressing(true);
    const toProcess = incoming.slice(0, remainingSlots);
    const skippedCount = incoming.length - toProcess.length;

    try {
      const added: PhotoSlot[] = [];
      let failedOne = false;
      // Process sequentially to stay memory-friendly for very large (20–50MB+) photos
      for (const file of toProcess) {
        try {
          const compressed = await compressProductImage(file);
          added.push({
            kind: 'upload',
            key: generateId('up'),
            compressed,
          });
        } catch {
          failedOne = true;
        }
      }

      if (added.length > 0) {
        setPhotos((prev) => [...prev, ...added].slice(0, LIMITS.maxProductImages));
        setLegacyImageUrl('');
      }
      if (failedOne) {
        setProductError(t.errInvalidImage);
      } else if (skippedCount > 0) {
        setProductError(t.maxFourPhotos);
      }
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await processSelectedFiles(e.target.files);
    }
  };

  const handleDropPhotos = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processSelectedFiles(e.dataTransfer.files);
    }
  };

  const handleRemovePhoto = (key: string) => {
    setPhotos((prev) => prev.filter((item) => item.key !== key));
  };

  const handleSetCoverPhoto = (key: string) => {
    setPhotos((prev) => {
      const target = prev.find((item) => item.key === key);
      if (!target) return prev;
      return [target, ...prev.filter((item) => item.key !== key)];
    });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductError('');

    const cleanTitle = title.trim().slice(0, LIMITS.titleMax);
    const cleanPrice = Number(price);
    const cleanOrigPrice = originalPrice.trim() ? Number(originalPrice) : 0;
    const cleanStock = Math.max(0, Math.floor(Number(stock)));

    if (!cleanTitle || !Number.isFinite(cleanPrice) || cleanPrice < 0 || cleanPrice > LIMITS.maxPrice) {
      setProductError(t.errRequiredFields);
      return;
    }

    setSavingProduct(true);
    const productId = editingProduct ? editingProduct.id : generateId('prod');
    const previousIds = editingProduct
      ? Array.from(
          new Set([
            ...(editingProduct.mediaIds || []),
            ...(editingProduct.mediaId ? [editingProduct.mediaId] : []),
          ])
        )
      : [];

    try {
      const finalMediaIds: string[] = [];
      for (const slot of photos.slice(0, LIMITS.maxProductImages)) {
        if (slot.kind === 'existing') {
          finalMediaIds.push(slot.mediaId);
        } else {
          const mediaId = generateId('img');
          await setDoc(doc(db, 'productMedia', mediaId), {
            id: mediaId,
            dataUrl: slot.compressed.dataUrl,
            mimeType: slot.compressed.mimeType,
            uploadedBy: user.uid,
            createdAt: serverTimestamp(),
          });
          primeMediaCache(mediaId, slot.compressed.dataUrl);
          finalMediaIds.push(mediaId);
        }
      }

      const payload: Record<string, unknown> = {
        id: productId,
        title: cleanTitle,
        category: category.slice(0, LIMITS.categoryMax),
        price: cleanPrice,
        stock: Number.isFinite(cleanStock) ? Math.min(cleanStock, LIMITS.maxStock) : 0,
        isFlashSale,
        isFeatured,
        isActive,
        rating: editingProduct?.rating ?? 0,
        reviewCount: editingProduct?.reviewCount ?? 0,
        soldCount: editingProduct?.soldCount ?? 0,
        updatedAt: serverTimestamp(),
      };

      if (titleBn.trim()) payload.titleBn = titleBn.trim().slice(0, LIMITS.titleMax);
      else if (editingProduct) payload.titleBn = deleteField();
      if (description.trim()) payload.description = description.trim().slice(0, LIMITS.descriptionMax);
      else if (editingProduct) payload.description = deleteField();
      if (descriptionBn.trim()) payload.descriptionBn = descriptionBn.trim().slice(0, LIMITS.descriptionMax);
      else if (editingProduct) payload.descriptionBn = deleteField();
      if (Number.isFinite(cleanOrigPrice) && cleanOrigPrice > cleanPrice) {
        payload.originalPrice = cleanOrigPrice;
      } else if (editingProduct) {
        payload.originalPrice = deleteField();
      }

      if (finalMediaIds.length > 0) {
        payload.mediaId = finalMediaIds[0];
        payload.mediaIds = finalMediaIds;
        if (editingProduct) payload.imageUrl = deleteField();
      } else if (legacyImageUrl) {
        payload.imageUrl = legacyImageUrl;
        if (editingProduct) {
          payload.mediaId = deleteField();
          payload.mediaIds = deleteField();
        }
      } else if (editingProduct) {
        payload.mediaId = deleteField();
        payload.mediaIds = deleteField();
        payload.imageUrl = deleteField();
      }

      if (editingProduct) {
        await updateDoc(doc(db, 'products', productId), payload);
      } else {
        payload.createdBy = user.uid;
        payload.createdAt = serverTimestamp();
        await setDoc(doc(db, 'products', productId), payload);
      }

      // Clean up any removed media documents from Firestore
      const keptSet = new Set(finalMediaIds);
      for (const oldId of previousIds) {
        if (!keptSet.has(oldId)) {
          clearCachedMedia(oldId);
          deleteDoc(doc(db, 'productMedia', oldId)).catch(() => {});
        }
      }

      setShowProductForm(false);
      setPhotos([]);
      onNotify(t.save);
    } catch (err) {
      handleFirestoreError(
        err,
        editingProduct ? OperationType.UPDATE : OperationType.CREATE,
        `products/${productId}`
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await deleteDoc(doc(db, 'products', product.id));
      const allIds = new Set<string>([
        ...(product.mediaIds || []),
        ...(product.mediaId ? [product.mediaId] : []),
      ]);
      for (const mediaId of allIds) {
        clearCachedMedia(mediaId);
        deleteDoc(doc(db, 'productMedia', mediaId)).catch(() => {});
      }
      onNotify(t.delete);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
    }
  };

  const handleLoadSamples = async () => {
    setSeeding(true);
    try {
      for (const sample of SAMPLE_PRODUCTS) {
        const ref = doc(db, 'products', sample.id);
        await setDoc(ref, {
          ...sample,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      onNotify(`${SAMPLE_PRODUCTS.length} ${t.productsCount}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSeeding(false);
    }
  };

  const handleUpdateOrder = async (
    order: Order,
    updates: Partial<Pick<Order, 'status' | 'paymentVerified' | 'adminNote'>>
  ) => {
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        ...updates,
        updatedAt: serverTimestamp(),
      });
      onNotify(t.save);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError('');
    const cleanBkash = normalizeBdPhone(bkashNumber);
    const cleanNagad = normalizeBdPhone(nagadNumber);
    const feeDhaka = Math.max(0, Math.min(LIMITS.maxDeliveryFee, Number(deliveryDhaka) || 0));
    const feeOutside = Math.max(0, Math.min(LIMITS.maxDeliveryFee, Number(deliveryOutside) || 0));

    if (!storeName.trim()) {
      setSettingsError(t.errRequiredFields);
      return;
    }
    if (!BD_PHONE_REGEX.test(cleanBkash) || !BD_PHONE_REGEX.test(cleanNagad)) {
      setSettingsError(t.errInvalidPhone);
      return;
    }

    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'storeSettings', 'main'), {
        storeName: storeName.trim().slice(0, LIMITS.storeNameMax),
        ownerName: ownerName.trim().slice(0, LIMITS.ownerNameMax),
        taglineBn: taglineBn.trim().slice(0, LIMITS.taglineMax),
        taglineEn: taglineEn.trim().slice(0, LIMITS.taglineMax),
        bkashNumber: cleanBkash,
        nagadNumber: cleanNagad,
        supportPhone: supportPhone.trim().slice(0, 20),
        deliveryDhaka: feeDhaka,
        deliveryOutside: feeOutside,
        announcementBn: announcementBn.trim().slice(0, LIMITS.announcementMax),
        announcementEn: announcementEn.trim().slice(0, LIMITS.announcementMax),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      onNotify(t.settingsSaved);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeSettings/main');
    } finally {
      setSavingSettings(false);
    }
  };

  const filteredOrders =
    orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-28 lg:pb-14">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white border border-[#E4EAF2] flex items-center justify-center text-[#334155] hover:border-[#0B5ED7] hover:text-[#0B5ED7]"
            aria-label={t.back}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
              {settings.storeName} {t.adminCardTitle}
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">{t.adminCardSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewProductForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{t.addProduct}</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-white border border-[#E4EAF2] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64748B]">{t.adminKpiOrders}</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">{orders.length}</div>
        </div>
        <div className="bg-white border border-[#E4EAF2] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64748B]">{t.adminKpiRevenue}</div>
          <div className="text-2xl font-bold text-[#0B5ED7] mt-1 tabular-nums">
            {formatTaka(totalRevenue)}
          </div>
        </div>
        <div className="bg-white border border-[#E4EAF2] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64748B]">{t.adminKpiPending}</div>
          <div className="text-2xl font-bold text-[#B45309] mt-1 tabular-nums">
            {pendingOrdersCount}
          </div>
        </div>
        <div className="bg-white border border-[#E4EAF2] rounded-2xl p-4">
          <div className="text-xs font-medium text-[#64748B]">{t.adminKpiProducts}</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {products.length}
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#E9EFF7] rounded-xl w-full sm:w-fit mb-6 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
            tab === 'products' ? 'bg-white text-[#0B5ED7] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>{t.adminTabProducts}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
            tab === 'orders' ? 'bg-white text-[#0B5ED7] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>
            {t.adminTabOrders} ({orders.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
            tab === 'settings' ? 'bg-white text-[#0B5ED7] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>{t.adminTabSettings}</span>
        </button>
      </div>

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div className="space-y-4">
          {products.length === 0 ? (
            <div className="bg-white border border-[#E4EAF2] rounded-2xl p-10 text-center">
              <Upload className="w-10 h-10 text-[#0B5ED7] mx-auto mb-3" />
              <h2 className="text-lg font-bold text-[#0F172A]">{t.emptyStoreTitle}</h2>
              <p className="mt-1 text-sm text-[#64748B] max-w-md mx-auto">{t.emptyStoreDesc}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={openNewProductForm}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0]"
                >
                  <Plus className="w-4 h-4" />
                  {t.addProduct}
                </button>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleLoadSamples}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#334155] text-sm font-semibold hover:bg-[#F8FAFC] disabled:opacity-50"
                >
                  <Package className="w-4 h-4 text-[#0B5ED7]" />
                  {seeding ? t.loadingSamples : t.loadSampleProducts}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-[#E4EAF2] rounded-2xl p-3.5 flex gap-3.5 items-start"
                >
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-[#F1F5F9] shrink-0">
                    <ProductImage
                      imageUrl={p.imageUrl}
                      mediaId={p.mediaId || p.mediaIds?.[0]}
                      alt={p.title}
                    />
                    {p.mediaIds && p.mediaIds.length > 1 && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-[#0F172A]/75 text-white text-[10px] font-bold tabular-nums">
                        {p.mediaIds.length}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-[#0F172A] truncate">
                      {lang === 'bn' && p.titleBn ? p.titleBn : p.title}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5 truncate">
                      {getCategoryLabel(p.category, lang)} · {p.stock} {t.stockLeft}
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
                      <span className="text-sm font-bold text-[#0B5ED7]">{formatTaka(p.price)}</span>
                      {p.originalPrice ? (
                        <span className="text-xs text-[#94A3B8] line-through">
                          {formatTaka(p.originalPrice)}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => openEditProductForm(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF4FF] text-[#0B5ED7] font-semibold hover:bg-[#DCE9FF]"
                      >
                        <Edit3 className="w-3 h-3" />
                        {t.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEF2F2] text-[#B91C1C] font-semibold hover:bg-[#FEE2E2]"
                      >
                        <Trash2 className="w-3 h-3" />
                        {t.delete}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(['all', 'pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderFilter(st)}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    orderFilter === st
                      ? 'bg-[#0B5ED7] text-white border-[#0B5ED7]'
                      : 'bg-white text-[#475569] border-[#E4EAF2] hover:border-[#CBD5E1]'
                  }`}
                >
                  {st === 'all' ? t.allCategories : statusLabels[st][lang]}
                </button>
              )
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#E4EAF2] rounded-2xl p-10 text-center text-sm text-[#64748B]">
              {t.noOrdersTitle}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-[#E4EAF2] rounded-2xl p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#E4EAF2]">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-base font-bold text-[#0F172A] font-mono tabular-nums">
                          {order.orderCode}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md border text-xs font-semibold ${getStatusClasses(
                            order.status
                          )}`}
                        >
                          {statusLabels[order.status][lang]}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            order.paymentVerified ? 'text-[#047857]' : 'text-[#B45309]'
                          }`}
                        >
                          {order.paymentVerified ? t.paymentVerified : t.paymentPending}
                        </span>
                      </div>
                      <div className="mt-1 text-sm text-[#334155]">
                        <strong>{order.customerName}</strong> ·{' '}
                        <span className="tabular-nums">{order.customerPhone}</span>
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        {order.shippingAddress}, {order.city}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-bold text-[#0B5ED7] tabular-nums">
                        {formatTaka(order.totalAmount)}
                      </div>
                      <div className="text-xs font-semibold uppercase text-[#475569]">
                        {order.paymentMethod}
                      </div>
                      {order.paymentMethod !== 'cod' && (
                        <div className="text-xs text-[#334155] mt-0.5 font-mono tabular-nums">
                          {order.paymentSenderNumber} · {order.paymentTrxId}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-[#475569] space-y-1">
                    {order.items.map((item, idx) => (
                      <div key={`${order.id}_${idx}`} className="flex justify-between">
                        <span>
                          {item.title} × {item.quantity}
                        </span>
                        <span className="tabular-nums font-medium">
                          {formatTaka(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[#E4EAF2] flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label="Order status"
                      value={order.status}
                      onChange={(e) =>
                        handleUpdateOrder(order, { status: e.target.value as OrderStatus })
                      }
                      className="px-3 py-2 rounded-lg border border-[#D8E1EC] bg-white text-xs font-semibold text-[#0F172A]"
                    >
                      {(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map(
                        (s) => (
                          <option key={s} value={s}>
                            {statusLabels[s][lang]}
                          </option>
                        )
                      )}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateOrder(order, { paymentVerified: !order.paymentVerified })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        order.paymentVerified
                          ? 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                          : 'bg-[#ECFDF5] text-[#047857] hover:bg-[#D1FAE5]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {order.paymentVerified ? t.markUnverified : t.markVerified}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SETTINGS TAB */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl bg-white border border-[#E4EAF2] rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.storeNameLabel}
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.storeNameMax}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.ownerNameLabel}
              </label>
              <input
                type="text"
                maxLength={LIMITS.ownerNameMax}
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#F8FAFC] border border-[#E4EAF2]">
            <div>
              <label className="block text-xs font-bold text-[#D12053] mb-1">
                {t.bkashNumberLabel} *
              </label>
              <input
                type="tel"
                required
                maxLength={LIMITS.phoneMax}
                value={bkashNumber}
                onChange={(e) => setBkashNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#F8C8D7] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#C82D1A] mb-1">
                {t.nagadNumberLabel} *
              </label>
              <input
                type="tel"
                required
                maxLength={LIMITS.phoneMax}
                value={nagadNumber}
                onChange={(e) => setNagadNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#FBD0C9] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.supportPhoneLabel}
              </label>
              <input
                type="tel"
                maxLength={20}
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8E1EC] text-sm tabular-nums"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {t.deliveryDhaka} (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxDeliveryFee}
                  value={deliveryDhaka}
                  onChange={(e) => setDeliveryDhaka(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#D8E1EC] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#475569] mb-1">
                  {t.deliveryOutside} (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  max={LIMITS.maxDeliveryFee}
                  value={deliveryOutside}
                  onChange={(e) => setDeliveryOutside(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#D8E1EC] text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.taglineBnLabel}
              </label>
              <input
                type="text"
                maxLength={LIMITS.taglineMax}
                value={taglineBn}
                onChange={(e) => setTaglineBn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.taglineEnLabel}
              </label>
              <input
                type="text"
                maxLength={LIMITS.taglineMax}
                value={taglineEn}
                onChange={(e) => setTaglineEn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.announcementBnLabel}
              </label>
              <input
                type="text"
                maxLength={LIMITS.announcementMax}
                value={announcementBn}
                onChange={(e) => setAnnouncementBn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                {t.announcementEnLabel}
              </label>
              <input
                type="text"
                maxLength={LIMITS.announcementMax}
                value={announcementEn}
                onChange={(e) => setAnnouncementEn(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
          </div>

          {settingsError && (
            <p className="text-xs font-medium text-[#B91C1C]">{settingsError}</p>
          )}

          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {savingSettings ? t.saving : t.saveSettings}
          </button>
        </form>
      )}

      {/* ADD / EDIT PRODUCT MODAL (WITH REAL PHOTO UPLOAD) */}
      {showProductForm && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/55 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowProductForm(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full sm:max-w-2xl max-h-[94vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E4EAF2] flex items-center justify-between shrink-0">
              <h2 className="text-lg font-bold text-[#0F172A]">
                {editingProduct ? t.editProduct : t.addProduct}
              </h2>
              <button
                type="button"
                onClick={() => setShowProductForm(false)}
                aria-label={t.close}
                className="w-9 h-9 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="overflow-y-auto flex-1 p-5 space-y-4">
              {/* Direct 4-Photo Upload Zone (No URL Required, Any File Size) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropPhotos}
                className={`p-4 rounded-2xl border-2 border-dashed transition-colors space-y-3.5 ${
                  isDragging
                    ? 'border-[#0B5ED7] bg-[#EEF4FF]'
                    : 'border-[#B6C8E2] bg-[#F8FAFD]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                      <span>{t.productPhoto}</span>
                      <span className="text-xs font-semibold text-[#0B5ED7] tabular-nums">
                        {photos.length}/{LIMITS.maxProductImages}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      {t.photoHelpText}
                    </p>
                  </div>

                  {photos.length < LIMITS.maxProductImages && (
                    <button
                      type="button"
                      disabled={compressing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B5ED7] text-white text-xs font-semibold hover:bg-[#094BB0] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {compressing ? t.uploadingPhoto : t.uploadPhotoBtn}
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handlePhotoSelected}
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {photos.map((slot, idx) => (
                    <div
                      key={slot.key}
                      className={`relative aspect-square rounded-xl overflow-hidden bg-white border ${
                        idx === 0 ? 'border-[#0B5ED7] ring-2 ring-[#0B5ED7]/20' : 'border-[#E4EAF2]'
                      }`}
                    >
                      {slot.kind === 'upload' ? (
                        <img
                          src={slot.compressed.dataUrl}
                          alt={`Photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ProductImage mediaId={slot.mediaId} alt={`Photo ${idx + 1}`} />
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(slot.key)}
                        aria-label={t.remove}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#0F172A]/75 text-white flex items-center justify-center hover:bg-[#B91C1C] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>

                      {idx === 0 ? (
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#0B5ED7] text-white text-[10px] font-bold">
                          {t.coverLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCoverPhoto(slot.key)}
                          className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-white/95 text-[#0F172A] text-[10px] font-semibold hover:bg-[#0B5ED7] hover:text-white transition-colors shadow-xs"
                        >
                          {t.makeCover}
                        </button>
                      )}

                      {slot.kind === 'upload' && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0F172A]/70 text-white text-[10px] font-medium tabular-nums max-w-[72%] truncate">
                          {formatBytes(slot.compressed.originalBytes)} → {formatBytes(slot.compressed.approxBytes)}
                        </span>
                      )}
                    </div>
                  ))}

                  {photos.length === 0 && legacyImageUrl && (
                    <div className="relative aspect-square rounded-xl overflow-hidden bg-white border border-[#E4EAF2]">
                      <ProductImage imageUrl={legacyImageUrl} alt={title || 'Product'} />
                      <button
                        type="button"
                        onClick={() => setLegacyImageUrl('')}
                        aria-label={t.remove}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#0F172A]/75 text-white flex items-center justify-center hover:bg-[#B91C1C]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#0B5ED7] text-white text-[10px] font-bold">
                        {t.coverLabel}
                      </span>
                    </div>
                  )}

                  {Array.from({
                    length: Math.max(
                      0,
                      LIMITS.maxProductImages - photos.length - (photos.length === 0 && legacyImageUrl ? 1 : 0)
                    ),
                  }).map((_, emptyIdx) => (
                    <button
                      key={`slot_${emptyIdx}`}
                      type="button"
                      disabled={compressing}
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square rounded-xl border border-dashed border-[#CBD5E1] bg-white hover:border-[#0B5ED7] hover:bg-[#EEF4FF]/60 flex flex-col items-center justify-center gap-1 text-[#64748B] hover:text-[#0B5ED7] transition-colors disabled:opacity-50"
                    >
                      <Camera className="w-5 h-5" />
                      <span className="text-[11px] font-medium px-1 text-center leading-tight">
                        {t.addMorePhoto}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.productTitleEn} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.titleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.productTitleBn}
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.titleMax}
                    value={titleBn}
                    onChange={(e) => setTitleBn(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2 sm:col-span-2">
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.categoryLabel}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8E1EC] bg-white text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'bn' ? c.labelBn : c.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.priceLabel} *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={LIMITS.maxPrice}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8E1EC] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.originalPriceLabel}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={LIMITS.maxPrice}
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#D8E1EC] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.stockLabel} *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={LIMITS.maxStock}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.productDescEn}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={LIMITS.descriptionMax}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D8E1EC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.productDescBn}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={LIMITS.descriptionMax}
                    value={descriptionBn}
                    onChange={(e) => setDescriptionBn(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#D8E1EC] text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFlashSale}
                    onChange={(e) => setIsFlashSale(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5ED7]"
                  />
                  <span>{t.flashSaleToggle}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5ED7]"
                  />
                  <span>{t.featuredToggle}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5ED7]"
                  />
                  <span>{t.activeToggle}</span>
                </label>
              </div>

              {productError && (
                <p className="text-xs font-medium text-[#B91C1C]">{productError}</p>
              )}

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#D8E1EC] text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || compressing}
                  className="px-6 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] disabled:opacity-50"
                >
                  {savingProduct ? t.saving : t.saveProduct}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
