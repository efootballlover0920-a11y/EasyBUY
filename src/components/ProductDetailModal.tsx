import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingCart,
  Star,
  X,
} from 'lucide-react';
import { copy } from '../i18n';
import {
  formatTaka,
  getCategoryLabel,
  getDiscountPercent,
  type Language,
  type Product,
} from '../types';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  lang: Language;
  supportPhone?: string;
  isWishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
}

interface GallerySlide {
  key: string;
  mediaId?: string;
  imageUrl?: string;
}

export function ProductDetailModal({
  product,
  lang,
  supportPhone,
  isWishlisted,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [activeIndex, setActiveIndex] = useState(0);

  const slides: GallerySlide[] = useMemo(() => {
    if (!product) return [];
    const list: GallerySlide[] = [];
    if (product.mediaIds && product.mediaIds.length > 0) {
      product.mediaIds.slice(0, 4).forEach((id) => {
        list.push({ key: `m_${id}`, mediaId: id });
      });
    } else if (product.mediaId) {
      list.push({ key: `m_${product.mediaId}`, mediaId: product.mediaId });
    }
    if (list.length === 0 && product.imageUrl) {
      list.push({ key: `u_${product.id}`, imageUrl: product.imageUrl });
    }
    if (list.length === 0) {
      list.push({ key: `empty_${product.id}` });
    }
    return list;
  }, [product]);

  useEffect(() => {
    setQty(1);
    setActiveIndex(0);
  }, [product?.id]);

  if (!product) return null;

  const t = copy[lang];
  const title = (lang === 'bn' && product.titleBn?.trim()) ? product.titleBn : product.title;
  const description =
    (lang === 'bn' && product.descriptionBn?.trim())
      ? product.descriptionBn
      : product.description || '';
  const discount = getDiscountPercent(product.price, product.originalPrice);
  const outOfStock = product.stock <= 0;
  const maxQty = Math.max(1, Math.min(product.stock, 20));
  const safeIndex = Math.min(activeIndex, slides.length - 1);
  const currentSlide = slides[safeIndex];

  const handlePrev = () => setActiveIndex((i) => (i - 1 + slides.length) % slides.length);
  const handleNext = () => setActiveIndex((i) => (i + 1) % slides.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E4EAF2] shrink-0">
          <span className="text-xs font-medium text-[#64748B] truncate">
            {getCategoryLabel(product.category, lang)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto grid grid-cols-1 md:grid-cols-2">
          {/* Interactive Multi-Photo Gallery (up to 4 photos) */}
          <div className="bg-[#F8FAFC] flex flex-col">
            <div className="relative aspect-square bg-[#F1F5F9] overflow-hidden">
              <ProductImage
                imageUrl={currentSlide?.imageUrl}
                mediaId={currentSlide?.mediaId}
                alt={title}
              />
              {discount > 0 && (
                <span className="absolute top-3 left-3 bg-[#D92D20] text-white text-xs font-semibold px-2.5 py-1 rounded-lg tabular-nums">
                  -{discount}%
                </span>
              )}
              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous photo"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-[#E4EAF2] text-[#0F172A] flex items-center justify-center shadow-xs hover:bg-white"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next photo"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-[#E4EAF2] text-[#0F172A] flex items-center justify-center shadow-xs hover:bg-white"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#0F172A]/70 text-white text-[11px] font-semibold tabular-nums">
                    {safeIndex + 1} / {slides.length}
                  </span>
                </>
              )}
            </div>

            {slides.length > 1 && (
              <div className="p-3 grid grid-cols-4 gap-2 bg-white border-t border-[#E4EAF2]">
                {slides.map((slide, idx) => (
                  <button
                    key={slide.key}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Photo ${idx + 1}`}
                    className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                      idx === safeIndex
                        ? 'border-[#0B5ED7] ring-1 ring-[#0B5ED7]/25'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ProductImage
                      imageUrl={slide.imageUrl}
                      mediaId={slide.mediaId}
                      alt={`${title} ${idx + 1}`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-bold text-[#0F172A] leading-snug">{title}</h2>
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Wishlist"
                className="w-10 h-10 shrink-0 rounded-xl border border-[#E4EAF2] flex items-center justify-center text-[#475569] hover:text-[#D12053]"
              >
                <Heart
                  className={`w-5 h-5 ${isWishlisted ? 'fill-[#D12053] text-[#D12053]' : ''}`}
                />
              </button>
            </div>

            <div className="mt-2 flex items-center gap-2 text-xs text-[#64748B] tabular-nums">
              <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                {(product.rating ?? 0).toFixed(1)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {product.soldCount ?? 0} {t.soldLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className={outOfStock ? 'text-[#B91C1C] font-medium' : 'text-[#047857] font-medium'}>
                {outOfStock ? t.outOfStock : `${product.stock} ${t.stockLeft}`}
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-2xl font-bold text-[#0B5ED7] tabular-nums">
                {formatTaka(product.price)}
              </span>
              {discount > 0 && product.originalPrice ? (
                <span className="text-sm text-[#94A3B8] line-through tabular-nums">
                  {formatTaka(product.originalPrice)}
                </span>
              ) : null}
            </div>

            {description && (
              <div className="mt-5 pt-4 border-t border-[#E4EAF2]">
                <h3 className="text-xs font-semibold text-[#475569] mb-1.5">{t.description}</h3>
                <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                  {description}
                </p>
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-[#E4EAF2] flex items-center justify-between">
              <span className="text-sm font-medium text-[#334155]">{t.quantity}</span>
              <div className="inline-flex items-center border border-[#E4EAF2] rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  disabled={qty <= 1 || outOfStock}
                  className="w-10 h-10 flex items-center justify-center hover:bg-[#F1F5F9] disabled:opacity-40"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  disabled={qty >= maxQty || outOfStock}
                  className="w-10 h-10 flex items-center justify-center hover:bg-[#F1F5F9] disabled:opacity-40"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(product, qty);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-[#0B5ED7] text-[#0B5ED7] text-sm font-semibold hover:bg-[#EEF4FF] disabled:opacity-40 transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="truncate">{t.addToCart}</span>
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onBuyNow(product, qty);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] disabled:opacity-40 transition-colors"
              >
                <span className="truncate">{t.buyNow}</span>
              </button>
            </div>

            {supportPhone && (
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/${supportPhone.replace(/\D/g, '').startsWith('88') ? supportPhone.replace(/\D/g, '') : `88${supportPhone.replace(/\D/g, '')}`}?text=${encodeURIComponent(`${title} (${formatTaka(product.price)}) x${qty}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#15803D] text-xs font-semibold hover:bg-[#DCFCE7] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.orderOnWhatsapp}</span>
                </a>
                <a
                  href={`tel:${supportPhone.replace(/\D/g, '')}`}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#F8FAFC] border border-[#E4EAF2] text-[#334155] text-xs font-semibold hover:bg-[#EEF2F7] transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t.callToOrder}</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
