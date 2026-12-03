'use client';

import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import type { PublicCard } from '../../../lib/api';

function escapeVCard(value: string) {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export default function CardActions({ card }: { card: PublicCard }) {
  const [url, setUrl] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    const directUrl = new URL(
      currentUrl.origin + currentUrl.pathname,
    );
    const qrTrackingUrl = new URL(directUrl);

    qrTrackingUrl.searchParams.set('source', 'qr');

    setUrl(directUrl.toString());
    setQrUrl(qrTrackingUrl.toString());
  }, []);

  function saveContact() {
    const fields = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${escapeVCard(card.fullName)}`,
      ...(card.company ? [`ORG:${escapeVCard(card.company)}`] : []),
      ...(card.jobTitle ? [`TITLE:${escapeVCard(card.jobTitle)}`] : []),
      ...(card.email ? [`EMAIL:${escapeVCard(card.email)}`] : []),
      ...(card.phone ? [`TEL:${escapeVCard(card.phone)}`] : []),
      ...(card.website ? [`URL:${escapeVCard(card.website)}`] : []),
      'END:VCARD',
    ];

    const blob = new Blob([fields.join('\r\n') + '\r\n'], {
      type: 'text/vcard;charset=utf-8',
    });

    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = downloadUrl;
    link.download = `${card.slug}.vcf`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }

  async function copyCardLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="mt-6">
      <button
        type="button"
        onClick={saveContact}
        className="w-full rounded-xl bg-cyan-400 px-5 py-4 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-950/30 transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
      >
        ↓ &nbsp; Save contact
      </button>

      {qrUrl && (
        <div className="mt-7 border-t border-white/10 pt-7 text-center">
          <h3 className="text-sm font-semibold text-white">
            Share this card
          </h3>
          <p className="mt-2 text-xs leading-5 text-slate-400">
            Scan this QR code to open this digital business card.
          </p>

          <div className="mx-auto mt-5 inline-block rounded-2xl bg-white p-4 shadow-xl">
            <QRCodeSVG
              value={qrUrl}
              size={176}
              level="H"
              includeMargin={false}
              title="QR code for this digital business card"
            />
          </div>

          <button
            type="button"
            onClick={copyCardLink}
            disabled={!url}
            className="mt-5 w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-50"
          >
            {copied ? '✓ Link copied' : 'Copy card link'}
          </button>
        </div>
      )}
    </section>
  );
}
