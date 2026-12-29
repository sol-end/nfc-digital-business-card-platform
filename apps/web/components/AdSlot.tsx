'use client';

import Script from 'next/script';
import { useEffect } from 'react';

type AdSlotProps = { slot?: string; className?: string };

export default function AdSlot({ slot, className = '' }: AdSlotProps) {
  const enabled = process.env.NEXT_PUBLIC_ADS_ENABLED === 'true';
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID;
  const adSlot = slot ?? process.env.NEXT_PUBLIC_ADSENSE_PUBLIC_CARD_SLOT;

  useEffect(() => {
    if (!enabled || !client || !adSlot) return;
    try {
      const adsWindow = window as typeof window & { adsbygoogle?: unknown[] };
      (adsWindow.adsbygoogle = adsWindow.adsbygoogle || []).push({});
    } catch {
      // Ad blockers and unapproved inventory should never affect card rendering.
    }
  }, [enabled, client, adSlot]);

  if (!enabled || !client || !adSlot) return null;

  return (
    <div className={`mx-auto my-5 min-h-16 w-full max-w-3xl overflow-hidden text-center ${className}`} aria-label="Advertisement">
      <Script
        id="nfcconnect-adsense"
        async
        strategy="afterInteractive"
        crossOrigin="anonymous"
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`}
      />
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={client}
        data-ad-slot={adSlot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
