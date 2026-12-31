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

type FinancialTotals = {
  payments: number;
  refunds: number;
  fees: number;
  net: number;
  paymentCount: number;
  refundCount: number;
};

type FinancialTransaction = {
  id: string;
  type: string;
  description: string | null;
  currency: string;
  amount: number;
  fee: number;
  net: number;
  createdAt: string;
  status: string;
};

type FinancialReport = {
  mode: 'test' | 'blocked';
  available: boolean;
  days?: number;
  startDate?: string;
  endDate?: string;
  totalTransactions?: number;
  displayedTransactions?: number;
  totalsByCurrency: Record<string, FinancialTotals>;
  transactions: FinancialTransaction[];
  note: string;
};

type PerformanceAnalytics = {
  days: number;
  summary: {
    newUsers: number;
    newCompanies: number;
    newCards: number;
    activeCards: number;
    newLeads: number;
    convertedLeads: number;
    leadConversionRate: number;
    profileViews: number;
    clicks: number;
    totalAnalyticsEvents: number;
  };
  timeline: {
    date: string;
    users: number;
    companies: number;
    cards: number;
    leads: number;
    profileViews: number;
    clicks: number;
  }[];
  eventsByType: Record<string, number>;
  trafficSources: Record<string, number>;
  leadStatuses: Record<string, number>;
  leadSources: Record<string, number>;
  note: string;
};

function formatStripeMoney(amount: number, currency: string) {
  const formatter = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: currency.toUpperCase(),
  });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amount / (10 ** digits));
}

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
  const [financialReport, setFinancialReport] = useState<FinancialReport | null>(null);
  const [financialDays, setFinancialDays] = useState<7 | 30 | 90>(30);
  const [financialLoading, setFinancialLoading] = useState(false);
  const [financialError, setFinancialError] = useState('');
  const [performance, setPerformance] = useState<PerformanceAnalytics | null>(null);
  const [performanceDays, setPerformanceDays] = useState<7 | 30 | 90 | 365>(30);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState('');
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackCategory, setFeedbackCategory] = useState('ALL');
  const [feedbackStatus, setFeedbackStatus] = useState('ALL');
  const [feedbackRating, setFeedbackRating] = useState('ALL');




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

  const loadFinancialReport = useCallback(async (days: number) => {
    setFinancialLoading(true);
    setFinancialError('');

    try {
      const report = await parse(
        await fetch(`/api/platform/financial-report?days=${days}`, {
          cache: 'no-store',
        })
      );
      setFinancialReport(report);
    } catch (err) {
      setFinancialError(
        err instanceof Error ? err.message : 'Unable to load Stripe financial report.'
      );
    } finally {
      setFinancialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFinancialReport(financialDays);
  }, [financialDays, loadFinancialReport]);


  const loadPerformanceAnalytics = useCallback(async (days: number) => {
    setPerformanceLoading(true);
    setPerformanceError('');

    try {
      const result = await parse(
        await fetch(`/api/platform/performance?days=${days}`, {
          cache: 'no-store',
        })
      );
      setPerformance(result);
    } catch (err) {
      setPerformanceError(
        err instanceof Error ? err.message : 'Unable to load performance analytics.'
      );
    } finally {
      setPerformanceLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPerformanceAnalytics(performanceDays);
  }, [performanceDays, loadPerformanceAnalytics]);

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


  const filteredFeedback = feedback.filter((item) => {
    const search = feedbackSearch.trim().toLowerCase();
    const matchesSearch =
      !search ||
      item.user.name.toLowerCase().includes(search) ||
      item.user.email.toLowerCase().includes(search) ||
      (item.comment ?? '').toLowerCase().includes(search);

    return (
      matchesSearch &&
      (feedbackCategory === 'ALL' || item.category === feedbackCategory) &&
      (feedbackStatus === 'ALL' || item.status === feedbackStatus) &&
      (feedbackRating === 'ALL' || item.rating === Number(feedbackRating))
    );
  });

  const ratingDistribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: feedback.filter((item) => item.rating === rating).length,
  }));

  const resolvedFeedback = feedback.filter(
    (item) => item.status === 'RESOLVED'
  ).length;

  const averageRating =
    feedback.length > 0
      ? feedback.reduce((sum, item) => sum + item.rating, 0) / feedback.length
      : null;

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

          <section className="mt-6 rounded-2xl border border-teal-400/30 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">Stripe financial report</h2>
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-300">
                    STRIPE TEST MODE
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Actual payments, refunds, processing fees, and net amounts from Stripe test transactions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={financialDays}
                  onChange={(e) => setFinancialDays(Number(e.target.value) as 7 | 30 | 90)}
                  className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm"
                  aria-label="Financial report period"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                </select>
                <button
                  onClick={() => void loadFinancialReport(financialDays)}
                  disabled={financialLoading}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5 disabled:opacity-50"
                >
                  {financialLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>
            </div>

            {financialError && (
              <p className="mt-4 rounded-lg border border-rose-300/30 bg-rose-300/10 p-3 text-sm text-rose-200">
                {financialError}
              </p>
            )}

            {financialLoading && !financialReport && (
              <p className="mt-5 text-sm text-slate-400">Loading Stripe test transactions...</p>
            )}

            {financialReport && !financialReport.available && (
              <p className="mt-5 rounded-xl bg-slate-950 p-4 text-sm text-slate-300">
                {financialReport.note}
              </p>
            )}

            {financialReport?.available && (
              <>
                <p className="mt-4 text-xs text-slate-500">
                  Period: {financialReport.startDate ? new Date(financialReport.startDate).toLocaleDateString() : '—'}
                  {' – '}
                  {financialReport.endDate ? new Date(financialReport.endDate).toLocaleDateString() : '—'}
                  {' · '}
                  {financialReport.totalTransactions ?? 0} transactions
                </p>

                {Object.entries(financialReport.totalsByCurrency).length === 0 ? (
                  <p className="mt-4 rounded-xl bg-slate-950 p-4 text-sm text-slate-400">
                    No payment or refund transactions were found for this period.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {Object.entries(financialReport.totalsByCurrency).map(([currency, totals]) => (
                      <div key={currency} className="contents">
                        <div className="rounded-xl bg-slate-950 p-4">
                          <p className="text-xs text-slate-400">Payments · {currency.toUpperCase()}</p>
                          <p className="mt-2 text-xl font-semibold tabular-nums">
                            {formatStripeMoney(totals.payments, currency)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{totals.paymentCount} payments</p>
                        </div>
                        <div className="rounded-xl bg-slate-950 p-4">
                          <p className="text-xs text-slate-400">Refunds · {currency.toUpperCase()}</p>
                          <p className="mt-2 text-xl font-semibold tabular-nums">
                            {formatStripeMoney(totals.refunds, currency)}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">{totals.refundCount} refunds</p>
                        </div>
                        <div className="rounded-xl bg-slate-950 p-4">
                          <p className="text-xs text-slate-400">Processing fees · {currency.toUpperCase()}</p>
                          <p className="mt-2 text-xl font-semibold tabular-nums">
                            {formatStripeMoney(totals.fees, currency)}
                          </p>
                        </div>
                        <div className="rounded-xl border border-teal-400/20 bg-teal-400/5 p-4">
                          <p className="text-xs text-teal-200">Net · {currency.toUpperCase()}</p>
                          <p className="mt-2 text-xl font-semibold tabular-nums text-teal-200">
                            {formatStripeMoney(totals.net, currency)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-6">
                  <h3 className="text-sm font-semibold">Transaction history</h3>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="text-slate-400">
                        <tr className="border-b border-white/10">
                          <th className="px-3 py-3">Date</th>
                          <th className="px-3 py-3">Type</th>
                          <th className="px-3 py-3">Description</th>
                          <th className="px-3 py-3">Amount</th>
                          <th className="px-3 py-3">Fee</th>
                          <th className="px-3 py-3">Net</th>
                          <th className="px-3 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {financialReport.transactions.map((item) => (
                          <tr key={item.id} className="border-b border-white/5 text-slate-300">
                            <td className="whitespace-nowrap px-3 py-3">
                              {new Date(item.createdAt).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">{item.type.replaceAll('_', ' ')}</td>
                            <td className="max-w-48 truncate px-3 py-3">{item.description || '—'}</td>
                            <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                              {formatStripeMoney(item.amount, item.currency)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                              {formatStripeMoney(item.fee, item.currency)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                              {formatStripeMoney(item.net, item.currency)}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3">{item.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {financialReport.transactions.length === 0 && (
                      <p className="py-5 text-sm text-slate-400">No transactions to display.</p>
                    )}
                  </div>
                  {(financialReport.totalTransactions ?? 0) > (financialReport.displayedTransactions ?? 0) && (
                    <p className="mt-3 text-xs text-slate-500">
                      Showing the first {financialReport.displayedTransactions} transactions. Totals include all transactions in the selected period.
                    </p>
                  )}
                </div>
                <p className="mt-4 text-xs text-slate-500">{financialReport.note}</p>
              </>
            )}
          </section>


          <section className="mt-6 rounded-2xl border border-teal-400/20 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Business performance analytics</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Customer growth, card adoption, engagement, and lead performance.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={performanceDays}
                  onChange={(e) => setPerformanceDays(Number(e.target.value) as 7 | 30 | 90 | 365)}
                  className="rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-sm"
                  aria-label="Performance analytics period"
                >
                  <option value={7}>Last 7 days</option>
                  <option value={30}>Last 30 days</option>
                  <option value={90}>Last 90 days</option>
                  <option value={365}>Last 365 days</option>
                </select>
                <button
                  onClick={() => void loadPerformanceAnalytics(performanceDays)}
                  disabled={performanceLoading}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5 disabled:opacity-50"
                >
                  {performanceLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>
            </div>

            {performanceError && (
              <p className="mt-4 rounded-lg border border-rose-300/30 bg-rose-300/10 p-3 text-sm text-rose-200">
                {performanceError}
              </p>
            )}

            {!performance && performanceLoading && (
              <p className="mt-5 text-sm text-slate-400">Loading business performance data...</p>
            )}

            {performance && (
              <>
                <div className="mt-5 grid gap-3 grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: 'New users', value: performance.summary.newUsers },
                    { label: 'New companies', value: performance.summary.newCompanies },
                    { label: 'New digital cards', value: performance.summary.newCards },
                    { label: 'Active cards · current', value: performance.summary.activeCards },
                    { label: 'Profile views', value: performance.summary.profileViews },
                    { label: 'Interaction clicks', value: performance.summary.clicks },
                    { label: 'New leads', value: performance.summary.newLeads },
                    { label: 'Converted leads', value: performance.summary.convertedLeads },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl bg-slate-950 p-4">
                      <p className="text-xs text-slate-400">{item.label}</p>
                      <p className="mt-2 text-2xl font-semibold tabular-nums">
                        {item.value.toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950 p-4">
                    <h3 className="font-semibold">Customer and card growth</h3>
                    <p className="mt-1 text-xs text-slate-500">Daily new registrations and cards</p>
                    <div className="mt-4 space-y-4">
                      {[
                        { label: 'Users', value: performance.summary.newUsers, color: 'bg-teal-400' },
                        { label: 'Companies', value: performance.summary.newCompanies, color: 'bg-sky-400' },
                        { label: 'Cards', value: performance.summary.newCards, color: 'bg-violet-400' },
                      ].map((item) => {
                        const max = Math.max(
                          performance.summary.newUsers,
                          performance.summary.newCompanies,
                          performance.summary.newCards,
                          1
                        );
                        return (
                          <div key={item.label}>
                            <div className="mb-1 flex justify-between text-xs">
                              <span className="text-slate-300">{item.label}</span>
                              <span className="tabular-nums text-slate-400">{item.value}</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                              <div
                                className={`h-full rounded-full ${item.color}`}
                                style={{ width: `${(item.value / max) * 100}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-slate-950 p-4">
                    <h3 className="font-semibold">Lead performance</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Conversion rate based on leads created during this period
                    </p>
                    <p className="mt-4 text-4xl font-semibold text-teal-300 tabular-nums">
                      {performance.summary.leadConversionRate.toFixed(1)}%
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {performance.summary.convertedLeads} converted of {performance.summary.newLeads} new leads
                    </p>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-teal-400"
                        style={{ width: `${Math.min(100, performance.summary.leadConversionRate)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-xl border border-white/10 bg-slate-950 p-4">
                    <h3 className="font-semibold">Lead status breakdown</h3>
                    <div className="mt-4 space-y-3">
                      {Object.entries(performance.leadStatuses).length === 0 ? (
                        <p className="text-sm text-slate-400">No leads in this period.</p>
                      ) : Object.entries(performance.leadStatuses).map(([status, count]) => (
                        <div key={status} className="flex items-center justify-between border-b border-white/5 pb-2 text-sm">
                          <span className="text-slate-300">{status.replaceAll('_', ' ')}</span>
                          <span className="font-semibold tabular-nums">{count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-slate-950 p-4">
                    <h3 className="font-semibold">Traffic sources</h3>
                    <p className="mt-1 text-xs text-slate-500">Analytics events grouped by source</p>
                    <div className="mt-4 space-y-3">
                      {Object.entries(performance.trafficSources).length === 0 ? (
                        <p className="text-sm text-slate-400">No traffic data in this period.</p>
                      ) : Object.entries(performance.trafficSources).map(([source, count]) => (
                        <div key={source} className="flex items-center justify-between border-b border-white/5 pb-2 text-sm">
                          <span className="text-slate-300">{source}</span>
                          <span className="font-semibold tabular-nums">{count.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-white/10 bg-slate-950 p-4">
                  <h3 className="font-semibold">Engagement breakdown</h3>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {Object.entries(performance.eventsByType).map(([event, count]) => (
                      <div key={event} className="rounded-lg bg-slate-900 p-3">
                        <p className="text-[11px] leading-4 text-slate-400">{event.replaceAll('_', ' ')}</p>
                        <p className="mt-2 text-xl font-semibold tabular-nums">{count.toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                  {Object.keys(performance.eventsByType).length === 0 && (
                    <p className="text-sm text-slate-400">No engagement events in this period.</p>
                  )}
                </div>

                <div className="mt-4 rounded-xl border border-white/10 bg-slate-950 p-4">
                  <h3 className="font-semibold">Daily activity trend</h3>
                  <p className="mt-1 text-xs text-slate-500">Profile views and new leads</p>
                  <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-400">
                    <span><span className="mr-2 inline-block h-2 w-2 rounded-full bg-teal-400" />Profile views</span>
                    <span><span className="mr-2 inline-block h-2 w-2 rounded-full bg-violet-400" />New leads</span>
                  </div>
                  <div className="mt-3 overflow-hidden">
                    {(() => {
                      const rows = performance.timeline;
                      const maximum = Math.max(
                        ...rows.map((item) => Math.max(item.profileViews, item.leads)),
                        1
                      );
                      const point = (index: number, value: number) => {
                        const x = rows.length <= 1 ? 360 : (index / (rows.length - 1)) * 700 + 10;
                        const y = 155 - (value / maximum) * 140;
                        return `${x},${y}`;
                      };
                      return (
                        <svg viewBox="0 0 720 170" className="h-44 w-full" role="img" aria-label="Daily profile views and lead trend">
                          <line x1="10" y1="155" x2="710" y2="155" stroke="#475569" strokeWidth="1" />
                          <polyline
                            fill="none"
                            stroke="#2dd4bf"
                            strokeWidth="2.5"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            points={rows.map((item, index) => point(index, item.profileViews)).join(' ')}
                          />
                          <polyline
                            fill="none"
                            stroke="#a78bfa"
                            strokeWidth="2.5"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            points={rows.map((item, index) => point(index, item.leads)).join(' ')}
                          />
                        </svg>
                      );
                    })()}
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>{performance.timeline[0]?.date ?? ''}</span>
                    <span>{performance.timeline.at(-1)?.date ?? ''}</span>
                  </div>
                </div>

                <p className="mt-4 text-xs leading-5 text-slate-500">{performance.note}</p>
              </>
            )}
          </section>

          <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_1fr]">
            <section className="rounded-2xl border border-white/10 bg-slate-900 p-6"><h2 className="text-lg font-semibold">Subscription distribution</h2><div className="mt-4 space-y-3">{overview.subscriptions.length === 0 ? <p className="text-sm text-slate-400">No subscription records yet.</p> : overview.subscriptions.map((item) => <div key={`${item.plan}-${item.status}`} className="flex items-center justify-between border-b border-white/10 pb-3 text-sm"><div><p className="font-semibold">{item.plan}</p><p className="text-xs text-slate-500">{item.status.replaceAll('_',' ')}</p></div><span className="text-lg font-semibold tabular-nums">{item.count}</span></div>)}</div><p className="mt-4 text-xs text-slate-500">Subscription counts are live database records. Gross MRR is an estimate from active Stripe price items; it is not net collected revenue.</p></section>
            <section className="rounded-2xl border border-white/10 bg-slate-900 p-6"><h2 className="text-lg font-semibold">Customer experience</h2><div className="mt-5 grid grid-cols-2 gap-4"><div className="rounded-xl bg-slate-950 p-4"><p className="text-xs text-slate-400">Average rating</p><p className="mt-2 text-3xl font-semibold">{overview.feedback.averageRating === null ? '—' : overview.feedback.averageRating.toFixed(1)}<span className="ml-1 text-lg text-amber-300">★</span></p></div><div className="rounded-xl bg-slate-950 p-4"><p className="text-xs text-slate-400">New feedback</p><p className="mt-2 text-3xl font-semibold">{overview.feedback.new}</p></div></div><p className="mt-4 text-sm text-slate-400">Review ratings, comments, feature requests, and reported problems below.</p></section>
          </div>

          <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Customer feedback and ratings</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Review customer experiences, manage reported issues, and track product improvements.
                </p>
              </div>
              <button
                onClick={() => void load()}
                className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold hover:bg-white/5"
              >
                Refresh feedback
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: 'Total submissions', value: feedback.length },
                { label: 'New feedback', value: feedback.filter((item) => item.status === 'NEW').length },
                { label: 'Resolved feedback', value: resolvedFeedback },
                { label: 'Average rating', value: averageRating === null ? '—' : `${averageRating.toFixed(1)} / 5` },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-950 p-4">
                  <p className="text-xs text-slate-400">{item.label}</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-slate-950 p-4">
              <h3 className="font-semibold">Customer rating distribution</h3>
              <p className="mt-1 text-xs text-slate-500">Ratings across the feedback currently loaded.</p>
              <div className="mt-4 space-y-3">
                {ratingDistribution.map((item) => (
                  <div key={item.rating} className="flex items-center gap-3">
                    <span className="w-12 text-xs text-amber-300">{item.rating} ★</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-amber-300"
                        style={{ width: `${feedback.length ? (item.count / feedback.length) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="w-8 text-right text-xs tabular-nums text-slate-400">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-400">Search feedback</label>
                <input
                  value={feedbackSearch}
                  onChange={(e) => setFeedbackSearch(e.target.value)}
                  placeholder="Customer name, email, or comment"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2.5 text-sm outline-none focus:border-teal-300"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Category</label>
                <select
                  value={feedbackCategory}
                  onChange={(e) => setFeedbackCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2.5 text-sm"
                >
                  <option value="ALL">All categories</option>
                  <option value="GENERAL">General experience</option>
                  <option value="FEATURE_REQUEST">Feature request</option>
                  <option value="BUG_REPORT">Bug report</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Status</label>
                <select
                  value={feedbackStatus}
                  onChange={(e) => setFeedbackStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2.5 text-sm"
                >
                  <option value="ALL">All statuses</option>
                  <option value="NEW">New</option>
                  <option value="REVIEWED">Reviewed</option>
                  <option value="PLANNED">Planned</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400">Star rating</label>
                <select
                  value={feedbackRating}
                  onChange={(e) => setFeedbackRating(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2.5 text-sm"
                >
                  <option value="ALL">All ratings</option>
                  <option value="5">5 stars</option>
                  <option value="4">4 stars</option>
                  <option value="3">3 stars</option>
                  <option value="2">2 stars</option>
                  <option value="1">1 star</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={() => {
                    setFeedbackSearch('');
                    setFeedbackCategory('ALL');
                    setFeedbackStatus('ALL');
                    setFeedbackRating('ALL');
                  }}
                  className="w-full rounded-lg border border-white/15 px-3 py-2.5 text-xs font-semibold hover:bg-white/5"
                >
                  Clear filters
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <h3 className="font-semibold">Feedback submissions</h3>
              <span className="text-xs text-slate-400">
                Showing {filteredFeedback.length} of {feedback.length}
              </span>
            </div>

            <div className="mt-3 space-y-3">
              {filteredFeedback.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-slate-950 p-6 text-center">
                  <p className="text-sm text-slate-300">No matching feedback found.</p>
                  <p className="mt-1 text-xs text-slate-500">Try changing your search or filters.</p>
                </div>
              ) : filteredFeedback.map((item) => (
                <article key={item.id} className="rounded-xl border border-white/10 bg-slate-950 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold">{item.user.name}</p>
                      <p className="mt-1 break-all text-xs text-slate-400">{item.user.email}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        {item.category.replaceAll('_', ' ')} · {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <p className="text-lg tracking-wider text-amber-300">
                        {'★'.repeat(item.rating)}
                        <span className="text-slate-700">{'★'.repeat(5 - item.rating)}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={item.status}
                          disabled={busyId === item.id}
                          onChange={(e) => void updateStatus(item.id, e.target.value)}
                          aria-label={`Update feedback status for ${item.user.name}`}
                          className="rounded-lg border border-white/10 bg-slate-900 px-2 py-2 text-xs"
                        >
                          <option value="NEW">New</option>
                          <option value="REVIEWED">Reviewed</option>
                          <option value="PLANNED">Planned</option>
                          <option value="RESOLVED">Resolved</option>
                        </select>
                        <button
                          disabled={busyId === item.id}
                          onClick={() => void deleteFeedback(item.id)}
                          className="rounded-lg border border-rose-300/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-300/10 disabled:opacity-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                  {item.comment ? (
                    <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">{item.comment}</p>
                  ) : (
                    <p className="mt-4 text-xs italic text-slate-500">No written comment provided.</p>
                  )}
                </article>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">
              Feedback list is limited to the most recent 250 submissions returned by the platform API.
              Deleting feedback permanently removes that submission.
            </p>
          </section>
        </>}
      </div>
    </main>
  );
}
