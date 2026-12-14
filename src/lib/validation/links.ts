import type { LinkKind } from "@/lib/types";

// 和 SQL 的 link_host_ok 一樣（docs/sql/0001_stage1_shops.sql）：只收 https、不收帳密與連接埠，
// 社群與平台類型要對上官方網域。前端先擋，資料庫的 check 再擋一次。
const URL_SHAPE = /^https:\/\/[A-Za-z0-9.-]+(\/[^\s]*)?$/;
const ANY_DOMAIN = /^([a-z0-9-]+\.)+[a-z]{2,}$/;

const HOSTS: Partial<Record<LinkKind, readonly string[]>> = {
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "m.facebook.com", "fb.com"],
  threads: ["threads.net", "www.threads.net", "threads.com", "www.threads.com"],
  line_oa: ["line.me", "page.line.me", "lin.ee"],
  youtube: ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"],
  tiktok: ["tiktok.com", "www.tiktok.com"],
  shopee: ["shopee.tw"],
  pinkoi: ["pinkoi.com", "www.pinkoi.com"],
  momo: ["momoshop.com.tw", "www.momoshop.com.tw"],
  yahoo_store: ["tw.bid.yahoo.com", "tw.mall.yahoo.com", "tw.buy.yahoo.com"],
};

export function linkHostOk(kind: LinkKind, url: string): boolean {
  if (!URL_SHAPE.test(url) || url.length > 500) return false;
  const host = url.slice("https://".length).split("/")[0].toLowerCase();
  const allowed = HOSTS[kind];
  return allowed ? allowed.includes(host) : ANY_DOMAIN.test(host);
}

// Google 地圖網址：和 shops.google_maps_url 的 check 一樣
const MAPS_URL =
  /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(www\.)?google\.com(\.tw)?\/maps|maps\.google\.com(\.tw)?\/)/;

export function googleMapsUrlOk(url: string): boolean {
  return MAPS_URL.test(url) && url.length <= 500;
}
