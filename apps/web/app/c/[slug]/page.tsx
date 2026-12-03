import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { API_URL, type PublicCard } from '../../../lib/api';
import CardActions from './card-actions';
import LeadForm from './lead-form';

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
  const initials = card.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  return (
    <main className="min-h-screen bg-[#080d18] px-4 py-8 text-white sm:px-6 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-400">
            Digital Business Card
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Connect. Share. Grow.
          </p>
        </div>

        <article className="overflow-hidden rounded-[2rem] border border-white/10 bg-[#101827] shadow-[0_30px_100px_rgba(0,0,0,0.45)]">
          <div className="relative h-36 overflow-hidden bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-800 sm:h-48">
            <div className="absolute -right-10 -top-24 h-72 w-72 rounded-full border border-white/15" />
            <div className="absolute -right-2 -top-16 h-56 w-56 rounded-full border border-white/10" />
            <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-5 left-6 text-xs font-semibold uppercase tracking-[0.25em] text-white/75 sm:left-10">
              Professional profile
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
            <section className="min-w-0">
              <div className="-mt-20 flex h-28 w-28 items-center justify-center rounded-[1.75rem] border-[6px] border-[#101827] bg-gradient-to-br from-cyan-300 to-blue-600 text-4xl font-bold text-slate-950 shadow-xl sm:-mt-24 sm:h-32 sm:w-32 sm:text-5xl">
                {initials || '?'}
              </div>

              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
                  Hello, I&apos;m
                </p>

                <h1 className="mt-2 break-words text-3xl font-bold tracking-tight sm:text-4xl">
                  {card.fullName}
                </h1>

                {card.jobTitle && (
                  <p className="mt-3 text-lg font-medium text-cyan-300">
                    {card.jobTitle}
                  </p>
                )}

                {card.company && (
                  <p className="mt-1 text-base text-slate-400">
                    {card.company}
                  </p>
                )}
              </div>

              {card.bio && (
                <div className="mt-8 border-t border-white/10 pt-7">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                    About me
                  </h2>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                    {card.bio}
                  </p>
                </div>
              )}

              <div className="mt-8 border-t border-white/10 pt-7">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                  Contact information
                </h2>

                <div className="mt-4 space-y-3">
                  {card.email && (
                    <a
                      href={`mailto:${card.email}`}
                      className="group flex min-w-0 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-cyan-400/40 hover:bg-cyan-400/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-lg text-cyan-300">
                        @
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-slate-500">Email</span>
                        <span className="mt-1 block break-all text-sm text-slate-200">
                          {card.email}
                        </span>
                      </span>
                      <span className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-300">
                        →
                      </span>
                    </a>
                  )}

                  {card.phone && (
                    <a
                      href={`tel:${card.phone}`}
                      className="group flex min-w-0 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-cyan-400/40 hover:bg-cyan-400/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-lg text-cyan-300">
                        ☎
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-slate-500">Phone</span>
                        <span className="mt-1 block break-all text-sm text-slate-200">
                          {card.phone}
                        </span>
                      </span>
                      <span className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-300">
                        →
                      </span>
                    </a>
                  )}

                  {card.website && (
                    <a
                      href={card.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-w-0 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition hover:border-cyan-400/40 hover:bg-cyan-400/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-lg text-cyan-300">
                        ↗
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-slate-500">Website</span>
                        <span className="mt-1 block break-all text-sm text-slate-200">
                          {card.website}
                        </span>
                      </span>
                      <span className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-300">
                        →
                      </span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            <aside className="min-w-0 lg:border-l lg:border-white/10 lg:pl-8">
              <div className="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/10 to-blue-500/[0.04] p-5 sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">
                  Let&apos;s connect
                </p>
                <h2 className="mt-2 text-xl font-bold">
                  Keep in touch
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">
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

        <footer className="py-7 text-center text-xs text-slate-600">
          Digital identity. One simple connection.
        </footer>
      </div>
    </main>
  );
}
