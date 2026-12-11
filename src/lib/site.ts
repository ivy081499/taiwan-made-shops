// 站名與全站常數，改名只改這裡
export const SITE_NAME = "支持台貨";
export const SITE_TAGLINE = "收錄台灣製造的日用品店家，標示產地等級與證據。";

// 搜尋預設排序（DECISIONS 12/11：可信度排序）；SQL 的 search_shops 預設值只是備援
export const DEFAULT_SORT = "credibility" as const;
// 搜尋每頁筆數（spec/07-security.md「效能目標」）
export const PAGE_SIZE = 24;
