// 政府 MIT 資料的「產業別」→ 站上商品類別小類（categories.slug）。
// 只能用 supabase/migrations/0001_stage1_shops.sql 裡有的小類；對不到放 other，報表會列出來。
// scripts/industry-map.test.ts 會檢查這裡的 slug 都在 SQL 裡。
//
// 有些產業別裡混了很多種東西（例如「陶瓷」大多是磁磚，少數是餐具；「家電」大多是冷氣），
// 這幾個產業別再看產品名稱的關鍵字細分，沒中關鍵字就用該產業別的預設小類。

export const CATEGORY_SLUGS = [
  "towels",
  "socks",
  "functional-wear",
  "shoes",
  "bags",
  "hats-scarves",
  "umbrellas",
  "bedding",
  "tableware",
  "tea-ware",
  "drinkware",
  "cookware",
  "small-appliances",
  "large-appliances",
  "personal-care",
  "household-cleaning",
  "pest-fragrance",
  "storage-tools",
  "stationery",
  "baby",
  "other",
] as const;

export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

type Rule = [RegExp, CategorySlug];
type IndustryEntry = { default: CategorySlug; rules?: Rule[] };

// 日用品常見關鍵字（用在混雜的產業別）；前面的先比
const HOUSEHOLD_RULES: Rule[] = [
  [/嬰兒|嬰幼兒|奶瓶|尿布/, "baby"],
  [/茶壺|茶杯|茶具|茶盤|茶海|蓋杯|品茗/, "tea-ware"],
  [/保溫杯|保溫瓶|水壺|隨行杯|冷水瓶/, "drinkware"],
  [/餐具|碗|盤|杯|筷|湯匙|餐盒|吸管/, "tableware"],
  [/砧板|菜刀|刀具|炒鍋|湯鍋|平底鍋/, "cookware"],
  // 只比清潔用品本身；「洗面盆」「洗手台」是衛浴設備，不算
  [/洗手乳|洗手露|洗手液|沐浴|洗髮|洗面乳|洗顏|牙膏|香皂|肥皂/, "personal-care"],
  [/洗潔精|清潔劑|洗衣精|洗衣粉|洗碗精|去污/, "household-cleaning"],
  [/線香|沉香|立香|香氛|防蟲|驅蚊|殺蟲|除蟲/, "pest-fragrance"],
  [/收納|置物|米桶|面紙盒|衣架|掛勾/, "storage-tools"],
  [/購物袋|背心袋|提袋/, "bags"],
  [/文具|原子筆|鉛筆|筆記本|資料夾/, "stationery"],
];

// 產業別原文（去空白後比對）→ 小類。沒列的一律 other。
export const INDUSTRY_MAP: Record<string, IndustryEntry> = {
  毛巾: { default: "towels" },
  織襪: { default: "socks" },
  紡織護具: { default: "functional-wear" },
  紡織手套: { default: "functional-wear" },
  鞋類: { default: "shoes" },
  袋包箱: { default: "bags" },
  紡織帽子: { default: "hats-scarves" },
  圍巾: { default: "hats-scarves" },
  傘類: { default: "umbrellas" },
  寢具: { default: "bedding" },
  化粧品GMP: { default: "personal-care" },
  環境用藥: { default: "pest-fragrance" },
  環境用藥品: { default: "pest-fragrance" },
  家電: {
    default: "small-appliances",
    rules: [[/冷氣|冷暖氣|空氣調節器|室內機|室外機|冰箱|冷凍櫃|洗衣機|乾衣機|烘衣機|電視|熱水器|排油煙機|瓦斯爐|雙口爐/, "large-appliances"]],
  },
  // 大多是磁磚、衛浴，只有餐具、茶具類細分出來
  陶瓷: { default: "other", rules: HOUSEHOLD_RULES },
  木竹製品: { default: "other", rules: HOUSEHOLD_RULES },
  第三類產品: { default: "other", rules: HOUSEHOLD_RULES },
  環保標章: { default: "other", rules: HOUSEHOLD_RULES },
  正字標記: { default: "other", rules: HOUSEHOLD_RULES },
};

export function mapCategory(industry: string | null | undefined, productName = ""): CategorySlug {
  const entry = INDUSTRY_MAP[(industry ?? "").replace(/\s+/g, "")];
  if (!entry) return "other";
  for (const [re, slug] of entry.rules ?? []) if (re.test(productName)) return slug;
  return entry.default;
}
