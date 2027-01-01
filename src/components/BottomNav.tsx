import { Heart, Home, LayoutGrid, ShoppingCart, User } from 'lucide-react';
import { copy } from '../i18n';
import type { AppTab, Language } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  cartCount: number;
  wishlistCount: number;
  lang: Language;
  onNavigate: (tab: AppTab) => void;
  onOpenCart: () => void;
}

export function BottomNav({
  activeTab,
  cartCount,
  wishlistCount,
  lang,
  onNavigate,
  onOpenCart,
}: BottomNavProps) {
  const t = copy[lang];

  const items: { id: AppTab; label: string; icon: typeof Home; count?: number; isCart?: boolean }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'categories', label: t.navCategories, icon: LayoutGrid },
    { id: 'wishlist', label: t.navWishlist, icon: Heart, count: wishlistCount },
    { id: 'cart', label: t.navCart, icon: ShoppingCart, count: cartCount, isCart: true },
    { id: 'profile', label: t.navProfile, icon: User },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4EAF2] pb-safe"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id || (item.id === 'profile' && activeTab === 'admin');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => (item.isCart ? onOpenCart() : onNavigate(item.id))}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                isActive ? 'text-[#0B5ED7]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                {item.count !== undefined && item.count > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0B5ED7] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.count > 99 ? '99+' : item.count}
                  </span>
                )}
              </span>
              <span className={`text-[11px] leading-tight truncate max-w-[68px] ${isActive ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
