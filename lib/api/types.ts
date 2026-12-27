export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type PaginatedResponse<T> = {
  data: T[];
  pagination: PaginationMeta;
};

export type ApiUser = {
  id: string;
  email: string | null;
  phone: string | null;
  name: string;
  avatarUrl: string | null;
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  roles: Array<{ role: "CUSTOMER" | "PROVIDER" | "ADMIN" }>;
  customerProfile?: {
    id: string;
    displayName: string | null;
    defaultAddressId: string | null;
  } | null;
  providerProfile?: {
    id: string;
    displayName: string | null;
    phone: string | null;
    whatsapp: string | null;
    status: string;
    onboardingCompleted: boolean;
    businesses: Array<{
      id: string;
      slug: string;
      businessName: string;
      status: string;
      isPublished: boolean;
    }>;
  } | null;
  adminProfile?: {
    id: string;
    status: string;
    adminRoleId: string;
    role: { id: string; name: string; isSystem: boolean };
  } | null;
};

export type NotificationRecord = {
  id: string;
  type: "ORDER" | "SUBSCRIPTION" | "PAYMENT" | "REVIEW" | "SYSTEM" | "ANNOUNCEMENT" | "PROMO";
  title: string;
  body: string;
  link: string | null;
  entityType: string | null;
  entityId: string | null;
  providerBusinessId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationListResponse = PaginatedResponse<NotificationRecord> & {
  unreadCount: number;
};

