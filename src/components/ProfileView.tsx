import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  ChevronRight,
  Copy,
  Globe,
  Headphones,
  LogOut,
  MapPin,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { copy, getStatusClasses, statusLabels } from '../i18n';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BD_PHONE_REGEX,
  LIMITS,
  formatTaka,
  generateId,
  normalizeBdPhone,
  type DeliveryZone,
  type Language,
  type Order,
  type SavedAddress,
  type StoreSettings,
} from '../types';
import { BrandMark } from './BrandMark';

interface ProfileViewProps {
  user: User | null;
  isAdmin: boolean;
  authErrorCode: string | null;
  orders: Order[];
  wishlistCount: number;
  addresses: SavedAddress[];
  settings: StoreSettings;
  promoEnabled: boolean;
  lang: Language;
  initialSection?: 'menu' | 'orders' | 'addresses' | 'support';
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToggleLang: () => void;
  onTogglePromo: (enabled: boolean) => void;
  onOpenAdmin: () => void;
  onNotify: (msg: string) => void;
}

export function ProfileView({
  user,
  isAdmin,
  authErrorCode,
  orders,
  wishlistCount,
  addresses,
  settings,
  promoEnabled,
  lang,
  initialSection = 'menu',
  onSignIn,
  onSignOut,
  onToggleLang,
  onTogglePromo,
  onOpenAdmin,
  onNotify,
}: ProfileViewProps) {
  const t = copy[lang];
  const [section, setSection] = useState<'menu' | 'orders' | 'addresses' | 'support'>(initialSection);
  const [copiedDomain, setCopiedDomain] = useState(false);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState('');
  const [recipientName, setRecipientName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Dhaka');
  const [street, setStreet] = useState('');
  const [zone, setZone] = useState<DeliveryZone>('dhaka');
  const [addrError, setAddrError] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  const initials = (user?.displayName || user?.email || 'EB')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleCancelOrder = async (order: Order) => {
    if (!user || order.status !== 'pending') return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      onNotify(t.orderCancelled);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAddrError('');
    const cleanPhone = normalizeBdPhone(phone);
    if (!addrLabel.trim() || !recipientName.trim() || !city.trim() || street.trim().length < 3) {
      setAddrError(t.errRequiredFields);
      return;
    }
    if (!BD_PHONE_REGEX.test(cleanPhone)) {
      setAddrError(t.errInvalidPhone);
      return;
    }

    setSavingAddr(true);
    const id = generateId('addr');
    try {
      await setDoc(doc(db, 'users', user.uid, 'addresses', id), {
        id,
        userId: user.uid,
        label: addrLabel.trim().slice(0, LIMITS.addressLabelMax),
        recipientName: recipientName.trim().slice(0, LIMITS.nameMax),
        phone: cleanPhone,
        street: street.trim().slice(0, LIMITS.streetMax),
        city: city.trim().slice(0, LIMITS.cityMax),
        zone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowAddrForm(false);
      setAddrLabel('');
      setPhone('');
      setStreet('');
      onNotify(t.save);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/addresses/${id}`);
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'addresses', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/addresses/${id}`);
    }
  };

  if (section === 'orders') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6 pb-24 lg:pb-12">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-[#0F172A]">{t.orderHistory}</h2>
          <button
            type="button"
            onClick={() => setSection('menu')}
            className="text-sm font-semibold text-[#0B5ED7] hover:underline"
          >
            {t.back}
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white border border-[#E4EAF2] rounded-2xl p-10 text-center">
            <Package className="w-10 h-10 text-[#94A3B8] mx-auto mb-3" />
            <h3 className="text-base font-bold text-[#0F172A]">{t.noOrdersTitle}</h3>
            <p className="mt-1 text-sm text-[#64748B]">{t.noOrdersDesc}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="bg-white border border-[#E4EAF2] rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4EAF2]">
                  <div>
                    <div className="text-sm font-bold text-[#0F172A] font-mono tabular-nums">
                      {order.orderCode}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      {order.paymentMethod.toUpperCase()}
                      {order.paymentTrxId ? ` · TrxID: ${order.paymentTrxId}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${getStatusClasses(
                      order.status
                    )}`}
                  >
                    {statusLabels[order.status][lang]}
                  </span>
                </div>

                <div className="space-y-1.5 text-sm">
                  {order.items.map((item, idx) => (
                    <div key={`${order.id}_${idx}`} className="flex justify-between gap-2 text-[#334155]">
                      <span className="truncate">
                        {item.title} × {item.quantity}
                      </span>
                      <span className="tabular-nums font-medium shrink-0">
                        {formatTaka(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#E4EAF2] flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-[#0B5ED7] tabular-nums">
                    {t.total}: {formatTaka(order.totalAmount)}
                  </div>
                  {user && order.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(order)}
                      className="text-xs font-semibold text-[#B91C1C] hover:underline px-2 py-1"
                    >
                      {t.cancelOrder}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'addresses') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6 pb-24 lg:pb-12">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-[#0F172A]">{t.savedAddresses}</h2>
          <button
            type="button"
            onClick={() => setSection('menu')}
            className="text-sm font-semibold text-[#0B5ED7] hover:underline"
          >
            {t.back}
          </button>
        </div>

        {user && !showAddrForm && (
          <button
            type="button"
            onClick={() => setShowAddrForm(true)}
            className="mb-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0]"
          >
            <Plus className="w-4 h-4" />
            {t.addAddress}
          </button>
        )}

        {showAddrForm && (
          <form
            onSubmit={handleSaveAddress}
            className="mb-5 bg-white border border-[#E4EAF2] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F172A]">{t.addAddress}</h3>
              <button
                type="button"
                onClick={() => setShowAddrForm(false)}
                className="p-1 text-[#64748B]"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder={t.addressLabel}
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                maxLength={LIMITS.addressLabelMax}
                className="px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
              <input
                type="text"
                required
                placeholder={t.fullName}
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                maxLength={LIMITS.nameMax}
                className="px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
              <input
                type="tel"
                required
                placeholder="01XXXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={LIMITS.phoneMax}
                className="px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm tabular-nums"
              />
              <input
                type="text"
                required
                placeholder={t.city}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={LIMITS.cityMax}
                className="px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
              />
            </div>
            <textarea
              rows={2}
              required
              placeholder={t.fullAddress}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              maxLength={LIMITS.streetMax}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setZone('dhaka')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                  zone === 'dhaka'
                    ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7]'
                    : 'border-[#D8E1EC] text-[#475569]'
                }`}
              >
                {t.deliveryDhaka}
              </button>
              <button
                type="button"
                onClick={() => setZone('outside')}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
                  zone === 'outside'
                    ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7]'
                    : 'border-[#D8E1EC] text-[#475569]'
                }`}
              >
                {t.deliveryOutside}
              </button>
            </div>
            {addrError && <p className="text-xs text-[#B91C1C] font-medium">{addrError}</p>}
            <button
              type="submit"
              disabled={savingAddr}
              className="px-5 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] disabled:opacity-50"
            >
              {savingAddr ? t.saving : t.saveAddress}
            </button>
          </form>
        )}

        {addresses.length === 0 ? (
          <div className="bg-white border border-[#E4EAF2] rounded-2xl p-8 text-center text-sm text-[#64748B]">
            {t.noAddressesDesc}
          </div>
        ) : (
          <div className="space-y-3">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white border border-[#E4EAF2] rounded-2xl p-4 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-[#0F172A]">
                    {addr.label} · {addr.recipientName}
                  </div>
                  <div className="text-xs text-[#475569] mt-0.5 tabular-nums">{addr.phone}</div>
                  <div className="text-xs text-[#64748B] mt-1">
                    {addr.street}, {addr.city}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  aria-label={t.delete}
                  className="p-2 text-[#94A3B8] hover:text-[#B91C1C]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (section === 'support') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6 pb-24 lg:pb-12">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-[#0F172A]">{t.supportTitle}</h2>
          <button
            type="button"
            onClick={() => setSection('menu')}
            className="text-sm font-semibold text-[#0B5ED7] hover:underline"
          >
            {t.back}
          </button>
        </div>

        <div className="bg-white border border-[#E4EAF2] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-[#E4EAF2]">
            <div className="w-11 h-11 rounded-xl bg-[#EEF4FF] text-[#0B5ED7] flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-[#64748B]">{t.supportPhoneLabel}</div>
              <a
                href={`tel:${settings.supportPhone || settings.bkashNumber}`}
                className="text-base font-bold text-[#0F172A] tabular-nums hover:text-[#0B5ED7]"
              >
                {settings.supportPhone || settings.bkashNumber}
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-[#FDF2F6] border border-[#F8C8D7]">
              <div className="text-xs font-semibold text-[#D12053]">{t.bkashTitle}</div>
              <div className="text-lg font-bold text-[#0F172A] tabular-nums mt-0.5">
                {settings.bkashNumber}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#FEF4F2] border border-[#FBD0C9]">
              <div className="text-xs font-semibold text-[#C82D1A]">{t.nagadTitle}</div>
              <div className="text-lg font-bold text-[#0F172A] tabular-nums mt-0.5">
                {settings.nagadNumber}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-5 pb-24 lg:pb-12 space-y-4">
      {/* EasyBuy Blue Profile Hero Card */}
      <div className="bg-[#0B5ED7] text-white rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-4">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'User'}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border-2 border-white/40 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-white/20 text-white font-bold text-xl flex items-center justify-center shrink-0">
              {user ? initials : 'EB'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold truncate">
              {user ? user.displayName || user.email : t.guestTitle}
            </h1>
            <p className="text-sm text-white/85 truncate mt-0.5">
              {user ? user.email : t.guestDesc}
            </p>
            {user && (
              <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/95 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isAdmin ? t.ownerBadge : t.customerBadge}</span>
              </div>
            )}
          </div>
        </div>

        {user ? (
          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              type="button"
              onClick={() => setSection('orders')}
              className="bg-white/15 hover:bg-white/20 rounded-2xl py-3 px-4 text-center transition-colors"
            >
              <div className="text-2xl font-bold tabular-nums">{orders.length}</div>
              <div className="text-xs text-white/85 font-medium">{t.ordersStat}</div>
            </button>
            <div className="bg-white/15 rounded-2xl py-3 px-4 text-center">
              <div className="text-2xl font-bold tabular-nums">{wishlistCount}</div>
              <div className="text-xs text-white/85 font-medium">{t.wishlistStat}</div>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() => onSignIn()}
              className="w-full py-3 px-4 rounded-xl bg-white text-[#0B5ED7] text-sm font-bold hover:bg-[#EEF4FF] transition-colors"
            >
              {t.signIn}
            </button>
            <p className="text-[11px] text-white/85 text-center leading-snug">
              {t.adminAccessNote}
            </p>
          </div>
        )}
      </div>

      {/* Clear Auth Error Banner (e.g., unauthorized Vercel domain) */}
      {authErrorCode && !user && (
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-2xl p-4 space-y-2.5 text-sm text-[#991B1B]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#DC2626]" />
            <div className="space-y-2 min-w-0 flex-1">
              <p className="text-xs font-medium leading-relaxed">
                {authErrorCode === 'auth/unauthorized-domain'
                  ? t.authErrUnauthorizedDomain
                  : authErrorCode === 'auth/popup-blocked'
                    ? t.authErrPopupBlocked
                    : t.authErrGeneric}
              </p>
              {authErrorCode === 'auth/unauthorized-domain' && typeof window !== 'undefined' && (
                <div className="flex items-center justify-between gap-2 bg-white border border-[#FECACA] rounded-xl px-3 py-2">
                  <code className="text-xs font-bold text-[#0F172A] truncate">
                    {window.location.hostname}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(window.location.hostname);
                        setCopiedDomain(true);
                        setTimeout(() => setCopiedDomain(false), 1800);
                      } catch {
                        // ignore
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F172A] text-white text-[11px] font-semibold shrink-0"
                  >
                    {copiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedDomain ? t.copied : t.copyNumber}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verified Owner Admin Dashboard Banner (matches EasyBuy dark navy card) */}
      {isAdmin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="w-full bg-[#0B1930] hover:bg-[#13284A] text-white rounded-2xl p-4 sm:p-5 flex items-center gap-4 text-left transition-colors shadow-sm"
        >
          <BrandMark size="md" />
          <div className="flex-1 min-w-0">
            <div className="text-base font-bold">
              {settings.storeName} {t.adminCardTitle}
            </div>
            <div className="text-xs text-[#CBD5E1] mt-0.5 leading-snug">
              {t.adminCardSubtitle}
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#94A3B8] shrink-0" />
        </button>
      )}

      {/* Primary Profile Menu */}
      <div className="bg-white border border-[#E4EAF2] rounded-2xl divide-y divide-[#EEF2F7] overflow-hidden">
        <button
          type="button"
          onClick={() => setSection('orders')}
          className="w-full px-4 py-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] text-left transition-colors min-h-[58px]"
        >
          <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#334155] flex items-center justify-center shrink-0">
            <Package className="w-4 h-4" />
          </span>
          <span className="flex-1 text-sm font-semibold text-[#0F172A]">{t.orderHistory}</span>
          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
        </button>

        <button
          type="button"
          onClick={() => setSection('addresses')}
          className="w-full px-4 py-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] text-left transition-colors min-h-[58px]"
        >
          <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#334155] flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </span>
          <span className="flex-1 text-sm font-semibold text-[#0F172A]">{t.savedAddresses}</span>
          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
        </button>

        <button
          type="button"
          onClick={() => setSection('support')}
          className="w-full px-4 py-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] text-left transition-colors min-h-[58px]"
        >
          <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#334155] flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" />
          </span>
          <span className="flex-1 text-sm font-semibold text-[#0F172A]">{t.supportTitle}</span>
          <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
        </button>

        {user && (
          <button
            type="button"
            onClick={() => onSignOut()}
            className="w-full px-4 py-4 flex items-center gap-3.5 hover:bg-[#FEF2F2] text-left transition-colors min-h-[58px]"
          >
            <span className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center shrink-0">
              <LogOut className="w-4 h-4" />
            </span>
            <span className="flex-1 text-sm font-semibold text-[#B91C1C]">{t.signOut}</span>
          </button>
        )}
      </div>

      {/* Preferences Card */}
      <div className="bg-white border border-[#E4EAF2] rounded-2xl divide-y divide-[#EEF2F7] overflow-hidden">
        <button
          type="button"
          onClick={onToggleLang}
          className="w-full px-4 py-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] text-left transition-colors min-h-[58px]"
        >
          <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#334155] flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" />
          </span>
          <span className="flex-1 text-sm font-semibold text-[#0F172A]">{t.languageLabel}</span>
          <span className="text-xs font-semibold text-[#0B5ED7]">{t.switchLang}</span>
        </button>

        <div className="px-4 py-4 flex items-center gap-3.5 min-h-[58px]">
          <span className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-[#334155] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </span>
          <span className="flex-1 text-sm font-semibold text-[#0F172A]">
            {t.promoNotifications}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={promoEnabled}
            onClick={() => onTogglePromo(!promoEnabled)}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
              promoEnabled ? 'bg-[#0B5ED7]' : 'bg-[#CBD5E1]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                promoEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
