'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { BusinessCard } from '../../lib/api';
import CardImageManager from './CardImageManager';

const emptyForm = {
  slug: '',
  fullName: '',
  jobTitle: '',
  company: '',
  bio: '',
  email: '',
  phone: '',
  website: '',
};

type FormField = keyof typeof emptyForm;
type FormErrors = Partial<Record<FormField, string>>;

type Subscription = {
  plan: 'FREE' | 'PRO' | 'BUSINESS';
  status: string;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

type Analytics = {
  totalProfileViews: number;
  totalLeads: number;
  trafficSources: {
    NFC: number;
    QR: number;
    DIRECT: number;
  };
  cards: {
    slug: string;
    fullName: string;
    profileViews: number;
    leads: number;
  }[];
};

type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'CONVERTED' | 'LOST';
  source: 'NFC' | 'QR' | 'DIRECT';
  createdAt: string;
  card: {
    slug: string;
    fullName: string;
    company: string | null;
  };
};

function validateField(field: FormField, value: string): string | undefined {
  const trimmed = value.trim();

  const requiredFields: FormField[] = [
    'slug',
    'fullName',
    'email',
    'website',
  ];

  if (requiredFields.includes(field) && !trimmed) {
    const labels: Record<FormField, string> = {
      slug: 'Public URL slug',
      fullName: 'Full name',
      jobTitle: 'Job title',
      company: 'Company',
      bio: 'Bio',
      email: 'Email address',
      phone: 'Phone number',
      website: 'Website',
    };

    return `${labels[field]} is required.`;
  }

  if (field === 'slug') {
    if (!trimmed) return 'Slug is required.';
    if (trimmed.length > 80) return 'Slug must be 80 characters or fewer.';
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed)) {
      return 'Use lowercase letters, numbers, and hyphens only. Do not use spaces or underscores.';
    }
  }

  if (field === 'fullName') {
    if (!trimmed) return 'Full name is required.';
    if (trimmed.length > 120) return 'Full name must be 120 characters or fewer.';
  }

  if (field === 'email' && trimmed) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return 'Enter a valid email address.';
    }
  }

  if (field === 'website' && trimmed) {
    try {
      const url = new URL(trimmed);

      if (url.protocol !== 'https:' || !url.hostname.includes('.')) {
        return 'Enter a valid HTTPS website address, starting with https://.';
      }
    } catch {
      return 'Enter a valid website address.';
    }
  }

  return undefined;
}

export default function Dashboard() {
  const router = useRouter();

  const [cards, setCards] = useState<BusinessCard[]>([]);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const [analytics, setAnalytics] = useState<Analytics>({
    totalProfileViews: 0,
    totalLeads: 0,
    trafficSources: {
      NFC: 0,
      QR: 0,
      DIRECT: 0,
    },
    cards: [],
  });

  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadError, setLeadError] = useState('');
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingMessage, setBillingMessage] = useState('');

  async function loadCards() {
    const response = await fetch('/api/cards', {
      cache: 'no-store',
    });

    if (response.status === 401) {
      router.replace('/');
      return;
    }

    if (!response.ok) {
      setMessage('Unable to load cards.');
      return;
    }

    setCards(await response.json());

    const analyticsResponse = await fetch(
      '/api/cards/analytics',
      { cache: 'no-store' },
    );

    if (analyticsResponse.status === 401) {
      router.replace('/');
      return;
    }

    if (analyticsResponse.ok) {
      setAnalytics(await analyticsResponse.json());
    }
  }

  async function loadLeads() {
    setLeadsLoading(true);
    setLeadError('');

    try {
      const response = await fetch('/api/leads', {
        cache: 'no-store',
      });

      if (response.status === 401) {
        router.replace('/');
        return;
      }

      if (!response.ok) {
        throw new Error('Unable to retrieve leads.');
      }

      const result: unknown = await response.json();

      if (!Array.isArray(result)) {
        throw new Error('Unexpected lead response.');
      }

      setLeads(result as Lead[]);
    } catch (error) {
      setLeadError(
        error instanceof Error ? error.message : 'Unable to load leads.',
      );
    } finally {
      setLeadsLoading(false);
    }
  }

  async function updateLeadStatus(
    leadId: string,
    status: Lead['status'],
  ) {
    setUpdatingLeadId(leadId);
    setLeadError('');

    try {
      const response = await fetch(
        `/api/leads/${encodeURIComponent(leadId)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? 'Unable to update lead status.');
      }

      setLeads((previous) =>
        previous.map((lead) =>
          lead.id === leadId ? { ...lead, status } : lead,
        ),
      );
    } catch (error) {
      setLeadError(
        error instanceof Error ? error.message : 'Unable to update lead.',
      );
      await loadLeads();
    } finally {
      setUpdatingLeadId(null);
    }
  }


  async function loadSubscription() {
    try {
      const response = await fetch('/api/billing/subscription', {
        cache: 'no-store',
      });

      if (response.status === 401) {
        router.replace('/');
        return;
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message ?? 'Unable to load subscription.');
      }

      setSubscription(result as Subscription);
    } catch (error) {
      setBillingMessage(
        error instanceof Error ? error.message : 'Unable to load subscription.',
      );
    } finally {
      setSubscriptionLoading(false);
    }
  }

  async function startCheckout(
    plan: 'PRO' | 'BUSINESS',
    interval: 'month' | 'year',
  ) {
    setBillingBusy(true);
    setBillingMessage('');

    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, interval }),
      });

      const result = await response.json();

      if (!response.ok || typeof result.url !== 'string') {
        throw new Error(result.message ?? 'Unable to start checkout.');
      }

      window.location.assign(result.url);
    } catch (error) {
      setBillingMessage(
        error instanceof Error ? error.message : 'Checkout failed.',
      );
      setBillingBusy(false);
    }
  }

  async function openBillingPortal() {
    setBillingBusy(true);
    setBillingMessage('');

    try {
      const response = await fetch('/api/billing/portal', {
        method: 'POST',
      });

      const result = await response.json();

      if (!response.ok || typeof result.url !== 'string') {
        throw new Error(result.message ?? 'Unable to open billing portal.');
      }

      window.location.assign(result.url);
    } catch (error) {
      setBillingMessage(
        error instanceof Error
          ? error.message
          : 'Unable to open billing portal.',
      );
      setBillingBusy(false);
    }
  }

  useEffect(() => {
    fetch('/api/session', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((user) => setIsPlatformAdmin(user?.platformRole === 'PLATFORM_ADMIN'))
      .catch(() => setIsPlatformAdmin(false));
    loadSubscription();
    loadCards()
      .catch(() => setMessage('Unable to connect to the API.'))
      .finally(() => setLoading(false));

    loadLeads();

    // Initial load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateField(field: FormField, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => {
      if (!(field in previous)) return previous;

      return {
        ...previous,
        [field]: validateField(field, value),
      };
    });
  }

  function validateAllFields(): boolean {
    const newErrors: FormErrors = {};

    (Object.keys(emptyForm) as FormField[]).forEach((field) => {
      const error = validateField(field, form[field]);

      if (error) {
        newErrors[field] = error;
      }
    });

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');

    if (!validateAllFields()) {
      const firstInvalidField = (
        Object.keys(emptyForm) as FormField[]
      ).find((field) => validateField(field, form[field]));

      document.getElementById(firstInvalidField ?? '')?.focus();
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        editingId ? `/api/cards/${editingId}` : '/api/cards',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        if (Array.isArray(result.message)) {
          const fieldErrors: FormErrors = {};

          const fields = Object.keys(emptyForm) as FormField[];

          for (const error of result.message) {
            const field = fields.find((name) =>
              String(error)
                .toLowerCase()
                .startsWith(`${name.toLowerCase()} `),
            );

            if (field) {
              fieldErrors[field] = String(error);
            }
          }

          setErrors(fieldErrors);

          if (Object.keys(fieldErrors).length === 0) {
            setMessage(result.message.join(', '));
          } else {
            const firstInvalidField = fields.find(
              (field) => fieldErrors[field],
            );

            document.getElementById(firstInvalidField ?? '')?.focus();
          }
        } else {
          setMessage(result.message ?? 'Unable to save card.');
        }

        return;
      }

      if (!editingId) {
        const createdSlug =
          result.slug ?? result.card?.slug ?? form.slug.trim();

        router.push(`/c/${encodeURIComponent(createdSlug)}`);
        return;
      }

      setForm(emptyForm);
      setEditingId(null);
      setErrors({});
      setMessage('Card updated successfully.');

      await loadCards();
    } catch {
      setMessage('Unable to connect to the API.');
    } finally {
      setSaving(false);
    }
  }

  function edit(card: BusinessCard) {
    setEditingId(card.id);

    setForm({
      slug: card.slug,
      fullName: card.fullName,
      jobTitle: card.jobTitle ?? '',
      company: card.company ?? '',
      bio: card.bio ?? '',
      email: card.email ?? '',
      phone: card.phone ?? '',
      website: card.website ?? '',
    });

    setErrors({});
    setMessage('');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deactivate(id: string) {
    if (!window.confirm('Deactivate this card?')) return;

    const response = await fetch(`/api/cards/${id}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      setMessage('Unable to deactivate card.');
      return;
    }

    await loadCards();
  }

  async function logout() {
    await fetch('/api/session', { method: 'DELETE' });
    router.replace('/');
    router.refresh();
  }

  const fieldLabels: Record<FormField, string> = {
    slug: 'Public URL slug',
    fullName: 'Full name',
    jobTitle: 'Job title',
    company: 'Company',
    bio: 'Bio',
    email: 'Email address',
    phone: 'Phone number',
    website: 'Website',
  };

  const requiredFields: FormField[] = [
    'slug',
    'fullName',
    'email',
    'website',
  ];

  return (
    <main id="overview" className="dashboard-shell min-h-screen bg-slate-950 px-6 py-10 text-white">
      <aside className="dashboard-sidebar" aria-label="Dashboard navigation">
        <div className="dashboard-sidebar-brand">
          <span className="dashboard-brand-mark" aria-hidden="true">N</span>
          <span>NFCConnect</span>
        </div>
        <p className="dashboard-nav-label">WORKSPACE</p>
        <nav className="dashboard-nav" aria-label="Workspace sections">
          <Link href="#overview"><span aria-hidden="true">⌂</span>Overview</Link>
          <Link href="#analytics"><span aria-hidden="true">◫</span>Analytics</Link>
          <Link href="#leads"><span aria-hidden="true">♧</span>Leads</Link>
          <Link href="#create-card"><span aria-hidden="true">＋</span>Create card</Link>
          <Link href="#my-cards"><span aria-hidden="true">▣</span>My cards</Link>
        </nav>
      </aside>
      <div className="dashboard-content mx-auto max-w-5xl">
        <header className="dashboard-header mb-10 flex items-center justify-between">
          <h1 className="text-3xl font-bold">Your dashboard</h1>

          <div className="flex items-center gap-5">
            <Link href="/dashboard/company" className="text-sm font-semibold text-teal-300 hover:text-teal-200">Company workspace →</Link>
            <Link href="/dashboard/feedback" className="text-sm font-semibold text-teal-300 hover:text-teal-200">Feedback</Link>
            {isPlatformAdmin && <Link href="/platform" className="text-sm font-semibold text-amber-300 hover:text-amber-200">Platform owner →</Link>}
            <button onClick={logout} className="text-cyan-400">
              Sign out
            </button>
          </div>
        </header>


        <section className="mb-8 rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-cyan-400">
                NFCConnect subscription
              </p>
              <h2 className="mt-1 text-2xl font-bold">
                {subscriptionLoading
                  ? 'Loading plan...'
                  : subscription
                    ? `${subscription.plan} plan`
                    : 'Subscription unavailable'}
              </h2>
              {subscription && (
                <p className="mt-2 text-sm text-slate-400">
                  Status: {subscription.status.replaceAll('_', ' ')}
                </p>
              )}
              {subscription?.currentPeriodEnd && (
                <p className="mt-1 text-sm text-slate-400">
                  Current period ends: {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
                </p>
              )}
              {subscription?.cancelAtPeriodEnd && (
                <p className="mt-2 text-sm text-amber-400">
                  Scheduled to cancel at the end of this period.
                </p>
              )}
            </div>

            {subscription &&
              subscription.plan !== 'FREE' &&
              (['ACTIVE', 'TRIALING', 'PAST_DUE'].includes(subscription.status) ||
                (subscription.status === 'CANCELED' &&
                  subscription.currentPeriodEnd &&
                  new Date(subscription.currentPeriodEnd) > new Date())) && (
                <button
                  type="button"
                  onClick={openBillingPortal}
                  disabled={billingBusy}
                  className="rounded-lg border border-cyan-400 px-4 py-2 text-sm font-semibold text-cyan-400 hover:bg-cyan-400/10 disabled:opacity-50"
                >
                  {billingBusy ? 'Please wait...' : 'Manage billing'}
                </button>
              )}
          </div>

          {subscription &&
            (subscription.plan === 'FREE' ||
              (['CANCELED', 'UNPAID', 'INCOMPLETE', 'INCOMPLETE_EXPIRED'].includes(subscription.status) &&
                (!subscription.currentPeriodEnd ||
                  new Date(subscription.currentPeriodEnd) <= new Date()))) && (
              <div className="mt-6 border-t border-slate-800 pt-5">
                <h3 className="font-semibold">Upgrade your plan</h3>
                <p className="mt-1 text-sm text-slate-400">
                  Choose your preferred plan and billing period.
                </p>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-700 bg-slate-950 p-5">
                    <h4 className="text-lg font-bold">Pro</h4>
                    <p className="mt-2 text-sm text-slate-300">
                      Unlimited business cards, advanced lead management and analytics.
                    </p>
                    <p className="mt-4 text-sm font-semibold">$3/month</p>
                    <button
                      type="button"
                      onClick={() => startCheckout('PRO', 'month')}
                      disabled={billingBusy}
                      className="mt-3 w-full rounded-lg bg-cyan-400 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                    >
                      Pro monthly
                    </button>
                    <p className="mt-4 text-sm font-semibold">$30/year</p>
                    <button
                      type="button"
                      onClick={() => startCheckout('PRO', 'year')}
                      disabled={billingBusy}
                      className="mt-3 w-full rounded-lg border border-cyan-400 px-4 py-2 font-semibold text-cyan-400 hover:bg-cyan-400/10 disabled:opacity-50"
                    >
                      Pro yearly
                    </button>
                  </div>

                  <div className="rounded-xl border border-cyan-500/50 bg-slate-950 p-5">
                    <h4 className="text-lg font-bold">Business</h4>
                    <p className="mt-2 text-sm text-slate-300">
                      Unlimited cards, advanced lead management and analytics, and multiple team members.
                    </p>
                    <p className="mt-4 text-sm font-semibold">$9/month</p>
                    <button
                      type="button"
                      onClick={() => startCheckout('BUSINESS', 'month')}
                      disabled={billingBusy}
                      className="mt-3 w-full rounded-lg bg-cyan-400 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
                    >
                      Business monthly
                    </button>
                    <p className="mt-4 text-sm font-semibold">$90/year</p>
                    <button
                      type="button"
                      onClick={() => startCheckout('BUSINESS', 'year')}
                      disabled={billingBusy}
                      className="mt-3 w-full rounded-lg border border-cyan-400 px-4 py-2 font-semibold text-cyan-400 hover:bg-cyan-400/10 disabled:opacity-50"
                    >
                      Business yearly
                    </button>
                  </div>
                </div>
              </div>
            )}

          {billingMessage && (
            <p role="alert" className="mt-4 text-sm text-red-400">
              {billingMessage}
            </p>
          )}
        </section>

        <section id="analytics" className="dashboard-metrics mb-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">
              Total profile views
            </p>
            <p className="mt-2 text-3xl font-bold">
              {analytics.totalProfileViews}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-sm text-slate-400">
              Total leads
            </p>
            <p className="mt-2 text-3xl font-bold">
              {analytics.totalLeads}
            </p>
          </div>
        </section>

        <section className="mb-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="mb-4 text-xl font-semibold">
            Traffic sources
          </h2>
          <p className="mb-5 text-sm text-slate-400">
            Where visitors discovered your business cards.
          </p>

          <div className="grid gap-4 sm:grid-cols-3">
            {([
              { key: 'NFC', label: 'NFC taps' },
              { key: 'QR', label: 'QR scans' },
              { key: 'DIRECT', label: 'Direct visits' },
            ] as const).map((source) => {
              const count = analytics.trafficSources[source.key];
              const percentage =
                analytics.totalProfileViews > 0
                  ? Math.round(
                      (count / analytics.totalProfileViews) * 100,
                    )
                  : 0;

              return (
                <div
                  key={source.key}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-5"
                >
                  <p className="text-sm text-slate-400">
                    {source.label}
                  </p>
                  <p className="mt-2 text-3xl font-bold">
                    {count}
                  </p>
                  <p className="mt-1 text-sm text-cyan-400">
                    {percentage}% of total views
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="mb-8 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="mb-4 text-xl font-semibold">
            Card performance
          </h2>

          {analytics.cards.length === 0 ? (
            <p className="text-slate-400">
              Create a business card to start tracking performance.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.cards.map((card) => (
                <div
                  key={card.slug}
                  className="flex flex-col justify-between gap-2 border-b border-slate-800 pb-3 sm:flex-row"
                >
                  <div>
                    <p className="font-medium">{card.fullName}</p>
                    <Link
                      href={`/c/${card.slug}`}
                      target="_blank"
                      className="text-sm text-cyan-400 hover:underline"
                    >
                      View public card
                    </Link>
                  </div>

                  <div className="flex gap-6 text-sm">
                    <p>
                      <span className="text-slate-400">Views:</span>{' '}
                      {card.profileViews}
                    </p>
                    <p>
                      <span className="text-slate-400">Leads:</span>{' '}
                      {card.leads}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section id="leads" className="mb-8 rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Lead management</h2>
              <p className="mt-1 text-sm text-slate-400">
                Contact details submitted by visitors to your business cards.
              </p>
            </div>

            <button
              type="button"
              onClick={loadLeads}
              disabled={leadsLoading}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-cyan-400 hover:bg-slate-800 disabled:opacity-50"
            >
              {leadsLoading ? 'Refreshing...' : 'Refresh leads'}
            </button>
          </div>

          {leadError && (
            <p role="alert" className="mb-4 rounded-lg bg-red-950/40 p-3 text-sm text-red-300">
              {leadError}
            </p>
          )}

          {leadsLoading ? (
            <p className="text-slate-400">Loading leads...</p>
          ) : leads.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
              <p className="font-medium text-slate-300">No leads yet</p>
              <p className="mt-2 text-sm text-slate-500">
                Visitor submissions will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {leads.map((lead) => (
                <article
                  key={lead.id}
                  className="rounded-xl border border-slate-800 bg-slate-950 p-5"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row">
                    <div>
                      <h3 className="text-lg font-semibold text-white">
                        {lead.name}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        Submitted for {lead.card.fullName}
                        {lead.card.company ? ` · ${lead.card.company}` : ''}
                      </p>
                    </div>

                    <select
                      aria-label={`Update status for ${lead.name}`}
                      value={lead.status}
                      disabled={updatingLeadId === lead.id}
                      onChange={(event) =>
                        updateLeadStatus(
                          lead.id,
                          event.target.value as Lead['status'],
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-cyan-300 disabled:opacity-50"
                    >
                      {(['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'] as const).map(
                        (status) => (
                          <option key={status} value={status}>
                            {status.charAt(0) + status.slice(1).toLowerCase()}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                    {lead.email && (
                      <a
                        href={`mailto:${lead.email}`}
                        className="text-cyan-400 hover:underline"
                      >
                        {lead.email}
                      </a>
                    )}

                    {lead.phone && (
                      <a
                        href={`tel:${lead.phone}`}
                        className="text-cyan-400 hover:underline"
                      >
                        {lead.phone}
                      </a>
                    )}
                  </div>

                  <div className="mt-4 rounded-lg bg-slate-900 p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Visitor message
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-slate-200">
                      {lead.message || 'No message provided.'}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                    <span>Source: {lead.source}</span>
                    <span>
                      {new Date(lead.createdAt).toLocaleString()}
                    </span>
                    <Link
                      href={`/c/${encodeURIComponent(lead.card.slug)}`}
                      target="_blank"
                      className="text-cyan-400 hover:underline"
                    >
                      View card
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="grid gap-8 lg:grid-cols-2">
          <section id="create-card" className="rounded-2xl bg-slate-900 p-6">
            <h2 className="mb-2 text-xl font-bold">
              {editingId ? 'Edit business card' : 'Create business card'}
            </h2>

            <p className="mb-6 text-sm text-slate-400">
              Fields marked <span className="text-red-400">*</span> are required.
              All other fields are optional.
            </p>

            <form
              onSubmit={save}
              noValidate
              className="space-y-5"
            >
              {(Object.keys(emptyForm) as FormField[]).map((field) => (
                <div key={field}>
                  <label
                    htmlFor={field}
                    className="block text-sm font-medium text-slate-200"
                  >
                    {fieldLabels[field]}{' '}
                    {requiredFields.includes(field) ? (
                      <span className="text-red-400">*</span>
                    ) : (
                      <span className="text-slate-500">(Optional)</span>
                    )}
                  </label>

                  {field === 'bio' ? (
                    <textarea
                      id={field}
                      value={form[field]}
                      maxLength={2000}
                      rows={5}
                      placeholder="Write a short professional introduction..."
                      onChange={(e) =>
                        updateField(field, e.target.value)
                      }
                      onBlur={() => {
                        const error = validateField(field, form[field]);
                        setErrors((previous) => ({
                          ...previous,
                          [field]: error,
                        }));
                      }}
                      aria-invalid={Boolean(errors[field])}
                      aria-describedby={
                        errors[field] ? `${field}-error` : undefined
                      }
                      className={`mt-2 w-full rounded-lg bg-slate-800 p-3 outline-none transition focus:ring-2 ${
                        errors[field]
                          ? 'border border-red-500 focus:ring-red-500'
                          : 'border border-slate-700 focus:ring-cyan-400'
                      }`}
                    />
                  ) : (
                    <input
                      id={field}
                      name={field}
                      type={
                        field === 'email'
                          ? 'email'
                          : field === 'website'
                            ? 'url'
                            : 'text'
                      }
                      required={requiredFields.includes(field)}
                      value={form[field]}
                      placeholder={
                        field === 'slug'
                          ? 'e.g. sol-end'
                          : field === 'fullName'
                            ? 'Your full name'
                            : field === 'email'
                              ? 'you@example.com'
                              : field === 'website'
                                ? 'https://example.com'
                                : ''
                      }
                      onChange={(e) =>
                        updateField(field, e.target.value)
                      }
                      onBlur={() => {
                        const error = validateField(field, form[field]);
                        setErrors((previous) => ({
                          ...previous,
                          [field]: error,
                        }));
                      }}
                      aria-invalid={Boolean(errors[field])}
                      aria-describedby={
                        errors[field] ? `${field}-error` : undefined
                      }
                      className={`mt-2 w-full rounded-lg bg-slate-800 p-3 outline-none transition focus:ring-2 ${
                        errors[field]
                          ? 'border border-red-500 focus:ring-red-500'
                          : 'border border-slate-700 focus:ring-cyan-400'
                      }`}
                    />
                  )}

                  {errors[field] && (
                    <p
                      id={`${field}-error`}
                      role="alert"
                      className="mt-2 text-sm text-red-400"
                    >
                      {errors[field]}
                    </p>
                  )}
                </div>
              ))}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-cyan-400 p-3 font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save changes'
                    : 'Create card'}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(emptyForm);
                    setErrors({});
                    setMessage('');
                  }}
                  className="w-full text-slate-300"
                >
                  Cancel editing
                </button>
              )}

              {message && (
                <p role="status" className="text-sm text-cyan-300">
                  {message}
                </p>
              )}
            </form>
          </section>

          <section id="my-cards">
            <h2 className="mb-6 text-xl font-bold">
              Your business cards
            </h2>

            {loading && <p>Loading...</p>}

            <div className="space-y-4">
              {cards.map((card) => (
                <article
                  key={card.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-semibold">
                        {card.fullName}
                      </h3>
                      <CardImageManager
                        cardId={card.id}
                        initialImageUrl={card.imageUrl ?? null}
                      />
                      <p className="text-slate-400">
                        {card.jobTitle} {card.company && `· ${card.company}`}
                      </p>
                    </div>

                    <span className="text-xs text-cyan-400">
                      {card.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-4 text-sm">
                    {card.isActive && (
                      <Link
                        href={`/c/${card.slug}`}
                        className="text-cyan-400"
                      >
                        View public card
                      </Link>
                    )}

                    <button onClick={() => edit(card)}>
                      Edit
                    </button>

                    {card.isActive && (
                      <button
                        onClick={() => deactivate(card.id)}
                        className="text-red-400"
                      >
                        Deactivate
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
