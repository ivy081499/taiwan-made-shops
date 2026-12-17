# 政府 MIT 資料匯入報表（正式匯入，只匯入有效標章）

- 產生日期：2026-12-16（效期早於這天算過期）
- 產生方式：`npm run import:gov -- --write --valid-only --offline`

## 資料來源

| 標章 | 下載網址 | 檔案 | 列數 | 備註 |
| --- | --- | --- | --- | --- |
| mit_smile | https://keid.nat.gov.tw/mittw/Files/Download/productlist.zip | productlist.zip | 247083 | 讀 data/raw/ 既有檔（2026-12-14） |
| mit_gold | https://www.ida.gov.tw/opendata/00/premiumlist1.csv | premiumlist1.csv | 2450 | 讀 data/raw/ 既有檔（2026-12-14） |

## 摘要

| 項目 | 數量 |
| --- | --- |
| 讀到的列數 | 249533 |
| 重複列（同標章、同編號、同型號，留效期較晚的） | 1146 |
| 沒有標章編號、略過的列 | 0 |
| 標章（certifications）合計 | 30529 |
| 　微笑標章 mit_smile | 30272 |
| 　臺灣金選 mit_gold | 257 |
| 　有效 | 30529 |
| 　**過期** | 0 |
| 　效期空白或看不懂 | 0 |
| 製造商（shops）合計 | 610 |
| 　其中已在資料庫（更新） | 0 |
| 　有有效標章（會變官方驗證） | 610 |
| 　只有過期標章（維持店家自述、未確認） | 0 |
| 　沒統編、用公司名合併 | 1 |
| 商品（products）合計 | 30272 |
| 　其中已在資料庫（更新） | 0 |
| 　有有效標章 | 30272 |
| 　只有過期標章 | 0 |
| 統編原文不是純 8 碼、已整理的列（去掉括號廠名、補前導 0） | 1879 |
| 缺統編的列（原始） | 3 |
| 　其中統編格式不對 | 0 |
| 沒統編也沒公司名、接不到製造商的標章 | 0 |
| 公司登記快取：已查 | 609（找到 578、查無 31；本次新查 0） |

## 產業別 → 類別（以商品數計）

| 產業別 | 商品數 | 分到的小類 |
| --- | --- | --- |
| 陶瓷 | 10461 | other 10171、tableware 234、tea-ware 55、pest-fragrance 1 |
| 毛巾 | 4201 | towels 4201 |
| 家電 | 3345 | large-appliances 1708、small-appliances 1637 |
| 織襪 | 2522 | socks 2522 |
| 內衣 | 1826 | other 1826 |
| 鞋類 | 1822 | shoes 1822 |
| 第三類產品 | 1707 | other 1670、tableware 22、personal-care 14、tea-ware 1 |
| 成衣 | 1161 | other 1161 |
| 寢具 | 532 | bedding 532 |
| 袋包箱 | 531 | bags 531 |
| 正字標記 | 483 | other 476、personal-care 4、storage-tools 1、stationery 1、household-cleaning 1 |
| 紡織手套 | 309 | functional-wear 309 |
| 紡織護具 | 254 | functional-wear 254 |
| 布窗簾 | 229 | other 229 |
| 木竹製品 | 188 | other 187、pest-fragrance 1 |
| 圍巾 | 186 | hats-scarves 186 |
| 石材 | 164 | other 164 |
| 紡織帽子 | 101 | hats-scarves 101 |
| 環境用藥 | 85 | pest-fragrance 85 |
| 環保標章 | 76 | other 63、household-cleaning 7、personal-care 4、tableware 2 |
| 農藥 | 34 | other 34 |
| 動物用藥 | 26 | other 26 |
| 傘類 | 19 | umbrellas 19 |
| 泳裝 | 10 | other 10 |

## 對不到類別的產業別（放 other）

| 產業別 | 放 other 的商品數 | 該產業別商品數 |
| --- | --- | --- |
| 陶瓷 | 10171 | 10461 |
| 內衣 | 1826 | 1826 |
| 第三類產品 | 1670 | 1707 |
| 成衣 | 1161 | 1161 |
| 正字標記 | 476 | 483 |
| 布窗簾 | 229 | 229 |
| 木竹製品 | 187 | 188 |
| 石材 | 164 | 164 |
| 環保標章 | 63 | 76 |
| 農藥 | 34 | 34 |
| 動物用藥 | 26 | 26 |
| 泳裝 | 10 | 10 |

## 商品各類別數量

| 小類 | 商品數 |
| --- | --- |
| other | 16017 |
| towels | 4201 |
| socks | 2522 |
| shoes | 1822 |
| large-appliances | 1708 |
| small-appliances | 1637 |
| functional-wear | 563 |
| bedding | 532 |
| bags | 531 |
| hats-scarves | 287 |
| tableware | 258 |
| pest-fragrance | 87 |
| tea-ware | 56 |
| personal-care | 22 |
| umbrellas | 19 |
| household-cleaning | 8 |
| storage-tools | 1 |
| stationery | 1 |

## 缺統編的列（共 3 列，依業者合併成 1 行）

| 標章 | 獲證業者 | 統編原文 | 列數 | 第一列來源 | 第一列標章編號 |
| --- | --- | --- | --- | --- | --- |
| mit_smile | 台灣水泥股份有限公司和平分公司和平廠 | 無 | 3 | 203.csv#654 | 20300000-08720 |

## 公司登記狀態不是「核准設立」的製造商（共 1 家，照樣匯入，給 Ivy 看）

| 統編 | 公司名稱 | 狀態 |
| --- | --- | --- |
| 53408490 | 捷鴻國際開發有限公司 | 解散 |
