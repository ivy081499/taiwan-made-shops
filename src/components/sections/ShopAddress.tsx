"use client";

import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { COPY } from "@/lib/copy";
import { EXTERNAL_REL } from "@/lib/validation/url";

export type ShopAddressProps = {
  onlineOnly: boolean;
  address: string | null;
  registeredAddress: string | null;
  /** googleMapsHref() 的結果；null 就不顯示按鈕 */
  mapsHref: string | null;
  /** 有設 NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY 才有；按了才載入地圖 */
  embedSrc: string | null;
  mapTitle: string;
};

// 地址與地圖：地址加「複製地址」、「在 Google 地圖開啟」；純網店整區換成一句話
export function ShopAddress({ onlineOnly, address, registeredAddress, mapsHref, embedSrc, mapTitle }: ShopAddressProps) {
  const toast = useToast();
  const [showMap, setShowMap] = useState(false);

  if (onlineOnly) {
    return (
      <section aria-labelledby="shop-address" className="flex flex-col gap-2">
        <h2 id="shop-address" className="text-lg font-semibold">
          {COPY.shop.address}
        </h2>
        <p className="text-text">{COPY.shop.onlineOnly}</p>
      </section>
    );
  }
  if (!address && !registeredAddress) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address!);
      toast.show("已複製地址");
    } catch {
      toast.show("無法複製，請手動選取地址");
    }
  };

  return (
    <section aria-labelledby="shop-address" className="flex flex-col gap-3">
      <h2 id="shop-address" className="text-lg font-semibold">
        {COPY.shop.address}
      </h2>
      {address && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="break-words text-text">{address}</p>
          <Button variant="ghost" size="sm" onClick={copy}>
            複製地址
          </Button>
        </div>
      )}
      {registeredAddress && registeredAddress !== address && (
        <p className="text-sm text-text-muted">
          {COPY.shop.registeredAddress}：{registeredAddress}
        </p>
      )}
      {mapsHref && (
        <a href={mapsHref} target="_blank" rel={EXTERNAL_REL} className={buttonClass("secondary")}>
          {COPY.shop.openInGoogleMaps}
          <span className="sr-only">（另開分頁）</span>
        </a>
      )}
      {embedSrc &&
        (showMap ? (
          <iframe
            src={embedSrc}
            title={mapTitle}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="aspect-video w-full rounded-md border border-border"
          />
        ) : (
          <Button variant="ghost" onClick={() => setShowMap(true)}>
            顯示地圖
          </Button>
        ))}
    </section>
  );
}
