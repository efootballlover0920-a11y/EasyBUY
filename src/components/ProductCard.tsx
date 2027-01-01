import { Heart, ShoppingCart, Star } from 'lucide-react';
import { copy } from '../i18n';
import {
  formatTaka,
  getDiscountPercent,
  type Language,
  type Product,
} from '../types';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  lang: Language;
  isWishlisted: boolean;
  onOpen: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({
  product,
  lang,
  isWishlisted,
  onOpen,
  onToggleWishlist,
  onAddToCart,
}: ProductCardProps) {
  const t = copy[lang];
  const displayTitle = (lang === 'bn' && product.titleBn?.trim()) ? product.titleBn : product.title;
  const discount = getDiscountPercent(product.price, product.originalPrice);
  const outOfStock = product.stock <= 0;

  return (
    <article className="group bg-white border border-[#E4EAF2] rounded-2xl overflow-hidden flex flex-col h-full transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-square bg-[#F1F5F9] overflow-hidden">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="w-full h-full block text-left"
          aria-label={displayTitle}
        >
          <ProductImage
            imageUrl={product.imageUrl}
            mediaId={product.mediaId || product.mediaIds?.[0]}
            alt={displayTitle}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {discount > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-[#D92D20] text-white text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums">
            -{discount}%
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/95 border border-[#E4EAF2] flex items-center justify-center text-[#475569] hover:text-[#D12053] transition-colors"
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-[#D12053] text-[#D12053]' : ''}`}
          />
        </button>

        {outOfStock && (
          <div className="absolute inset-x-0 bottom-0 bg-[#0F172A]/80 text-white text-xs font-medium text-center py-1">
            {t.outOfStock}
          </div>
        )}
      </div>

      <div className="p-3 sm:p-3.5 flex flex-col flex-1">
        <button
          type="button"
          onClick={() => onOpen(product)}
          className="text-left text-sm font-semibold text-[#0F172A] leading-snug line-clamp-2 hover:text-[#0B5ED7] transition-colors min-h-[2.5rem]"
        >
          {displayTitle}
        </button>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B] tabular-nums">
          <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B] shrink-0" />
          <span>{(product.rating ?? 0).toFixed(1)}</span>
          <span aria-hidden="true">·</span>
          <span>
            {product.soldCount ?? 0} {t.soldLabel}
          </span>
        </div>

        <div className="mt-auto pt-3 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <div className="text-base sm:text-lg font-bold text-[#0B5ED7] leading-tight tabular-nums">
              {formatTaka(product.price)}
            </div>
            {discount > 0 && product.originalPrice ? (
              <div className="text-xs text-[#94A3B8] line-through tabular-nums">
                {formatTaka(product.originalPrice)}
              </div>
            ) : (
              <div className="text-xs text-transparent select-none" aria-hidden="true">
                -
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product)}
            aria-label={`${t.addToCart}: ${displayTitle}`}
            className="w-10 h-10 shrink-0 rounded-xl bg-[#0B5ED7] text-white flex items-center justify-center hover:bg-[#094BB0] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed active:scale-95 transition-all"
          >
            <ShoppingCart className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
