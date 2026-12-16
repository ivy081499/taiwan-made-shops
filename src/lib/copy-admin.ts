// 管理後台的文案與信件範本（spec/05-auth-admin.md「管理後台」）。只改字串的值。
export const COPY_ADMIN = {
  title: "管理後台",
  nav: [
    { href: "/admin", label: "總覽" },
    { href: "/admin/shops", label: "店家" },
    { href: "/admin/products", label: "商品" },
    { href: "/admin/reviews", label: "評論" },
    { href: "/admin/reports", label: "檢舉" },
    { href: "/admin/feedback", label: "網站建議" },
    { href: "/admin/claims", label: "認領" },
    { href: "/admin/materials", label: "原料來源" },
    { href: "/admin/categories", label: "類別" },
    { href: "/admin/users", label: "會員" },
    { href: "/admin/log", label: "處理紀錄" },
  ],
  empty: {
    shops: "這一頁沒有店家。",
    products: "沒有商品。",
    reviews: "沒有符合條件的評論。",
    reports: "沒有待處理的檢舉。",
    users: "沒有會員。",
    log: "還沒有處理紀錄。",
  },
  noteLabel: "說明（必填，會寫進處理紀錄）",
  close: "關閉",
  saved: "已處理",
  // 信件範本：Ivy 用自己的信箱手動寄（不自動寄信）。{…} 換成實際內容
  mail: {
    toReporterReceived: {
      label: "給檢舉人：已收到",
      body: "您好，我們已收到您對「{對象}」的檢舉，會在 {到期日} 前處理完並回覆您。\n\n支持台貨",
    },
    toReporterResult: {
      label: "給檢舉人：處理結果",
      body: "您好，您對「{對象}」的檢舉已處理：{結果}。\n說明：{說明}\n\n支持台貨",
    },
    toAuthorEvidence: {
      label: "給發文者：請補證據",
      body: "您好，您在「{店名}」的評論被檢舉，理由是「{理由}」。評論先暫時隱藏，請在 {期限} 前到「我的」頁面用「編輯評論」補上照片或影片證據。逾期未補，評論會下架。\n\n支持台貨",
    },
    toShopHidden: {
      label: "給店家：資料暫時隱藏",
      body: "您好，「{店名}」的頁面因多人檢舉暫時隱藏，我們會在 7 個工作天內查證。如果您是經營者，歡迎回信提供說明或證明。\n\n支持台貨",
    },
  },
  copy: "複製",
  copied: "已複製",
} as const;
