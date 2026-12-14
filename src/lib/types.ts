// 畫面用的資料型別，欄位照 docs/sql/0001_stage1_shops.sql。
// TODO(待定)：Supabase 登入後用 `npx supabase gen types` 產生 src/lib/database.types.ts，再把這裡改成從它推導。

// 產地四類，與 docs/DECISIONS.md、SQL 的 origin_level 一致
export const ORIGIN_LEVELS = {
  made_in_taiwan: "台灣製造",
  processed_in_taiwan: "台灣加工",
  taiwan_brand: "台灣品牌、國外製造",
  not_taiwan: "非台灣製造",
} as const;
export type OriginLevel = keyof typeof ORIGIN_LEVELS;

// 可信度三級：官方驗證 > 有證據 > 店家自述（畫面上寫「店家標示」，不用「認證」「保證」）
export const ORIGIN_VERIFICATIONS = {
  official: "官方驗證",
  evidence: "有證據",
  self_declared: "店家標示",
} as const;
export type OriginVerification = keyof typeof ORIGIN_VERIFICATIONS;

// 角色可多選：店家、製造商
export const SHOP_ROLES = {
  store: "店家",
  maker: "製造商",
} as const;
export type ShopRole = keyof typeof SHOP_ROLES;

export type ShopStatus = "pending" | "published" | "hidden" | "rejected";
export type DataSource = "manual" | "seed_sheet" | "gov_mit" | "user" | "shop_owner";
export type ConfirmedVia = "admin" | "claim" | "gov_data";

// 搜尋排序；預設是可信度（DECISIONS 12/11）
export const SORTS = {
  credibility: "可信度",
  distance: "距離",
  newest: "最新",
} as const;
export type SortKey = keyof typeof SORTS;

export const COUNTIES = [
  "基隆市", "臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣",
  "臺中市", "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市",
  "高雄市", "屏東縣", "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
] as const;

export type Category = {
  slug: string;
  name: string;
  parent_slug: string | null;
  sort: number;
};

// 公開頁面讀得到的店家欄位
export type Shop = {
  id: string;
  slug: string;
  name: string;
  roles: ShopRole[];
  description: string | null;
  categories: string[];
  county: string | null;
  address: string | null;
  google_maps_url: string | null;
  latitude: number | null;
  longitude: number | null;
  website: string | null;
  is_online_only: boolean;
  origin_levels: OriginLevel[];
  origin_verification: OriginVerification;
  tax_id: string | null;
  company_name: string | null;
  registered_address: string | null;
  data_sources: DataSource[];
  origin_note: string | null;
  evidence_url: string | null;
  confirmed_via: ConfirmedVia | null;
  confirmed_at: string | null;
  status: ShopStatus;
  created_at: string;
};

export type Product = {
  id: string;
  shop_id: string;
  slug: string;
  name: string;
  brand: string | null;
  model: string | null;
  category: string;
  description: string | null;
  origin_level: OriginLevel;
  origin_verification: OriginVerification;
  origin_note: string | null;
  product_url: string | null;
  price_twd: number | null;
  image_path: string | null;
  status: ShopStatus;
  created_at: string;
};

// 政府標章（certifications 表的公開欄位）
export const CERT_SCHEMES = {
  mit_smile: "MIT 微笑標章",
  mit_gold: "臺灣金選",
} as const;
export type CertScheme = keyof typeof CERT_SCHEMES;

export type Certification = {
  id: string;
  shop_id: string | null;
  product_id: string | null;
  scheme: CertScheme;
  cert_no: string;
  product_name: string | null;
  product_model: string | null;
  brand: string | null;
  valid_until: string | null;
  source_dataset: string;
};

// 店家社群與網路商店連結（shop_links 表）
export const LINK_KINDS = {
  instagram: "Instagram",
  facebook: "Facebook",
  threads: "Threads",
  line_oa: "LINE 官方帳號",
  youtube: "YouTube",
  tiktok: "TikTok",
  website: "官方網站",
  shopee: "蝦皮",
  pinkoi: "Pinkoi",
  momo: "momo",
  yahoo_store: "Yahoo 商城",
  other_store: "其他網路商店",
} as const;
export type LinkKind = keyof typeof LINK_KINDS;

export type ShopLink = {
  id: string;
  shop_id: string;
  kind: LinkKind;
  url: string;
  label: string | null;
  // owner／admin＝已確認；suggested＝路人提供，畫面標「未確認」
  source: "owner" | "admin" | "suggested";
};

export type ProductFilters = {
  q?: string;
  categories?: string[];
  origins?: OriginLevel[];
  minVerify?: OriginVerification;
  shopId?: string;
  sort?: SortKey;
  page?: number;
};

// 資料來源篩選（12/15）：gov＝政府匯入、user＝使用者留下
export const DATA_SOURCE_FILTERS = { gov: "政府匯入", user: "使用者留下" } as const;
export type DataSourceFilter = keyof typeof DATA_SOURCE_FILTERS;

export type ShopFilters = {
  q?: string;
  source?: DataSourceFilter;
  categories?: string[];
  county?: string;
  origins?: OriginLevel[];
  roles?: ShopRole[];
  minVerify?: OriginVerification;
  sort?: SortKey;
  page?: number;
};

// ── 帳號（M7）：欄位照 0001 的 profiles 與 0002 的 reviews、terms_acceptances ──

export type UserRole = "user" | "shop" | "admin";
// 評論狀態（0002 的 content_status）
export type ContentStatus = "published" | "hidden" | "removed";

// 本人才看得到的會員資料（/me）
export type MyProfile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  is_banned: boolean;
  onboarded_at: string | null;
  created_at: string;
};

// /me「我的評論」一列

// /me「我建議的店家」一列
export type MySuggestedShop = {
  id: string;
  slug: string;
  name: string;
  status: ShopStatus;
  status_reason: string | null;
  confirmed_via: ConfirmedVia | null;
  created_at: string;
};

// ── 免登入評論（0005 的 community_reviews；不含 ip_hash）──
export type CommunityReview = {
  id: string;
  shop_id: string | null;
  shop_name: string;
  category: string;
  reported_origin: "made_in_taiwan" | "processed_in_taiwan" | "taiwan_brand" | "not_taiwan" | "unsure";
  body: string;
  media_paths: string[];
  created_at: string;
};
