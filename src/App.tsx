import { useEffect, useMemo, useState } from 'react';
import {
  Headphones,
  Heart,
  Home as HomeIcon,
  Laptop,
  Package,
  Search,
  Shirt,
  Smartphone,
  Star,
  Watch,
  X,
  Zap,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  getDoc,
} from 'firebase/firestore';
import { copy } from './i18n';
import {
  auth,
  checkIsAdmin,
  consumeGoogleRedirect,
  db,
  getAuthErrorCode,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  CATEGORIES,
  DEFAULT_STORE_SETTINGS,
  type AppTab,
  type CartItem,
  type CategoryDef,
  type DeliveryZone,
  type Language,
  type Order,
  type Product,
  type SavedAddress,
  type StoreSettings,
} from './types';
import { AdminDashboard } from './components/AdminDashboard';
import { BottomNav } from './components/BottomNav';
import { BrandMark } from './components/BrandMark';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProfileView } from './components/ProfileView';

const CART_STORAGE_KEY = 'easybuy_cart_v1';
const LANG_STORAGE_KEY = 'easybuy_lang_v1';
const GUEST_ORDERS_KEY = 'easybuy_guest_orders_v1';

function CategoryIcon({ icon }: { icon: CategoryDef['icon'] }) {
  switch (icon) {
    case 'electronics':
      return <Laptop className="w-5 h-5" />;
    case 'mobile':
      return <Smartphone className="w-5 h-5" />;
    case 'headphones':
      return <Headphones className="w-5 h-5" />;
    case 'watch':
      return <Watch className="w-5 h-5" />;
    case 'fashion':
      return <Shirt className="w-5 h-5" />;
    case 'home':
      return <HomeIcon className="w-5 h-5" />;
    case 'beauty':
      return <Star className="w-5 h-5" />;
    default:
      return <Package className="w-5 h-5" />;
  }
}

function StorefrontApp() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' || saved === 'bn' ? saved : 'bn';
    } catch {
      return 'bn';
    }
  });
  const t = copy[lang];

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [promoEnabled, setPromoEnabled] = useState(true);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [profileInitialSection, setProfileInitialSection] = useState<
    'menu' | 'orders' | 'addresses' | 'support'
  >('menu');

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [orders, setOrders] = useState<Order[]>([]);
  const [guestOrders, setGuestOrders] = useState<Order[]>(() => {
    try {
      const raw = localStorage.getItem(GUEST_ORDERS_KEY);
      return raw ? (JSON.parse(raw) as Order[]) : [];
    } catch {
      return [];
    }
  });
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('dhaka');
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  // Persist cart & language
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
    document.documentElement.lang = lang;
  }, [lang]);

  // Test Firestore connection once on boot, handle Google redirect result & sync canonical/og:url for SEO
  useEffect(() => {
    testConnection();
    consumeGoogleRedirect();
    const currentUrl = window.location.origin + window.location.pathname;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = currentUrl;
  }, []);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const adminStatus = await checkIsAdmin(currentUser);
        setIsAdmin(adminStatus);

        try {
          const userRef = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(userRef);
          if (!snap.exists() && currentUser.emailVerified && currentUser.email) {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: (currentUser.displayName || currentUser.email.split('@')[0]).slice(0, 100),
              email: currentUser.email.slice(0, 160),
              role: 'customer',
              language: lang,
              promotionalNotifications: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else if (snap.exists()) {
            const data = snap.data();
            if (typeof data.promotionalNotifications === 'boolean') {
              setPromoEnabled(data.promotionalNotifications);
            }
          }
        } catch {
          // Non-fatal profile sync error
        }
      } else {
        setIsAdmin(false);
        setWishlistIds(new Set());
        setOrders([]);
        setAddresses([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Public Store Settings listener (non-PII, includes bKash/Nagad numbers)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'storeSettings', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StoreSettings>;
          setSettings({
            ...DEFAULT_STORE_SETTINGS,
            ...data,
          });
        }
      },
      () => {
        // Keep DEFAULT_STORE_SETTINGS (with 01610573218 & 01790556116) on fallback
      }
    );
    return unsub;
  }, []);

  // Products catalog listener (admin sees all, shoppers query active only)
  useEffect(() => {
    if (!authReady) return;
    const productsQuery = isAdmin
      ? query(collection(db, 'products'), limit(100))
      : query(collection(db, 'products'), where('isActive', '==', true), limit(100));

    const unsub = onSnapshot(
      productsQuery,
      (snap) => {
        const list: Product[] = snap.docs.map((d) => ({
          ...(d.data() as Product),
          id: d.id,
        }));
        setProducts(list);
        setLoadingProducts(false);
      },
      (err) => {
        setLoadingProducts(false);
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );
    return unsub;
  }, [authReady, isAdmin]);

  // Authenticated user's wishlist, orders & addresses listeners
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const wishQuery = query(
      collection(db, 'users', uid, 'wishlist'),
      where('userId', '==', uid),
      limit(100)
    );
    const unsubWish = onSnapshot(
      wishQuery,
      (snap) => {
        setWishlistIds(new Set(snap.docs.map((d) => d.id)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/wishlist`)
    );

    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      limit(50)
    );
    const unsubOrders = onSnapshot(
      ordersQuery,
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

    const addrQuery = query(
      collection(db, 'users', uid, 'addresses'),
      where('userId', '==', uid),
      limit(20)
    );
    const unsubAddr = onSnapshot(
      addrQuery,
      (snap) => {
        setAddresses(snap.docs.map((d) => ({ ...(d.data() as SavedAddress), id: d.id })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/addresses`)
    );

    return () => {
      unsubWish();
      unsubOrders();
      unsubAddr();
    };
  }, [authReady, uid]);

  const handleToggleLang = async () => {
    const next: Language = lang === 'bn' ? 'en' : 'bn';
    setLang(next);
    if (user) {
      updateDoc(doc(db, 'users', user.uid), {
        language: next,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleTogglePromo = async (enabled: boolean) => {
    setPromoEnabled(enabled);
    if (user) {
      updateDoc(doc(db, 'users', user.uid), {
        promotionalNotifications: enabled,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleSignIn = async () => {
    setAuthErrorCode(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = getAuthErrorCode(err);
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithGoogleRedirect();
          return;
        } catch (redirErr) {
          setAuthErrorCode(getAuthErrorCode(redirErr));
        }
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthErrorCode(code);
      }
      setActiveTab('profile');
      showToast(
        code === 'auth/unauthorized-domain'
          ? t.authErrUnauthorizedDomain.slice(0, 75)
          : t.authErrGeneric
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthErrorCode(null);
    setActiveTab('home');
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + quantity) }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          title: product.title,
          titleBn: product.titleBn,
          price: product.price,
          originalPrice: product.originalPrice,
          quantity: Math.min(product.stock, quantity),
          stock: product.stock,
          imageUrl: product.imageUrl,
          mediaId: product.mediaId,
          category: product.category,
        },
      ];
    });
    showToast(t.addedToCart);
  };

  const handleBuyNow = (product: Product, quantity = 1) => {
    handleAddToCart(product, quantity);
    setCheckoutOpen(true);
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(Math.max(1, item.stock), item.quantity + delta) }
            : item
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleToggleWishlist = async (productId: string) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const ref = doc(db, 'users', user.uid, 'wishlist', productId);
    try {
      if (wishlistIds.has(productId)) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, {
          userId: user.uid,
          productId,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/wishlist/${productId}`);
    }
  };

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const catMatch = selectedCategory === 'all' || p.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.titleBn || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
  }, [activeProducts, searchTerm, selectedCategory]);

  const flashSaleProducts = useMemo(
    () => activeProducts.filter((p) => p.isFlashSale),
    [activeProducts]
  );

  const featuredProducts = useMemo(
    () => activeProducts.filter((p) => p.isFeatured),
    [activeProducts]
  );

  const wishlistProducts = useMemo(
    () => activeProducts.filter((p) => wishlistIds.has(p.id)),
    [activeProducts, wishlistIds]
  );

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0F172A]">
      <Header
        settings={settings}
        activeTab={activeTab}
        cartCount={cartCount}
        isAdmin={isAdmin}
        lang={lang}
        onNavigate={(tab) => {
          setProfileInitialSection('menu');
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenCart={() => setCartOpen(true)}
        onToggleLang={handleToggleLang}
      />

      <main className="flex-1">
        {/* HOME VIEW */}
        {activeTab === 'home' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 lg:pb-14 space-y-8">
            {/* Hero / Search / Announcement */}
            <section className="bg-[#0B5ED7] text-white rounded-3xl p-5 sm:p-8 lg:p-10 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="max-w-2xl">
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight [text-wrap:balance]">
                    {lang === 'bn' ? settings.taglineBn : settings.taglineEn}
                  </h1>
                  <p className="mt-2.5 text-sm sm:text-base text-white/90 leading-relaxed">
                    {lang === 'bn' ? settings.announcementBn : settings.announcementEn}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm font-medium text-white/95 tabular-nums">
                    <span>bKash: {settings.bkashNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>Nagad: {settings.nagadNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.codTitle}</span>
                  </div>
                </div>

                <div className="w-full lg:w-[400px] shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder={t.searchPlaceholder}
                      className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-white text-[#0F172A] placeholder:text-[#64748B] text-sm font-medium shadow-xs"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        aria-label={t.clearSearch}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="hidden lg:flex justify-end mt-3">
                    <button
                      type="button"
                      onClick={handleToggleLang}
                      className="text-xs font-semibold text-white/90 hover:text-white underline underline-offset-4"
                    >
                      {t.switchLang}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Horizontal Categories Row */}
            <section>
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-lg font-bold text-[#0F172A]">{t.categoriesTitle}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('categories')}
                  className="text-sm font-semibold text-[#0B5ED7] hover:underline"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.slice(0, 7).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.id);
                      setActiveTab('categories');
                    }}
                    className="flex flex-col items-center gap-2 min-w-[82px] sm:min-w-[100px] p-3 rounded-2xl bg-white border border-[#E4EAF2] hover:border-[#0B5ED7] hover:text-[#0B5ED7] transition-colors shrink-0"
                  >
                    <span className="w-11 h-11 rounded-xl bg-[#EEF4FF] text-[#0B5ED7] flex items-center justify-center">
                      <CategoryIcon icon={cat.icon} />
                    </span>
                    <span className="text-xs font-semibold text-[#334155] text-center leading-tight line-clamp-1">
                      {lang === 'bn' ? cat.labelBn : cat.labelEn}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Search Results OR Empty State OR Flash Sale + Featured */}
            {loadingProducts ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="bg-white border border-[#E4EAF2] rounded-2xl overflow-hidden animate-pulse"
                  >
                    <div className="aspect-square bg-[#E8EEF6]" />
                    <div className="p-3.5 space-y-2.5">
                      <div className="h-4 bg-[#E8EEF6] rounded w-3/4" />
                      <div className="h-3 bg-[#E8EEF6] rounded w-1/2" />
                      <div className="h-6 bg-[#E8EEF6] rounded w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activeProducts.length === 0 ? (
              <div className="bg-white border border-[#E4EAF2] rounded-3xl p-8 sm:p-12 text-center">
                <BrandMark size="lg" />
                <h2 className="mt-4 text-xl font-bold text-[#0F172A]">{t.emptyStoreTitle}</h2>
                <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
                  {t.emptyStoreDesc}
                </p>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('admin')}
                    className="mt-6 px-6 py-3 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
                  >
                    {t.emptyStoreAdminCta}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="mt-6 px-6 py-3 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
                  >
                    {t.signIn}
                  </button>
                )}
              </div>
            ) : searchTerm.trim() ? (
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-[#0F172A]">
                    "{searchTerm}" · {filteredProducts.length} {t.productsCount}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="text-sm font-semibold text-[#0B5ED7] hover:underline"
                  >
                    {t.clearSearch}
                  </button>
                </div>
                {filteredProducts.length === 0 ? (
                  <div className="bg-white border border-[#E4EAF2] rounded-2xl p-10 text-center">
                    <p className="text-base font-bold text-[#0F172A]">{t.emptySearchTitle}</p>
                    <p className="text-sm text-[#64748B] mt-1">{t.emptySearchDesc}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                    {filteredProducts.map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        lang={lang}
                        isWishlisted={wishlistIds.has(p.id)}
                        onOpen={setSelectedProduct}
                        onToggleWishlist={handleToggleWishlist}
                        onAddToCart={(prod) => handleAddToCart(prod, 1)}
                      />
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {flashSaleProducts.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                        <Zap className="w-5 h-5 text-[#D92D20] fill-[#D92D20]" />
                        <span>{t.flashSaleTitle}</span>
                      </h2>
                      <span className="text-xs font-bold text-[#D92D20]">{t.limitedBadge}</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                      {flashSaleProducts.map((p) => (
                        <ProductCard
                          key={p.id}
                          product={p}
                          lang={lang}
                          isWishlisted={wishlistIds.has(p.id)}
                          onOpen={setSelectedProduct}
                          onToggleWishlist={handleToggleWishlist}
                          onAddToCart={(prod) => handleAddToCart(prod, 1)}
                        />
                      ))}
                    </div>
                  </section>
                )}

                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-[#0F172A]">{t.featuredTitle}</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setActiveTab('categories');
                      }}
                      className="text-sm font-semibold text-[#0B5ED7] hover:underline"
                    >
                      {t.seeAll}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                    {(featuredProducts.length > 0 ? featuredProducts : activeProducts).map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        lang={lang}
                        isWishlisted={wishlistIds.has(p.id)}
                        onOpen={setSelectedProduct}
                        onToggleWishlist={handleToggleWishlist}
                        onAddToCart={(prod) => handleAddToCart(prod, 1)}
                      />
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* CATEGORIES VIEW */}
        {activeTab === 'categories' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-14 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="text-2xl font-bold text-[#0F172A]">{t.categoriesTitle}</h1>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E4EAF2] text-sm"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#0B5ED7] text-white'
                    : 'bg-white border border-[#E4EAF2] text-[#475569] hover:border-[#0B5ED7]'
                }`}
              >
                {t.allCategories}
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selectedCategory === cat.id
                      ? 'bg-[#0B5ED7] text-white'
                      : 'bg-white border border-[#E4EAF2] text-[#475569] hover:border-[#0B5ED7]'
                  }`}
                >
                  {lang === 'bn' ? cat.labelBn : cat.labelEn}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-[#E4EAF2] rounded-2xl p-12 text-center">
                <p className="text-base font-bold text-[#0F172A]">{t.emptySearchTitle}</p>
                <p className="text-sm text-[#64748B] mt-1">{t.emptySearchDesc}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {filteredProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    lang={lang}
                    isWishlisted={wishlistIds.has(p.id)}
                    onOpen={setSelectedProduct}
                    onToggleWishlist={handleToggleWishlist}
                    onAddToCart={(prod) => handleAddToCart(prod, 1)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* WISHLIST VIEW */}
        {activeTab === 'wishlist' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-14">
            <h1 className="text-2xl font-bold text-[#0F172A] mb-6 tabular-nums">
              {t.wishlistTitle} ({wishlistProducts.length})
            </h1>
            {wishlistProducts.length === 0 ? (
              <div className="bg-white border border-[#E4EAF2] rounded-3xl p-12 text-center max-w-lg mx-auto">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#EEF4FF] text-[#0B5ED7] flex items-center justify-center">
                  <Heart className="w-8 h-8" />
                </div>
                <h2 className="text-lg font-bold text-[#0F172A]">{t.wishlistEmptyTitle}</h2>
                <p className="mt-1.5 text-sm text-[#64748B]">
                  {user ? t.wishlistEmptyDesc : t.wishlistSignInDesc}
                </p>
                <button
                  type="button"
                  onClick={() => (user ? setActiveTab('home') : handleSignIn())}
                  className="mt-5 px-6 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
                >
                  {user ? t.browseStore : t.signIn}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                {wishlistProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    lang={lang}
                    isWishlisted={true}
                    onOpen={setSelectedProduct}
                    onToggleWishlist={handleToggleWishlist}
                    onAddToCart={(prod) => handleAddToCart(prod, 1)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* PROFILE VIEW */}
        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            isAdmin={isAdmin}
            authErrorCode={authErrorCode}
            orders={user ? orders : guestOrders}
            wishlistCount={wishlistProducts.length}
            addresses={addresses}
            settings={settings}
            promoEnabled={promoEnabled}
            lang={lang}
            initialSection={profileInitialSection}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onToggleLang={handleToggleLang}
            onTogglePromo={handleTogglePromo}
            onOpenAdmin={() => setActiveTab('admin')}
            onNotify={showToast}
          />
        )}

        {/* ADMIN DASHBOARD VIEW */}
        {activeTab === 'admin' && isAdmin && user && (
          <AdminDashboard
            user={user}
            products={products}
            settings={settings}
            lang={lang}
            onBack={() => setActiveTab('profile')}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Clean Footer (desktop & mobile) */}
      <footer className="hidden lg:block bg-white border-t border-[#E4EAF2] mt-10">
        <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between gap-4 text-xs text-[#64748B]">
          <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
            <BrandMark size="sm" />
            <span>{settings.storeName}</span>
            <span className="font-normal text-[#64748B]">
              · © {new Date().getFullYear()} {t.footerRights}
            </span>
          </div>
          <div className="tabular-nums font-medium text-[#475569]">
            bKash: {settings.bkashNumber} · Nagad: {settings.nagadNumber}
          </div>
        </div>
      </footer>

      <BottomNav
        activeTab={activeTab}
        cartCount={cartCount}
        wishlistCount={wishlistProducts.length}
        lang={lang}
        onNavigate={(tab) => {
          setProfileInitialSection('menu');
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenCart={() => setCartOpen(true)}
      />

      <ProductDetailModal
        product={selectedProduct}
        lang={lang}
        supportPhone={settings.supportPhone || settings.bkashNumber}
        isWishlisted={selectedProduct ? wishlistIds.has(selectedProduct.id) : false}
        onClose={() => setSelectedProduct(null)}
        onToggleWishlist={handleToggleWishlist}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        settings={settings}
        deliveryZone={deliveryZone}
        lang={lang}
        onClose={() => setCartOpen(false)}
        onChangeZone={setDeliveryZone}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        settings={settings}
        user={user}
        addresses={addresses}
        deliveryZone={deliveryZone}
        lang={lang}
        onClose={() => setCheckoutOpen(false)}
        onChangeZone={setDeliveryZone}
        onSignIn={handleSignIn}
        onOrderSuccess={(placedOrder) => {
          setCart([]);
          if (!user) {
            setGuestOrders((prev) => {
              const next = [placedOrder, ...prev].slice(0, 20);
              try {
                localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
              } catch {
                // ignore
              }
              return next;
            });
          }
        }}
        onViewOrders={() => {
          setProfileInitialSection('orders');
          setActiveTab('profile');
        }}
      />

      {/* Non-intrusive Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#0B1930] text-white text-xs font-semibold shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
