export type UserRole = 'customer' | 'reseller' | 'admin' | 'moderator' | 'super-admin';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  mobile?: string;
  mobile2?: string;
  city?: string;
  province?: string;
  address?: string;
  permanentAddress?: string;
  paymentInfo?: {
    method: 'Bank' | 'JazzCash' | 'Easypaisa';
    details: string;
  };
  cnic?: string;
  cnicFrontUrl?: string;
  cnicBackUrl?: string;
  billDocUrl?: string;
  photoURL?: string;
  isVerified: boolean;
  walletBalance: number;
  pendingProfit: number;
  totalWithdrawn: number;
  createdAt: string;
  socialLinks?: {
    instagram?: string;
    facebook?: string;
    tiktok?: string;
    youtube?: string;
  };
}

export interface ProductVariant {
  id: string;
  name: string;
  price?: number;
  stock: number;
  image?: string;
  sku?: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  category: string;
  price: number;
  companyPrice: number;
  compareAtPrice?: number; // Retail/MSRP strikethrough price shown to customers (distinct from companyPrice)
  lowStockThreshold?: number;
  tags?: string[];
  images: string[];
  variants?: ProductVariant[];
  createdAt: string;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Packed' | 'Shipped' | 'Delivered' | 'Returned' | 'Refused' | 'Cancelled';

export interface StatusUpdate {
  status: OrderStatus;
  timestamp: string;
  note?: string;
}

export interface Order {
  id: string;
  resellerId?: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  customerAddress: string;
  items: {
    productId: string;
    title: string;
    quantity: number;
    price: number;
    variation?: string;
    sku?: string;
  }[];
  sellingPrice: number;
  companyPrice: number;
  shippingCost: number;
  profit: number;
  resellerCommission?: number;
  status: OrderStatus;
  trackingNumber?: string;
  carrier?: string;
  cancellationNote?: string;
  profitReleasedAt?: string;
  statusHistory?: StatusUpdate[];
  discount?: number;
  couponCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Withdrawal {
  id: string;
  userId: string;
  amount: number;
  method: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  rating: number;
  comment: string;
  createdAt: string;
}


export interface WishlistItem {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderAmount?: number;
  expiryDate?: string;
  isActive: boolean;
}

export interface BannerSlide {
  id: string;
  image: string;
  badge?: string;
  title: string;
  subtitle: string;
  primaryCtaText: string;
  primaryCtaLink: string;
  secondaryCtaText?: string;
  secondaryCtaLink?: string;
  order: number;
  isActive: boolean;
  createdAt?: string;
}

export interface AnnouncementItem {
  id: string;
  text: string;
  highlight?: string;
  link?: string;
  order: number;
  isActive: boolean;
  createdAt?: string;
}

export interface SupportSettings {
  enabled: boolean;
  whatsappNumber: string;
  supportEmail?: string;
  messengerUrl?: string;
  telegramUrl?: string;
  phoneNumber?: string;
  showToCustomers: boolean;
  showToResellers: boolean;
  customerMessageTemplate: string;
  resellerMessageTemplate: string;
  widgetPosition: 'bottom-right' | 'bottom-left';
  widgetTitle?: string;
  widgetSubtitle?: string;
  updatedAt?: string;
}


export interface AboutStat {
  label: string;
  value: string;
}

export interface AboutValue {
  title: string;
  description: string;
}

export interface AboutUsContent {
  title: string;
  subtitle: string;
  storyHeading: string;
  storyParagraphs: string[];
  mission: string;
  vision: string;
  values: AboutValue[];
  stats: AboutStat[];
  contactEmail?: string;
  contactPhone?: string;
  contactAddress?: string;
  updatedAt?: string;
}


export interface CategorySubItem {
  label: string;
  query: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  subcategories?: CategorySubItem[];
  order: number;
  createdAt?: string;
}
