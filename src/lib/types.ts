// 產地等級：店家自己申報的程度，之後會再加上評論的「產地可信度」分數
export const ORIGIN_LEVELS = {
  full: "全台灣製造",
  partial: "部分台灣製造",
  brand_only: "台灣品牌、國外製造",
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
