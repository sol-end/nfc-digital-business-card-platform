'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function PlatformUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState('');
  useEffect(() => { void params.then(value => setId(value.id)); }, [params]);
  const [user, setUser] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    fetch(`/api/platform/users/${encodeURIComponent(id)}`, { cache: 'no-store' })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.message || 'Unable to load user'); return d; })
      .then(setUser)
      .catch(e => setError(e.message));
  }, [id]);

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/platform/users" className="text-sm text-teal-300">← All users</Link>
        {error && <p className="mt-6 text-rose-300">{error}</p>}
        {!user && !error && <p className="mt-6 text-slate-400">Loading user...</p>}
        {user && <>
          <h1 className="mt-5 text-3xl font-semibold">{user.name}</h1>
          <p className="mt-2 text-slate-400">{user.email}</p>
          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-slate-900 p-5"><p className="text-xs text-slate-400">Platform role</p><p className="mt-2 font-semibold">{user.platformRole}</p></div>
            <div className="rounded-xl border border-white/10 bg-slate-900 p-5"><p className="text-xs text-slate-400">Subscription</p><p className="mt-2 font-semibold">{user.subscription ? `${user.subscription.plan} · ${user.subscription.status}` : 'None'}</p></div>
            <div className="rounded-xl border border-white/10 bg-slate-900 p-5"><p className="text-xs text-slate-400">Registered</p><p className="mt-2 font-semibold">{new Date(user.createdAt).toLocaleDateString()}</p></div>
          </section>
          <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5"><h2 className="text-lg font-semibold">Digital cards ({user.cards.length})</h2>{user.cards.length ? user.cards.map((card: any) => <div key={card.id} className="mt-3 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-3 text-sm"><span>{card.fullName} · {card.slug}</span><span className={card.isActive ? 'text-teal-300' : 'text-slate-500'}>{card.isActive ? 'Active' : 'Inactive'}</span></div>) : <p className="mt-3 text-sm text-slate-400">No cards.</p>}</section>
          <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5"><h2 className="text-lg font-semibold">Company memberships ({user.memberships.length})</h2>{user.memberships.length ? user.memberships.map((m: any) => <div key={m.id} className="mt-3 border-t border-white/10 pt-3 text-sm"><Link className="text-teal-300 hover:underline" href={`/platform/companies/${m.company.id}`}>{m.company.name}</Link><p className="mt-1 text-slate-400">{m.role} · {m.department || 'No department'}</p></div>) : <p className="mt-3 text-sm text-slate-400">No memberships.</p>}</section>
          <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5"><h2 className="text-lg font-semibold">Owned companies ({user.ownedCompanies.length})</h2>{user.ownedCompanies.map((c: any) => <p key={c.id} className="mt-3"><Link className="text-teal-300 hover:underline" href={`/platform/companies/${c.id}`}>{c.name}</Link></p>)}{!user.ownedCompanies.length && <p className="mt-3 text-sm text-slate-400">No owned companies.</p>}</section>
        </>}
      </div>
    </main>
  );
}
