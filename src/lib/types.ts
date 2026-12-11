// 產地四類，與 docs/DECISIONS.md、docs/sql/0001 的 origin_level 一致
export const ORIGIN_LEVELS = {
  made_in_taiwan: "台灣製造",
  processed_in_taiwan: "台灣加工",
  taiwan_brand: "台灣品牌、國外製造",
  not_taiwan: "非台灣製造",
} as const;

export type OriginLevel = keyof typeof ORIGIN_LEVELS;

export const CATEGORIES = ["日用品"] as const;
export type Category = (typeof CATEGORIES)[number];

export const COUNTIES = [
  "基隆市", "臺北市", "新北市", "桃園市", "新竹市", "新竹縣", "苗栗縣",
  "臺中市", "彰化縣", "南投縣", "雲林縣", "嘉義市", "嘉義縣", "臺南市",
  "高雄市", "屏東縣", "宜蘭縣", "花蓮縣", "臺東縣", "澎湖縣", "金門縣", "連江縣",
] as const;

export type Shop = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: Category;
  county: string | null;
  address: string | null;
  website: string | null;
  social_links: Record<string, string>;
  origin_level: OriginLevel;
  origin_note: string | null;
  is_verified: boolean;
  status: "published" | "pending" | "hidden";
  created_at: string;
};

export type ShopFilters = {
  q?: string;
  category?: string;
  county?: string;
  origin?: string;
};
