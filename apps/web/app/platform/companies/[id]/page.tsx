'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function PlatformCompanyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  useEffect(() => { void params.then(value => setId(value.id)); }, [params]);
  const [company, setCompany] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    fetch(`/api/platform/companies/${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.message || 'Unable to load company'); return d; })
      .then(setCompany)
      .catch(e => setError(e.message));
  }, [id]);

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/platform/companies" className="text-sm text-teal-300">← All companies</Link>
        {error && <p className="mt-6 text-rose-300">{error}</p>}
        {!company && !error && <p className="mt-6 text-slate-400">Loading company...</p>}
        {company && <>
          <h1 className="mt-5 text-3xl font-semibold">{company.name}</h1>
          <p className="mt-2 text-slate-400">/{company.slug}</p>
          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-slate-900 p-5"><p className="text-xs text-slate-400">Company owner</p><p className="mt-2 font-semibold">{company.owner.name}</p><p className="text-sm text-slate-400">{company.owner.email}</p><Link href={`/platform/users/${company.owner.id}`} className="mt-2 inline-block text-xs text-teal-300">View user →</Link></div>
            <div className="rounded-xl border border-white/10 bg-slate-900 p-5"><p className="text-xs text-slate-400">Subscription</p><p className="mt-2 font-semibold">{company.owner.subscription?.plan ?? 'None'} · {company.owner.subscription?.status ?? 'None'}</p></div>
            <div className="rounded-xl border border-white/10 bg-slate-900 p-5"><p className="text-xs text-slate-400">Seat allocation</p><p className="mt-2 text-xl font-semibold">{company.includedSeats + company.additionalSeats}</p><p className="text-xs text-slate-400">{company.includedSeats} included + {company.additionalSeats} additional</p></div>
          </section>
          <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5"><h2 className="text-lg font-semibold">Members ({company.memberships.length})</h2>{company.memberships.map((m: any) => <div key={m.id} className="mt-3 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-3 text-sm"><div><Link href={`/platform/users/${m.user.id}`} className="text-teal-300 hover:underline">{m.user.name}</Link><p className="text-slate-400">{m.user.email}</p></div><span className="text-slate-300">{m.role} · {m.department || 'No department'}</span></div>)}</section>
          <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5"><h2 className="text-lg font-semibold">Digital cards ({company.cards.length})</h2>{company.cards.map((card: any) => <div key={card.id} className="mt-3 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-3 text-sm"><span>{card.fullName} · {card.slug}</span><span className={card.isActive ? 'text-teal-300' : 'text-slate-500'}>{card.isActive ? 'Active' : 'Inactive'}</span></div>)}</section>
          <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5"><h2 className="text-lg font-semibold">Invitations ({company.invitations.length})</h2>{company.invitations.map((invite: any) => <div key={invite.id} className="mt-3 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-3 text-sm"><span>{invite.email} · {invite.role}</span><span className="text-slate-400">{invite.status}</span></div>)}{!company.invitations.length && <p className="mt-3 text-sm text-slate-400">No invitations.</p>}</section>
        </>}
      </div>
    </main>
  );
}
