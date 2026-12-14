// 站名與全站常數，改名只改這裡
export const SITE_NAME = "支持台貨";
export const SITE_TAGLINE = "收錄台灣製造的日用品店家，標示產地等級與證據。";

// 搜尋預設排序（DECISIONS 12/11：可信度排序）；SQL 的 search_shops 預設值只是備援
export const DEFAULT_SORT = "credibility" as const;
// 搜尋每頁筆數（spec/07-security.md「效能目標」）
export const PAGE_SIZE = 24;

// 管理後台（spec/05-auth-admin.md、spec/07-security.md「異常偵測」）
export const ADMIN_PAGE_SIZE = 50;
// 同一家店 1 小時內新評論超過這個數，後台標「評論暴增」（不自動刪）
export const REVIEW_BURST_PER_HOUR = 10;
// 總覽「今天」的數字超過就標紅；網站剛上線先用小數字，有流量後再調
export const ADMIN_SPIKE = { reviews: 100, reports: 20, uploads: 300, rateLimited: 50 } as const;
// 「要求補證據」預設期限（天）
export const EVIDENCE_DUE_DAYS = 7;
