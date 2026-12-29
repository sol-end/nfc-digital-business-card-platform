import { notFound } from 'next/navigation';
import type { CSSProperties } from 'react';
import { cookies } from 'next/headers';
import { API_URL, type PublicCard } from '../../../lib/api';
import CardActions from './card-actions';
import LeadForm from './lead-form';
import AdSlot from '../../../components/AdSlot';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ source?: string | string[] }>;
};

export const instant = false;

type LeadSource = 'NFC' | 'QR' | 'DIRECT';

function getLeadSource(value: string | string[] | undefined): LeadSource {
  if (value === 'nfc') return 'NFC';
  if (value === 'qr') return 'QR';
  return 'DIRECT';
}

export default async function PublicCardPage({
  params,
  searchParams,
}: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    notFound();
  }

  const source = getLeadSource(query.source);
  const cookieStore = await cookies();
  const token = cookieStore.get('nfc_session')?.value;

  const response = await fetch(
    `${API_URL}/cards/public/${encodeURIComponent(slug)}?source=${source}`,
    {
      cache: 'no-store',
      headers: token
        ? { Authorization: `Bearer ${token}` }
        : undefined,
    },
  );

  if (response.status === 404) notFound();
  if (!response.ok) throw new Error('Unable to load card');

  const card: PublicCard = await response.json();
  const brandStyle = { '--brand-accent': card.brandAccent ?? '#22d3ee', '--brand-background': card.brandBackground ?? 'var(--surface)', '--brand-font': card.brandFontFamily === 'serif' ? 'Georgia, serif' : 'var(--font-geist-sans)', '--brand-text': card.brandTextColor ?? 'var(--foreground)', '--brand-muted': card.brandMutedColor ?? 'var(--muted)' } as CSSProperties;
  const initials = card.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <main style={brandStyle} className="min-h-screen bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--brand-accent)]">
            Digital Business Card
          </p>
          <p className="mt-2 text-sm text-[var(--brand-muted)]">
            Connect. Share. Grow.
          </p>
        </div>

        <article style={{ fontFamily: 'var(--brand-font)', backgroundColor: 'var(--brand-background)' }} className={`overflow-hidden rounded-[2rem] border border-[var(--line)] shadow-[0_30px_100px_rgba(0,0,0,0.22)] ${card.brandTemplate === 'minimal' ? 'rounded-xl' : card.brandTemplate === 'bold' ? 'rounded-[2.5rem]' : 'rounded-[2rem]'}`}>
          <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
            <section className="min-w-0">
              <div className="flex h-36 w-36 items-center justify-center rounded-[1.75rem] border-[6px] border-[#101827] bg-gradient-to-br from-cyan-300 to-blue-600 text-4xl font-bold text-slate-950 shadow-xl overflow-hidden sm:h-40 sm:w-40 sm:text-5xl">
                {card.imageUrl ? (
                  <img
                    src={card.imageUrl}
                    alt={card.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials || '?'}</span>
                )}
              </div>

              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-accent)]">
                  Hello, I&apos;m
                </p>

                <h1 className="mt-2 break-words text-3xl font-bold tracking-tight sm:text-4xl">
                  {card.fullName}
                </h1>

                {card.jobTitle && (
                  <p className="mt-3 text-lg font-medium text-[var(--brand-accent)]">
                    {card.jobTitle}
                  </p>
                )}

                {card.company && (
                  <div className="mt-2 flex items-center gap-3">
                    {card.brandLogoUrl && <img src={card.brandLogoUrl} alt={`${card.company} logo`} className="h-9 w-9 rounded-lg border border-white/10 object-contain p-1" />}
                    <p className="text-base text-[var(--brand-muted)]">{card.company}</p>
                  </div>
                )}
              </div>

              {card.bio && (
                <div className="mt-8 border-t border-white/10 pt-7">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--brand-muted)]">
                    About me
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[var(--brand-muted)]">
                    {card.bio}
                  </p>
                </div>
              )}

              <div className="mt-8 border-t border-white/10 pt-7">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--brand-muted)]">
                  Contact information
                </h2>

                <div className="mt-4 space-y-3">
                  {card.email && (
                    <a
                      href={`mailto:${card.email}`}
                      className="group flex min-w-0 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-[var(--brand-accent)] hover:bg-[color-mix(in_srgb,var(--brand-accent)_8%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand-accent)_12%,transparent)] text-lg text-[var(--brand-accent)]">
                        @
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-[var(--brand-muted)]">Email</span>
                        <span className="mt-1 block break-all text-sm text-[var(--brand-muted)]">
                          {card.email}
                        </span>
                      </span>
                      <span className="text-[var(--brand-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--brand-accent)]">
                        →
                      </span>
                    </a>
                  )}

                  {card.phone && (
                    <a
                      href={`tel:${card.phone}`}
                      className="group flex min-w-0 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-[var(--brand-accent)] hover:bg-[color-mix(in_srgb,var(--brand-accent)_8%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand-accent)_12%,transparent)] text-lg text-[var(--brand-accent)]">
                        ☎
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-[var(--brand-muted)]">Phone</span>
                        <span className="mt-1 block break-all text-sm text-[var(--brand-muted)]">
                          {card.phone}
                        </span>
                      </span>
                      <span className="text-[var(--brand-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--brand-accent)]">
                        →
                      </span>
                    </a>
                  )}

                  {card.website && (
                    <a
                      href={card.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-w-0 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-[var(--brand-accent)] hover:bg-[color-mix(in_srgb,var(--brand-accent)_8%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)]"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--brand-accent)_12%,transparent)] text-lg text-[var(--brand-accent)]">
                        ↗
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-[var(--brand-muted)]">Website</span>
                        <span className="mt-1 block break-all text-sm text-[var(--brand-muted)]">
                          {card.website}
                        </span>
                      </span>
                      <span className="text-[var(--brand-muted)] transition group-hover:translate-x-1 group-hover:text-[var(--brand-accent)]">
                        →
                      </span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            <aside className="min-w-0 lg:border-l lg:border-white/10 lg:pl-8">
              <div className="rounded-2xl border border-[color-mix(in_srgb,var(--brand-accent)_25%,transparent)] bg-gradient-to-br from-[color-mix(in_srgb,var(--brand-accent)_12%,transparent)] to-blue-500/[0.04] p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--brand-accent)]">
                  Let&apos;s connect
                </p>
                <h2 className="mt-2 text-xl font-bold">
                  Keep in touch
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--brand-muted)]">
                  Save this contact to your phone or share this digital card
                  with someone.
                </p>
                <CardActions card={card} />
              </div>

              <LeadForm
                slug={slug}
                source={source}
                fullName={card.fullName}
              />
            </aside>
          </div>
        </article>

        {card.showWatermark && <AdSlot />}

        <footer className="py-7 text-center text-xs text-[var(--brand-muted)]">
          {card.showWatermark ? (
            <a href="/" className="font-semibold tracking-wide text-[var(--brand-accent)] hover:text-[var(--brand-accent)]">Powered by NFCConnect</a>
          ) : (
            <span>Digital identity. One simple connection.</span>
          )}
        </footer>
      </div>
    </main>
  );
}
