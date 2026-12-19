import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

type AdSlotProps = { placement: "explore" };

let adsScriptPromise: Promise<boolean> | null = null;

function loadAdsenseScript(client: string) {
  if (adsScriptPromise) return adsScriptPromise;

  adsScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      "script[data-hanipick-adsense]",
    );
    if (existing?.dataset.ready === "true") {
      resolve(true);
      return;
    }

    const script = existing ?? document.createElement("script");
    script.async = true;
    script.crossOrigin = "anonymous";
    script.dataset.hanipickAdsense = "true";
    script.addEventListener(
      "load",
      () => {
        script.dataset.ready = "true";
        resolve(true);
      },
      { once: true },
    );
    script.addEventListener(
      "error",
      () => {
        adsScriptPromise = null;
        resolve(false);
      },
      { once: true },
    );

    if (!existing) {
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
      document.head.append(script);
    }
  });

  return adsScriptPromise;
}

export function AdSlot({ placement }: AdSlotProps) {
  const adRef = useRef<HTMLModElement>(null);
  const client = import.meta.env.VITE_ADSENSE_CLIENT?.trim() ?? "";
  const slot =
    placement === "explore"
      ? (import.meta.env.VITE_ADSENSE_SLOT_EXPLORE?.trim() ?? "")
      : "";
  const ready = /^ca-pub-\d+$/.test(client) && /^\d+$/.test(slot);

  useEffect(() => {
    const ad = adRef.current;
    if (!ready || !ad || ad.dataset.requested === "true") return;

    void loadAdsenseScript(client).then((loaded) => {
      if (!loaded || !ad.isConnected || ad.dataset.requested === "true") return;
      ad.dataset.requested = "true";
      try {
        (window.adsbygoogle ||= []).push({});
      } catch {
        ad.dataset.requested = "false";
      }
    });
  }, [client, ready, slot]);

  if (!ready) return null;

  return (
    <aside className="ad-slot" aria-label="광고">
      <span className="ad-disclosure">광고</span>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
