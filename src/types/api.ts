import type {
  AccountStatus,
  AdminAuditAction,
  DepositMethod,
  DepositStatus,
  MarkupType,
  ProductCategoryType,
  ProductType,
  TransactionStatus,
  UserRole,
  WalletMutationType,
} from "@prisma/client";

export type ApiEnvelope<T> =
  | { success: true; data: T }
  | { success: false; error: { message: string; code: string; details?: unknown } };

export type SessionUserDTO = {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  pinSet: boolean;
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  wallet: { balance: number; currency: string } | null;
};

export type ProductCategoryDTO = {
  id: string;
  name: string;
  slug: string;
  type: ProductCategoryType;
  description: string | null;
  icon: string | null;
  accent: string | null;
  productCount: number;
};

export type ProductDTO = {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  name: string;
  sku: string;
  providerSku?: string | null;
  brand?: string | null;
  family?: string | null;
  type: ProductType;
  operator: string;
  provider: "DIGIFLAZZ" | "VIPAYMENT" | "MANUAL";
  description: string | null;
  validity: string | null;
  isActive: boolean;
  inStock: boolean;
  requiresZone: boolean;
  requiresInquiry: boolean;
  adminFee: number;
  price: number;
  basePrice?: number;
  prices?: Record<"MEMBER" | "AGEN" | "VIP", { price: number; type: MarkupType; value: number }>;
  markups?: Array<{ role: UserRole; type: MarkupType; value: number }>;
};

export type TransactionDTO = {
  id: string;
  refId: string;
  productName: string;
  productType: ProductType;
  operator: string;
  customerNo: string;
  customerName: string | null;
  zoneId: string | null;
  sellPrice: number;
  adminFee: number;
  basePrice?: number;
  profit?: number;
  status: TransactionStatus;
  sn: string | null;
  provider: string;
  providerRef: string | null;
  paymentProvider: string | null;
  paymentMethod: string | null;
  paymentRef: string | null;
  payUrl: string | null;
  qrString: string | null;
  vaNumber: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  failureReason: string | null;
  inquiryData: Record<string, unknown> | null;
  receiptPrice: number | null;
  refunded: boolean;
  createdAt: string;
  completedAt: string | null;
  user?: { id: string; name: string; phone: string } | null;
};

export type DepositDTO = {
  id: string;
  refId: string;
  userId: string;
  userName?: string;
  userPhone?: string;
  method: DepositMethod;
  provider: string;
  amount: number;
  uniqueCode: number;
  totalAmount: number;
  status: DepositStatus;
  payUrl: string | null;
  vaNumber: string | null;
  qrString: string | null;
  instructions: string | null;
  note: string | null;
  expiresAt: string;
  paidAt: string | null;
  approvedById: string | null;
  createdAt: string;
};

export type WalletMutationDTO = {
  id: string;
  type: WalletMutationType;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  description: string;
  createdAt: string;
};

export type AdminUserListItemDTO = {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  balance: number;
  transactionCount: number;
  createdAt: string;
  lastLoginAt: string | null;
};

export type AdminUserDetailDTO = AdminUserListItemDTO & {
  totalDeposit: number;
  totalOmzet: number;
  suspendedReason: string | null;
  pinLockedUntil: string | null;
  pinSet: boolean;
  transactions: TransactionDTO[];
  deposits: DepositDTO[];
  mutations: WalletMutationDTO[];
  auditLogs: AuditLogDTO[];
};

export type AuditLogDTO = {
  id: string;
  action: AdminAuditAction;
  adminName: string;
  targetUserName: string | null;
  targetUserId: string | null;
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  reason: string | null;
  ipAddress: string | null;
  createdAt: string;
};

export type Paginated<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type AnalyticsDTO = {
  totalUserBalance: number;
  totalDeposit: number;
  totalOmzet: number;
  totalProfit: number;
  profitToday: number;
  profitWeek: number;
  profitMonth: number;
  totalUsers: number;
  totalTransactions: number;
  successTransactions: number;
  pendingDeposits: number;
  pendingDepositValue: number;
  pendingTransactions: number;
  providerBalance: number | null;
  providerConfigured: boolean;
  providerBalanceMessage: string | null;
  vipaymentBalance: number | null;
  vipaymentConfigured: boolean;
  vipaymentBalanceMessage: string | null;
  chart: Array<{ date: string; label: string; omzet: number; profit: number; transactions: number }>;
  recentTransactions: TransactionDTO[];
  recentDeposits: DepositDTO[];
};

export type NotificationDTO = {
  id: string;
  phone: string;
  template: string;
  status: string;
  message: string;
  createdAt: string;
};
