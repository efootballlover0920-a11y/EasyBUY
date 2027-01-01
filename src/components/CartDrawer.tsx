import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { copy } from '../i18n';
import {
  formatTaka,
  type CartItem,
  type DeliveryZone,
  type Language,
  type StoreSettings,
} from '../types';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  deliveryZone: DeliveryZone;
  lang: Language;
  onClose: () => void;
  onChangeZone: (zone: DeliveryZone) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemove: (productId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  settings,
  deliveryZone,
  lang,
  onClose,
  onChangeZone,
  onUpdateQty,
  onRemove,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const t = copy[lang];
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = items.length > 0 ? (deliveryZone === 'dhaka' ? settings.deliveryDhaka : settings.deliveryOutside) : 0;
  const total = subtotal + deliveryFee;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.cartTitle}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E4EAF2] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#0F172A] tabular-nums">
            {t.cartTitle} ({items.reduce((sum, i) => sum + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-[#EEF4FF] text-[#0B5ED7] flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-[#0F172A]">{t.cartEmptyTitle}</h3>
              <p className="mt-1.5 text-sm text-[#64748B] max-w-xs leading-relaxed">
                {t.cartEmptyDesc}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-5 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
              >
                {t.browseStore}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const displayTitle = lang === 'bn' && item.titleBn?.trim() ? item.titleBn : item.title;
                return (
                  <div
                    key={item.productId}
                    className="flex gap-3 p-3 rounded-2xl border border-[#E4EAF2] bg-[#FAFBFD]"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#EEF3F9] shrink-0">
                      <ProductImage
                        imageUrl={item.imageUrl}
                        mediaId={item.mediaId}
                        alt={displayTitle}
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#0F172A] line-clamp-2 leading-snug">
                          {displayTitle}
                        </p>
                        <button
                          type="button"
                          onClick={() => onRemove(item.productId)}
                          aria-label={`${t.remove}: ${displayTitle}`}
                          className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0B5ED7] tabular-nums">
                          {formatTaka(item.price * item.quantity)}
                        </span>
                        <div className="inline-flex items-center border border-[#E4EAF2] bg-white rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, -1)}
                            className="w-8 h-8 flex items-center justify-center hover:bg-[#F1F5F9]"
                            aria-label="Decrease"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.productId, 1)}
                            disabled={item.quantity >= Math.max(1, item.stock)}
                            className="w-8 h-8 flex items-center justify-center hover:bg-[#F1F5F9] disabled:opacity-40"
                            aria-label="Increase"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="pt-3">
                <div className="text-xs font-semibold text-[#475569] mb-2">{t.deliveryFee}</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeZone('dhaka')}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition-colors ${
                      deliveryZone === 'dhaka'
                        ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7]'
                        : 'border-[#E4EAF2] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div>{t.deliveryDhaka}</div>
                    <div className="mt-0.5 tabular-nums font-bold">
                      {formatTaka(settings.deliveryDhaka)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeZone('outside')}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition-colors ${
                      deliveryZone === 'outside'
                        ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7]'
                        : 'border-[#E4EAF2] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div>{t.deliveryOutside}</div>
                    <div className="mt-0.5 tabular-nums font-bold">
                      {formatTaka(settings.deliveryOutside)}
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-5 py-4 border-t border-[#E4EAF2] bg-[#FAFBFD] shrink-0 pb-safe">
            <div className="space-y-1.5 text-sm mb-4">
              <div className="flex justify-between text-[#475569]">
                <span>{t.subtotal}</span>
                <span className="font-medium tabular-nums">{formatTaka(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>{t.deliveryFee}</span>
                <span className="font-medium tabular-nums">{formatTaka(deliveryFee)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#0F172A] pt-2 border-t border-[#E4EAF2]">
                <span>{t.total}</span>
                <span className="text-[#0B5ED7] tabular-nums">{formatTaka(total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3.5 px-4 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] active:scale-[0.99] transition-all"
            >
              {t.proceedCheckout}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
