// 全站文案。key 與型別由 Claude Code 定；只改字串的值（spec/09-workflow.md 規則 2）。
// 用語禁忌見 scripts/banned-terms.txt（例如不用「認證」「保證」）。

// 政府資料出處原文（spec/01-product.md「政府資料與官方驗證」：授權條件，一定要放，不可改字）
export const GOV_ATTRIBUTION = {
  mit_smile:
    "經濟部產業發展署 臺灣製產品MIT微笑標章網站通過驗證產品資料。本資料依政府資料開放授權條款公眾釋出，授權條款網址：https://data.gov.tw/license",
  licenseUrl: "https://data.gov.tw/license",
  // /about 的完整出處清單
  sources: [
    { name: "MIT 微笑標章通過驗證產品", url: "https://data.gov.tw/dataset/6027" },
    { name: "臺灣金選", url: "https://data.gov.tw/dataset/80339" },
    { name: "公司登記資料", url: "https://data.gov.tw/dataset/22197" },
  ],
} as const;

type Copy = {
  home: {
    heroTitle: string;
    heroLead: string;
    searchCta: string;
    browseCategories: string;
    latestShops: string;
    howItWorksTitle: string;
    howItWorks: readonly { title: string; body: string }[];
  };
  search: {
    title: string;
    tabShops: string;
    tabProducts: string;
    keywordLabel: string;
    keywordPlaceholder: string;
    categoryLabel: string;
    countyLabel: string;
    countyAll: string;
    originLabel: string;
    verifyLabel: string;
    verifyAll: string;
    roleLabel: string;
    sortLabel: string;
    submit: string;
    reset: string;
    totalShops: (n: number) => string;
    totalProducts: (n: number) => string;
    emptyTitle: string;
    emptyBody: string;
    errorTitle: string;
    errorBody: string;
    filterHelp: string;
  };
  shop: {
    backToSearch: string;
    notFound: string;
    unconfirmed: string;
    confirmed: string;
    originCardTitle: string;
    certNo: string;
    certValidUntil: string;
    certExpired: string;
    evidenceLink: string;
    linksTitle: string;
    linkUnconfirmed: string;
    address: string;
    registeredAddress: string;
    openInGoogleMaps: string;
    onlineOnly: string;
    productsTitle: string;
    productsEmpty: string;
    reviewsComingTitle: string;
    reviewsComingBody: string;
  };
  product: {
    shopCardTitle: string;
    referencePrice: string;
    buyLink: string;
    notFound: string;
  };
  about: { title: string; lead: string; sourcesTitle: string };
  legal: { draftNotice: string; termsTitle: string; privacyTitle: string };
};

export const COPY: Copy = {
  home: {
    heroTitle: "找台灣製造的日用品",
    heroLead: "每家店都標示產地等級與證據，看得到依據再買。",
    searchCta: "開始找",
    browseCategories: "依類別找",
    latestShops: "最近收錄",
    howItWorksTitle: "產地怎麼標示",
    howItWorks: [
      { title: "四個產地等級", body: "台灣製造、台灣加工、台灣品牌國外製造、非台灣製造。" },
      { title: "三級可信度", body: "官方驗證、有證據、店家標示，依據公開可查。" },
      { title: "路人回報", body: "買過的人可以回報實際產地，比例會顯示在店家頁。" },
    ],
  },
  search: {
    title: "找店家",
    tabShops: "店家",
    tabProducts: "商品",
    keywordLabel: "關鍵字",
    keywordPlaceholder: "店名、商品、品牌",
    categoryLabel: "類別",
    countyLabel: "縣市",
    countyAll: "全部縣市",
    originLabel: "產地",
    verifyLabel: "可信度",
    verifyAll: "不限",
    roleLabel: "角色",
    sortLabel: "排序",
    submit: "搜尋",
    reset: "清除條件",
    totalShops: (n) => `共 ${n} 家`,
    totalProducts: (n) => `共 ${n} 項商品`,
    emptyTitle: "找不到符合的結果。",
    emptyBody: "試試少選幾個條件，或換個關鍵字。",
    errorTitle: "暫時無法搜尋。",
    errorBody: "請稍後再試一次。",
    filterHelp: "類別和產地可以多選，符合任一個就會列出。",
  },
  shop: {
    backToSearch: "← 回到搜尋",
    notFound: "找不到店家",
    unconfirmed: "未確認",
    confirmed: "已確認",
    originCardTitle: "產地說明",
    certNo: "標章編號",
    certValidUntil: "效期至",
    certExpired: "已過期",
    evidenceLink: "看證據來源",
    linksTitle: "社群與網路商店",
    linkUnconfirmed: "路人提供，未確認",
    address: "地址",
    registeredAddress: "公司登記地址",
    openInGoogleMaps: "在 Google 地圖開啟",
    onlineOnly: "只在網路販售",
    productsTitle: "商品",
    productsEmpty: "還沒有收錄商品。",
    reviewsComingTitle: "評論功能即將開放",
    reviewsComingBody: "下一階段開放登入後寫評論：星等代表品質，並可回報買到的是哪一類產地。",
  },
  product: {
    shopCardTitle: "販售店家",
    referencePrice: "參考價",
    buyLink: "前往購買頁",
    notFound: "找不到商品",
  },
  about: {
    title: "關於支持台貨",
    lead: "收錄台灣製造的日用品店家，標示產地等級與證據。",
    sourcesTitle: "資料出處",
  },
  legal: {
    draftNotice: "草稿：本頁內容尚未經律師審閱，正式上線前會更新。",
    termsTitle: "使用條款",
    privacyTitle: "隱私權政策",
  },
};
