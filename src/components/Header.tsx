import { ShoppingCart } from 'lucide-react';
import { copy } from '../i18n';
import type { AppTab, Language, StoreSettings } from '../types';
import { BrandMark } from './BrandMark';

interface HeaderProps {
  settings: StoreSettings;
  activeTab: AppTab;
  cartCount: number;
  isAdmin: boolean;
  lang: Language;
  onNavigate: (tab: AppTab) => void;
  onOpenCart: () => void;
  onToggleLang: () => void;
}

export function Header({
  settings,
  activeTab,
  cartCount,
  isAdmin,
  lang,
  onNavigate,
  onOpenCart,
  onToggleLang,
}: HeaderProps) {
  const t = copy[lang];

  return (
    <>
      {/* Desktop: clean 3-zone top bar */}
      <header className="hidden lg:block sticky top-0 z-40 bg-white border-b border-[#E4EAF2]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-xl font-bold tracking-tight text-[#0B5ED7] whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <BrandMark size="sm" />
            <span>{settings.storeName}</span>
          </button>

          <nav className="flex items-center gap-7 text-sm font-medium text-[#475569]" aria-label="Primary">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'home'
                  ? 'border-[#0B5ED7] text-[#0B5ED7] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              {t.navHome}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'categories'
                  ? 'border-[#0B5ED7] text-[#0B5ED7] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              {t.navCategories}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'wishlist'
                  ? 'border-[#0B5ED7] text-[#0B5ED7] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              {t.navWishlist}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'profile'
                  ? 'border-[#0B5ED7] text-[#0B5ED7] font-semibold'
                  : 'border-transparent hover:text-[#0F172A]'
              }`}
            >
              {t.navProfile}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeTab === 'admin'
                    ? 'border-[#0B5ED7] text-[#0B5ED7] font-semibold'
                    : 'border-transparent hover:text-[#0F172A]'
                }`}
              >
                {t.navAdmin}
              </button>
            )}
          </nav>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>
              {t.navCart} ({cartCount})
            </span>
          </button>
        </div>
      </header>

      {/* Mobile: compact EasyBuy blue top app bar */}
      <header className="lg:hidden sticky top-0 z-40 bg-[#0B5ED7] text-white">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 min-w-0"
          >
            <BrandMark size="sm" inverted />
            <span className="text-base font-bold tracking-tight truncate">
              {settings.storeName}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[36px]"
          >
            {t.switchLang}
          </button>
        </div>
      </header>
    </>
  );
}
