import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MessageCircle,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { copy } from '../i18n';
import { db } from '../lib/firebase';
import {
  BD_PHONE_REGEX,
  LIMITS,
  formatTaka,
  generateId,
  generateOrderCode,
  normalizeBdPhone,
  type CartItem,
  type DeliveryZone,
  type Language,
  type Order,
  type OrderItem,
  type PaymentMethod,
  type SavedAddress,
  type StoreSettings,
} from '../types';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  user: User | null;
  addresses: SavedAddress[];
  deliveryZone: DeliveryZone;
  lang: Language;
  onClose: () => void;
  onChangeZone: (zone: DeliveryZone) => void;
  onSignIn: () => Promise<void>;
  onOrderSuccess: (order: Order) => void;
  onViewOrders: () => void;
}

function getOrderErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    if (err.code === 'permission-denied') return `${fallback} (permission-denied)`;
    if (err.code === 'unavailable') return `${fallback} (offline)`;
    return `${fallback} (${err.code})`;
  }
  return fallback;
}

export function CheckoutModal({
  open,
  items,
  settings,
  user,
  addresses,
  deliveryZone,
  lang,
  onClose,
  onChangeZone,
  onSignIn,
  onOrderSuccess,
  onViewOrders,
}: CheckoutModalProps) {
  const t = copy[lang];
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState(deliveryZone === 'dhaka' ? 'Dhaka' : '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [user?.displayName, customerName]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = deliveryZone === 'dhaka' ? settings.deliveryDhaka : settings.deliveryOutside;
  const totalAmount = subtotal + deliveryFee;

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const applySavedAddress = (addr: SavedAddress) => {
    setCustomerName(addr.recipientName);
    setCustomerPhone(addr.phone);
    setCity(addr.city);
    setShippingAddress(addr.street);
    onChangeZone(addr.zone);
    setError('');
  };

  const handleClose = () => {
    setPlacedOrder(null);
    setError('');
    onClose();
  };

  const buildWhatsappHref = (order: Order) => {
    const waPhone = (settings.supportPhone || settings.bkashNumber || '01610573218').replace(/\D/g, '');
    const intl = waPhone.startsWith('88') ? waPhone : `88${waPhone}`;
    const lines = [
      `Order Code: ${order.orderCode}`,
      `Name: ${order.customerName}`,
      `Phone: ${order.customerPhone}`,
      `Address: ${order.shippingAddress}, ${order.city}`,
      `Payment: ${order.paymentMethod.toUpperCase()}${order.paymentTrxId ? ` (TrxID: ${order.paymentTrxId})` : ''}`,
      `Items: ${order.items.map((i) => `${i.title} x${i.quantity}`).join(', ')}`,
      `Total: ৳${order.totalAmount}`,
    ];
    return `https://wa.me/${intl}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) {
      setError(t.cartEmptyTitle);
      return;
    }

    const cleanName = customerName.trim().slice(0, LIMITS.nameMax);
    const cleanPhone = normalizeBdPhone(customerPhone);
    const cleanCity = city.trim().slice(0, LIMITS.cityMax);
    const cleanAddress = shippingAddress.trim().slice(0, LIMITS.shippingAddressMax);
    const cleanNote = customerNote.trim().slice(0, LIMITS.noteMax);
    const cleanSender = normalizeBdPhone(senderNumber);
    const cleanTrx = trxId.trim().slice(0, LIMITS.trxIdMax);

    if (!cleanName || !cleanCity || cleanAddress.length < 5) {
      setError(t.errRequiredFields);
      return;
    }
    if (!BD_PHONE_REGEX.test(cleanPhone)) {
      setError(t.errInvalidPhone);
      return;
    }
    if (paymentMethod !== 'cod') {
      if (!BD_PHONE_REGEX.test(cleanSender) || cleanTrx.length < 4) {
        setError(t.errPaymentDetails);
        return;
      }
    }

    setSubmitting(true);
    const orderId = generateId('ord');
    const orderCode = generateOrderCode();
    const orderItems: OrderItem[] = items.slice(0, LIMITS.orderItemsMax).map((i) => ({
      productId: i.productId,
      title: (lang === 'bn' && i.titleBn?.trim() ? i.titleBn : i.title).slice(0, LIMITS.titleMax),
      price: i.price,
      quantity: i.quantity,
      ...(i.imageUrl && i.imageUrl.length <= LIMITS.imageUrlMax ? { imageUrl: i.imageUrl } : {}),
      ...(i.mediaId ? { mediaId: i.mediaId } : {}),
    }));

    const isVerifiedSignedIn = Boolean(user && user.emailVerified);
    const payload: Record<string, unknown> = {
      id: orderId,
      orderCode,
      userId: isVerifiedSignedIn && user ? user.uid : 'guest',
      customerName: cleanName,
      customerPhone: cleanPhone,
      shippingAddress: cleanAddress,
      city: cleanCity,
      deliveryZone,
      paymentMethod,
      paymentVerified: false,
      items: orderItems,
      subtotal,
      deliveryFee,
      totalAmount,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (isVerifiedSignedIn && user?.email) {
      payload.customerEmail = user.email.slice(0, LIMITS.emailMax);
    }
    if (cleanNote) payload.customerNote = cleanNote;
    if (paymentMethod !== 'cod') {
      payload.paymentSenderNumber = cleanSender;
      payload.paymentTrxId = cleanTrx;
    }

    try {
      await setDoc(doc(db, 'orders', orderId), payload);
      const localOrder: Order = {
        id: orderId,
        orderCode,
        userId: isVerifiedSignedIn && user ? user.uid : 'guest',
        customerName: cleanName,
        customerEmail: isVerifiedSignedIn && user?.email ? user.email : undefined,
        customerPhone: cleanPhone,
        shippingAddress: cleanAddress,
        city: cleanCity,
        deliveryZone,
        paymentMethod,
        paymentSenderNumber: paymentMethod !== 'cod' ? cleanSender : undefined,
        paymentTrxId: paymentMethod !== 'cod' ? cleanTrx : undefined,
        paymentVerified: false,
        items: orderItems,
        subtotal,
        deliveryFee,
        totalAmount,
        status: 'pending',
        customerNote: cleanNote || undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setPlacedOrder(localOrder);
      onOrderSuccess(localOrder);
    } catch (err) {
      console.error('Order submit error:', err);
      setError(getOrderErrorMessage(err, t.orderFailedMsg));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F172A]/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={t.checkoutTitle}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[94vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E4EAF2] flex items-center justify-between shrink-0">
          <h2 className="text-lg font-bold text-[#0F172A]">{t.checkoutTitle}</h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {placedOrder ? (
          <div className="p-6 sm:p-8 text-center overflow-y-auto">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h3 className="text-xl font-bold text-[#0F172A]">{t.orderSuccessTitle}</h3>
            <p className="mt-2 text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
              {t.orderSuccessDesc}
            </p>
            <div className="mt-5 inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#EEF4FF] border border-[#C7DCFF]">
              <span className="text-xs font-medium text-[#475569]">{t.orderCodeLabel}:</span>
              <span className="text-base font-bold text-[#0B5ED7] font-mono tabular-nums">
                {placedOrder.orderCode}
              </span>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-2.5 justify-center">
              <a
                href={buildWhatsappHref(placedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#16A34A] text-white text-sm font-semibold hover:bg-[#15803D] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                {t.orderOnWhatsapp}
              </a>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onViewOrders();
                }}
                className="px-5 py-2.5 rounded-xl border border-[#0B5ED7] text-[#0B5ED7] text-sm font-semibold hover:bg-[#EEF4FF] transition-colors"
              >
                {t.viewOrderHistory}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="px-5 py-2.5 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] transition-colors"
              >
                {t.continueShopping}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 py-5 space-y-6">
            {!user && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#047857]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.guestOrderBadge}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSignIn()}
                  className="text-[11px] font-semibold text-[#0B5ED7] hover:underline whitespace-nowrap shrink-0"
                >
                  {t.signIn}
                </button>
              </div>
            )}

            {/* Saved Addresses */}
            {addresses.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#475569] mb-2">{t.savedAddresses}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className="p-3 rounded-xl border border-[#E4EAF2] hover:border-[#0B5ED7] text-left transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A]">{addr.label}</span>
                        <span className="text-[11px] font-semibold text-[#0B5ED7]">{t.useAddress}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B] truncate">
                        {addr.recipientName} · {addr.phone}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Customer Details */}
            <section className="space-y-3">
              <h3 className="text-sm font-bold text-[#0F172A]">{t.customerDetails}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.fullName} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.nameMax}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm focus:border-[#0B5ED7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.phoneNumber} *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={18}
                    placeholder="01XXXXXXXXX"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm tabular-nums focus:border-[#0B5ED7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.city} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.cityMax}
                    value={city}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCity(val);
                      if (val.trim().toLowerCase() === 'dhaka') onChangeZone('dhaka');
                      else if (val.trim().length > 2) onChangeZone('outside');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm focus:border-[#0B5ED7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">
                    {t.deliveryFee}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeZone('dhaka')}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${
                        deliveryZone === 'dhaka'
                          ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7]'
                          : 'border-[#D8E1EC] text-[#475569]'
                      }`}
                    >
                      {t.deliveryDhaka} ({formatTaka(settings.deliveryDhaka)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeZone('outside')}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${
                        deliveryZone === 'outside'
                          ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7]'
                          : 'border-[#D8E1EC] text-[#475569]'
                      }`}
                    >
                      {t.deliveryOutside} ({formatTaka(settings.deliveryOutside)})
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {t.fullAddress} *
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={LIMITS.shippingAddressMax}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm focus:border-[#0B5ED7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">
                  {t.orderNote}
                </label>
                <input
                  type="text"
                  maxLength={LIMITS.noteMax}
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8E1EC] text-sm focus:border-[#0B5ED7]"
                />
              </div>
            </section>

            {/* Payment Method: bKash, Nagad, COD */}
            <section className="space-y-3 pt-4 border-t border-[#E4EAF2]">
              <h3 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#0B5ED7]" />
                {t.paymentMethod}
              </h3>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('bkash')}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    paymentMethod === 'bkash'
                      ? 'border-[#D12053] bg-[#FDF2F6] text-[#D12053] font-bold'
                      : 'border-[#E4EAF2] text-[#334155] hover:border-[#CBD5E1] font-medium'
                  }`}
                >
                  <div className="text-sm">{t.bkashTitle}</div>
                  <div className="text-[11px] opacity-80 tabular-nums mt-0.5 truncate">
                    {settings.bkashNumber}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('nagad')}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    paymentMethod === 'nagad'
                      ? 'border-[#E23D28] bg-[#FEF4F2] text-[#C82D1A] font-bold'
                      : 'border-[#E4EAF2] text-[#334155] hover:border-[#CBD5E1] font-medium'
                  }`}
                >
                  <div className="text-sm">{t.nagadTitle}</div>
                  <div className="text-[11px] opacity-80 tabular-nums mt-0.5 truncate">
                    {settings.nagadNumber}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-3 rounded-xl border text-center transition-all ${
                    paymentMethod === 'cod'
                      ? 'border-[#0B5ED7] bg-[#EEF4FF] text-[#0B5ED7] font-bold'
                      : 'border-[#E4EAF2] text-[#334155] hover:border-[#CBD5E1] font-medium'
                  }`}
                >
                  <Truck className="w-4 h-4 mx-auto mb-0.5" />
                  <div className="text-xs leading-tight">{t.codTitle}</div>
                </button>
              </div>

              {paymentMethod !== 'cod' ? (
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    paymentMethod === 'bkash'
                      ? 'bg-[#FDF2F6] border-[#F8C8D7]'
                      : 'bg-[#FEF4F2] border-[#FBD0C9]'
                  }`}
                >
                  <p className="text-xs text-[#334155] leading-relaxed">{t.sendMoneyNote}</p>

                  <div className="flex items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-white/80 shadow-xs">
                    <div>
                      <div className="text-[11px] font-semibold text-[#64748B]">
                        {paymentMethod === 'bkash' ? t.bkashTitle : t.nagadTitle} · Send Money
                      </div>
                      <div
                        className={`text-lg font-bold tabular-nums ${
                          paymentMethod === 'bkash' ? 'text-[#D12053]' : 'text-[#C82D1A]'
                        }`}
                      >
                        {paymentMethod === 'bkash' ? settings.bkashNumber : settings.nagadNumber}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          paymentMethod === 'bkash' ? settings.bkashNumber : settings.nagadNumber,
                          paymentMethod
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-[#1E293B] transition-colors shrink-0"
                    >
                      {copiedField === paymentMethod ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {t.copied}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          {t.copyNumber}
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        {t.senderNumber} *
                      </label>
                      <input
                        type="tel"
                        required
                        maxLength={18}
                        placeholder="01XXXXXXXXX"
                        value={senderNumber}
                        onChange={(e) => setSenderNumber(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8E1EC] text-sm tabular-nums focus:border-[#0B5ED7]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        {t.trxIdLabel} *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={LIMITS.trxIdMax}
                        placeholder={t.trxIdPlaceholder}
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8E1EC] text-sm font-mono focus:border-[#0B5ED7]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4EAF2] text-xs text-[#475569] flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#0B5ED7] shrink-0" />
                  <span>{t.codDesc}</span>
                </div>
              )}
            </section>

            {/* Summary */}
            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E4EAF2] space-y-1.5 text-sm">
              <div className="flex justify-between text-[#475569]">
                <span>{t.subtotal}</span>
                <span className="tabular-nums">{formatTaka(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>{t.deliveryFee}</span>
                <span className="tabular-nums">{formatTaka(deliveryFee)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#0F172A] text-base pt-2 border-t border-[#E4EAF2]">
                <span>{t.total}</span>
                <span className="text-[#0B5ED7] tabular-nums">{formatTaka(totalAmount)}</span>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-4 rounded-xl bg-[#0B5ED7] text-white text-sm font-semibold hover:bg-[#094BB0] disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] transition-all"
            >
              {submitting ? t.placingOrder : `${t.placeOrder} · ${formatTaka(totalAmount)}`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
