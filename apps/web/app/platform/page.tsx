'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Overview = {
  totals: { users: number; companies: number; cards: number; activeCards: number; leads: number; analyticsEvents: number; feedback: number };
  activity30Days: { newUsers: number; newCards: number; newLeads: number; profileViews: number };
  leadStatuses: { status: string; count: number }[];
  subscriptions: { plan: string; status: string; count: number }[];
  feedback: { total: number; new: number; averageRating: number | null };
  revenue: { configured: boolean; available: boolean; activeSubscriptions: number; grossMrrByCurrency: Record<string, number>; note: string };
};
type Health = { checkedAt: string; database: 'healthy' | 'unavailable'; integrations: { stripe: boolean; cloudinary: boolean; invitationEmail: boolean; adsEnabled: boolean } };
type FeedbackItem = {
  id: string; rating: number; category: string; comment: string | null; status: string; createdAt: string;
  user: { name: string; email: string };
};

async function parse(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Unable to load platform data.');
  return data;
}

export default function PlatformDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const [summary, items, healthResult] = await Promise.all([
        fetch('/api/platform/overview', { cache: 'no-store' }).then(parse),
        fetch('/api/platform/feedback', { cache: 'no-store' }).then(parse),
        fetch('/api/platform/health', { cache: 'no-store' }).then(parse),
      ]);
      setOverview(summary); setFeedback(items); setHealth(healthResult);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load platform data.'); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function updateStatus(id: string, status: string) {
    setBusyId(id); setError('');
    try {
      await parse(await fetch(`/api/platform/feedback/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }),
      }));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update feedback.'); }
    finally { setBusyId(''); }
  }

  async function deleteFeedback(id: string) {
    if (!window.confirm('Delete this feedback comment and rating permanently?')) return;
    setBusyId(id); setError('');
    try {
      await parse(await fetch(`/api/platform/feedback/${id}`, { method: 'DELETE' }));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete feedback.'); }
    finally { setBusyId(''); }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-300">NFCConnect control center</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Platform owner dashboard</h1><p className="mt-2 text-sm text-slate-400">Product adoption, subscription status, and customer experience.</p></div><Link href="/dashboard" className="text-sm font-semibold text-teal-300 hover:text-teal-200">Personal dashboard →</Link></div>
        {error && <div className="mb-5 rounded-xl border border-rose-300/30 bg-rose-300/10 p-4 text-sm text-rose-200">{error}{error.toLowerCase().includes('administrator') && <p className="mt-2 text-xs text-slate-300">Promote the platform owner account using the documented one-time database command in docs/PLATFORM_OWNER_SETUP.md.</p>}</div>}
        {overview && <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[
            ['Registered users', overview.totals.users], ['Company workspaces', overview.totals.companies], ['Total digital cards', overview.totals.cards], ['Active digital cards', overview.totals.activeCards], ['Captured leads', overview.totals.leads], ['Analytics events', overview.totals.analyticsEvents], ['Feedback submissions', overview.totals.feedback],
          ].map(([label, value]) => {
            const href = label === 'Registered users' ? '/platform/users' : label === 'Company workspaces' ? '/platform/companies' : null;
            const content = <><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p>{href && <p className="mt-2 text-xs text-teal-300">View all →</p>}</>;
            return href
              ? <Link key={label} href={href} className="rounded-2xl border border-white/10 bg-slate-900 p-5 transition hover:border-teal-400/50 hover:bg-slate-800">{content}</Link>
              : <div key={label} className="rounded-2xl border border-white/10 bg-slate-900 p-5">{content}</div>;
          })}</div>
          {health && <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">System health and integrations</h2><span className="text-xs text-slate-500">Checked {new Date(health.checkedAt).toLocaleTimeString()}</span></div><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[
            { label: 'Database', active: health.database === 'healthy' },
            { label: 'Stripe keys', active: health.integrations.stripe },
            { label: 'Cloudinary', active: health.integrations.cloudinary },
            { label: 'Invitation email', active: health.integrations.invitationEmail },
            { label: 'Ads enabled', active: health.integrations.adsEnabled },
          ].map((item) => <div key={item.label} className="flex items-center justify-between rounded-xl bg-slate-950 p-3"><span className="text-sm">{item.label}</span><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.active ? 'bg-teal-300/10 text-teal-300' : 'bg-slate-800 text-slate-400'}`}>{item.active ? 'READY' : 'NOT CONFIGURED'}</span></div>)}</div></section>}

          <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-6"><h2 className="text-lg font-semibold">Last 30 days</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[
            ['New users', overview.activity30Days.newUsers], ['New cards', overview.activity30Days.newCards], ['New leads', overview.activity30Days.newLeads], ['Profile views', overview.activity30Days.profileViews],
          ].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-950 p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div><div className="mt-5 flex flex-wrap gap-2">{overview.leadStatuses.map((item) => <span key={item.status} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-300">{item.status}: {item.count}</span>)}</div></section>

          <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Recurring revenue estimate</h2><span className="text-xs text-slate-500">{overview.revenue.activeSubscriptions} active Stripe subscriptions</span></div>{!overview.revenue.available ? <p className="mt-3 text-sm text-slate-400">{overview.revenue.note}</p> : <><div className="mt-4 flex flex-wrap gap-3">{Object.entries(overview.revenue.grossMrrByCurrency).length === 0 ? <p className="text-sm text-slate-400">No active recurring price items found.</p> : Object.entries(overview.revenue.grossMrrByCurrency).map(([currency, amount]) => <div key={currency} className="min-w-40 rounded-xl bg-slate-950 p-4"><p className="text-xs text-slate-400">Gross MRR · {currency}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{amount.toLocaleString(undefined, { style: 'currency', currency })}</p></div>)}</div><p className="mt-3 text-xs text-slate-500">{overview.revenue.note}</p></>}</section>

          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1fr]">
            <section className="rounded-2xl border border-white/10 bg-slate-900 p-6"><h2 className="text-lg font-semibold">Subscription distribution</h2><div className="mt-4 space-y-3">{overview.subscriptions.length === 0 ? <p className="text-sm text-slate-400">No subscription records yet.</p> : overview.subscriptions.map((item) => <div key={`${item.plan}-${item.status}`} className="flex items-center justify-between border-b border-white/10 pb-3 text-sm"><div><p className="font-semibold">{item.plan}</p><p className="text-xs text-slate-500">{item.status.replaceAll('_',' ')}</p></div><span className="text-lg font-semibold tabular-nums">{item.count}</span></div>)}</div><p className="mt-4 text-xs text-slate-500">Subscription counts are live database records. Gross MRR is an estimate from active Stripe price items; it is not net collected revenue.</p></section>
            <section className="rounded-2xl border border-white/10 bg-slate-900 p-6"><h2 className="text-lg font-semibold">Customer experience</h2><div className="mt-5 grid grid-cols-2 gap-4"><div className="rounded-xl bg-slate-950 p-4"><p className="text-xs text-slate-400">Average rating</p><p className="mt-2 text-3xl font-semibold">{overview.feedback.averageRating === null ? '—' : overview.feedback.averageRating.toFixed(1)}<span className="ml-1 text-lg text-amber-300">★</span></p></div><div className="rounded-xl bg-slate-950 p-4"><p className="text-xs text-slate-400">New feedback</p><p className="mt-2 text-3xl font-semibold">{overview.feedback.new}</p></div></div><p className="mt-4 text-sm text-slate-400">Review ratings, comments, feature requests, and reported problems below.</p></section>
          </div>
          <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Customer feedback and ratings</h2><p className="mt-1 text-sm text-slate-400">Most recent 250 submissions.</p></div><button onClick={() => void load()} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5">Refresh</button></div>
            <div className="mt-5 space-y-3">{feedback.length === 0 ? <p className="text-sm text-slate-400">No feedback submitted yet.</p> : feedback.map((item) => <article key={item.id} className="rounded-xl border border-white/10 bg-slate-950 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{item.user.name} <span className="font-normal text-slate-500">· {item.user.email}</span></p><p className="mt-1 text-xs text-slate-500">{item.category.replaceAll('_',' ')} · {new Date(item.createdAt).toLocaleString()}</p></div><div className="text-right"><p className="text-lg tracking-wider text-amber-300">{'★'.repeat(item.rating)}<span className="text-slate-700">{'★'.repeat(5-item.rating)}</span></p><div className="mt-2 flex items-center gap-2"><select value={item.status} disabled={busyId === item.id} onChange={(e) => void updateStatus(item.id, e.target.value)} className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1 text-xs"><option value="NEW">New</option><option value="REVIEWED">Reviewed</option><option value="PLANNED">Planned</option><option value="RESOLVED">Resolved</option></select><button disabled={busyId === item.id} onClick={() => void deleteFeedback(item.id)} className="text-xs font-semibold text-rose-300 hover:text-rose-200">Delete</button></div></div></div>{item.comment && <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">{item.comment}</p>}</article>)}</div>
          </section>
        </>}
      </div>
    </main>
  );
}
