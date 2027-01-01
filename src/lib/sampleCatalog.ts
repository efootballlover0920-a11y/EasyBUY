import type { Product } from '../types';

function makeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export interface SampleProductSeed {
  id: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  category: string;
  price: number;
  originalPrice: number;
  stock: number;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  soldCount: number;
  isFlashSale: boolean;
  isFeatured: boolean;
  isActive: boolean;
}

export const SAMPLE_PRODUCTS: SampleProductSeed[] = [
  {
    id: 'sample_headphones_pro',
    title: 'Wireless Bass Headphones',
    titleBn: 'ওয়্যারলেস বেস হেডফোন',
    description: 'Over-ear Bluetooth 5.3 headphones with deep bass, padded memory-foam ear cushions, and 35-hour battery life.',
    descriptionBn: 'ডিপ বেস, নরম মেমোরি-ফোম কুশন এবং ৩৫ ঘণ্টার ব্যাটারি ব্যাকআপসহ ব্লুটুথ ৫.৩ হেডফোন।',
    category: 'headphones',
    price: 1290,
    originalPrice: 1890,
    stock: 28,
    imageUrl: makeSvgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#EEF3F9"/><circle cx="200" cy="210" r="120" fill="#E1EAF5"/><path d="M110 215c0-54 40-96 90-96s90 42 90 96" fill="none" stroke="#162D52" stroke-width="24" stroke-linecap="round"/><path d="M126 196c0-42 33-76 74-76s74 34 74 76" fill="none" stroke="#2D4A7C" stroke-width="8" stroke-linecap="round"/><rect x="86" y="198" width="46" height="96" rx="20" fill="#162D52"/><rect x="112" y="206" width="22" height="80" rx="10" fill="#CBD5E1"/><rect x="268" y="198" width="46" height="96" rx="20" fill="#162D52"/><rect x="266" y="206" width="22" height="80" rx="10" fill="#CBD5E1"/><circle cx="106" cy="246" r="14" fill="#0B5ED7"/><circle cx="294" cy="246" r="14" fill="#0B5ED7"/></svg>`),
    rating: 4.8,
    reviewCount: 42,
    soldCount: 128,
    isFlashSale: true,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'sample_smartwatch_s9',
    title: 'Active Smart Watch AMOLED',
    titleBn: 'অ্যাক্টিভ স্মার্ট ওয়াচ অ্যামোলেড',
    description: 'Vibrant curved display, Bluetooth calling, heart-rate and sleep tracking, and IP68 splash resistance.',
    descriptionBn: 'উজ্জ্বল ডিসপ্লে, ব্লুটুথ কলিং, হার্ট-রেট ও স্লিপ ট্র্যাকিং এবং ওয়াটার-রেজিস্ট্যান্ট বডি।',
    category: 'watches',
    price: 1850,
    originalPrice: 2490,
    stock: 19,
    imageUrl: makeSvgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F0F4F8"/><rect x="164" y="62" width="72" height="82" rx="18" fill="#1E293B"/><rect x="164" y="256" width="72" height="82" rx="18" fill="#1E293B"/><rect x="128" y="118" width="144" height="164" rx="34" fill="#0F172A"/><rect x="138" y="128" width="124" height="144" rx="26" fill="#0B5ED7"/><rect x="272" y="176" width="12" height="32" rx="6" fill="#475569"/><text x="200" y="196" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="34" font-weight="700">10:09</text><text x="200" y="224" text-anchor="middle" fill="#DBEAFE" font-family="sans-serif" font-size="14" font-weight="500">FRI · 86 BPM</text><circle cx="200" cy="248" r="5" fill="#93C5FD"/></svg>`),
    rating: 4.9,
    reviewCount: 31,
    soldCount: 94,
    isFlashSale: true,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'sample_fast_charger_65w',
    title: '65W GaN Fast Charger Kit',
    titleBn: '৬৫ ওয়াট ফাস্ট চার্জার কিট',
    description: 'Compact dual-port USB-C + USB-A fast charger adapter with braided Type-C cable.',
    descriptionBn: 'ডুয়াল পোর্ট (USB-C ও USB-A) কমপ্যাক্ট ফাস্ট চার্জার ও টেকসই ব্রেইডেড ক্যাবল।',
    category: 'mobile',
    price: 790,
    originalPrice: 1090,
    stock: 45,
    imageUrl: makeSvgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F1F5F9"/><rect x="144" y="114" width="112" height="144" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/><rect x="166" y="76" width="14" height="42" rx="4" fill="#94A3B8"/><rect x="220" y="76" width="14" height="42" rx="4" fill="#94A3B8"/><path d="M206 154l-26 38h20l-6 34 26-38h-20z" fill="#0B5ED7"/><rect x="180" y="258" width="40" height="22" rx="6" fill="#334155"/><path d="M200 280v54" stroke="#334155" stroke-width="10" stroke-linecap="round"/></svg>`),
    rating: 4.7,
    reviewCount: 24,
    soldCount: 162,
    isFlashSale: false,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'sample_mini_earbuds',
    title: 'True Wireless Earbuds ANC',
    titleBn: 'ট্রু ওয়্যারলেস ইয়ারবাডস এএনসি',
    description: 'Low-latency gaming mode, clear call microphones, and pocket charging case.',
    descriptionBn: 'লো-ল্যাটেন্সি গেমিং মোড, ক্লিয়ার কল মাইক্রোফোন এবং পকেট চার্জিং কেস।',
    category: 'headphones',
    price: 950,
    originalPrice: 1450,
    stock: 36,
    imageUrl: makeSvgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#EEF4FF"/><rect x="112" y="150" width="176" height="156" rx="48" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/><path d="M112 204h176" stroke="#E2E8F0" stroke-width="4"/><circle cx="200" cy="238" r="7" fill="#0B5ED7"/><circle cx="164" cy="144" r="24" fill="#1E293B"/><rect x="156" y="144" width="16" height="48" rx="8" fill="#1E293B"/><circle cx="236" cy="144" r="24" fill="#1E293B"/><rect x="228" y="144" width="16" height="48" rx="8" fill="#1E293B"/></svg>`),
    rating: 4.6,
    reviewCount: 19,
    soldCount: 77,
    isFlashSale: true,
    isFeatured: false,
    isActive: true,
  },
  {
    id: 'sample_backpack_urban',
    title: 'Water-Resistant Laptop Backpack',
    titleBn: 'ওয়াটার-রেজিস্ট্যান্ট ল্যাপটপ ব্যাকপ্যাক',
    description: 'Minimalist daily backpack fitting up to 15.6" laptops with padded straps and hidden pocket.',
    descriptionBn: '১৫.৬ ইঞ্চি ল্যাপটপের উপযোগী আধুনিক, হালকা ও পানি-নিরোধক ডেইলি ব্যাকপ্যাক।',
    category: 'fashion',
    price: 1150,
    originalPrice: 1550,
    stock: 22,
    imageUrl: makeSvgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F3F5F8"/><path d="M168 106c0-20 14-34 32-34s32 14 32 34" fill="none" stroke="#1E3A5F" stroke-width="14" stroke-linecap="round"/><rect x="122" y="108" width="156" height="214" rx="44" fill="#1E3A5F"/><rect x="148" y="198" width="104" height="96" rx="18" fill="#162D4C"/><path d="M148 168h104" stroke="#60A5FA" stroke-width="6" stroke-linecap="round"/><rect x="184" y="218" width="32" height="8" rx="4" fill="#93C5FD"/></svg>`),
    rating: 4.8,
    reviewCount: 17,
    soldCount: 64,
    isFlashSale: false,
    isFeatured: true,
    isActive: true,
  },
  {
    id: 'sample_desk_lamp_led',
    title: 'Rechargeable LED Study Lamp',
    titleBn: 'রিচার্জেবল এলইডি স্টাডি ল্যাম্প',
    description: 'Eye-care warm/cool dimming modes, flexible neck, and phone holder base.',
    descriptionBn: 'চোখের যত্নে ওর্ম/কুল লাইট মোড, নমনীয় বডি এবং ফোন হোল্ডার বেস।',
    category: 'home',
    price: 680,
    originalPrice: 920,
    stock: 30,
    imageUrl: makeSvgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#F4F6FA"/><ellipse cx="200" cy="306" rx="76" ry="20" fill="#1E293B"/><path d="M180 296l28-118 58-44" fill="none" stroke="#334155" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/><path d="M230 116l52 28-16 26-52-28z" fill="#0B5ED7"/><polygon points="216,144 264,170 214,256 154,230" fill="#FDE68A" opacity="0.45"/><circle cx="200" cy="304" r="6" fill="#60A5FA"/></svg>`),
    rating: 4.7,
    reviewCount: 15,
    soldCount: 51,
    isFlashSale: false,
    isFeatured: false,
    isActive: true,
  },
];

export type SeededProductFields = Omit<Product, 'createdBy' | 'createdAt' | 'updatedAt'>;
