'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type Company = {
  id: string;
  name: string;
  slug: string;
  includedSeats: number;
  additionalSeats: number;
  createdAt: string;
  owner: { id: string; name: string; email: string; subscription: { plan: string; status: string } | null };
  _count: { memberships: number; cards: number; invitations: number };
};

export default function PlatformCompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/platform/companies?search=${encodeURIComponent(search)}`, { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Unable to load companies');
        setCompanies(data);
        setError('');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to load companies');
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/platform" className="text-sm text-teal-300 hover:text-teal-200">← Platform dashboard</Link>
        <h1 className="mt-5 text-3xl font-semibold">Company workspaces</h1>
        <p className="mt-2 text-sm text-slate-400">Review company owners, subscriptions, seats and employee accounts.</p>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search company or owner..." className="mt-6 w-full max-w-lg rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-sm outline-none focus:border-teal-400" />
        {error && <p className="mt-5 text-sm text-rose-300">{error}</p>}
        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
          {loading ? <p className="p-6 text-sm text-slate-400">Loading companies...</p> : companies.length === 0 ? <p className="p-6 text-sm text-slate-400">No companies found.</p> : companies.map(company => (
            <Link key={company.id} href={`/platform/companies/${company.id}`} className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 p-5 last:border-0 hover:bg-white/5">
              <div><p className="font-semibold">{company.name}</p><p className="mt-1 text-sm text-slate-400">Owner: {company.owner.name} · {company.owner.email}</p><p className="mt-2 text-xs text-slate-500">Created {new Date(company.createdAt).toLocaleDateString()}</p></div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-slate-800 px-3 py-1.5">{company.owner.subscription?.plan ?? 'NO PLAN'} · {company.owner.subscription?.status ?? 'NO SUBSCRIPTION'}</span>
                <span className="rounded-full bg-slate-800 px-3 py-1.5">{company._count.memberships} members</span>
                <span className="rounded-full bg-slate-800 px-3 py-1.5">{company._count.cards} cards</span>
                <span className="rounded-full bg-slate-800 px-3 py-1.5">{company.includedSeats + company.additionalSeats} seats</span>
                <span className="text-teal-300">View details →</span>
              </div>
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Showing up to 250 workspaces.</p>
      </div>
    </main>
  );
}
