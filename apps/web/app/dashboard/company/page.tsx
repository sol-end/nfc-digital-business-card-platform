'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type CompanySummary = {
  id: string; name: string; slug: string; role: 'OWNER' | 'ADMIN' | 'MANAGER' | 'EMPLOYEE';
  includedSeats: number; additionalSeats: number; memberCount: number; cardCount: number;
};
type Member = {
  id: string; role: string; department: string | null;
  user: { id: string; name: string; email: string };
};
type Invitation = { id: string; email: string; role: string; expiresAt: string };
type CompanyCard = { id: string; slug: string; fullName: string; jobTitle: string | null; email: string | null; isActive: boolean; canDeactivate: boolean; assignedTo: { id: string; name: string; email: string } | null };
type CompanyAnalytics = { totalProfileViews: number; totalLeads: number; trafficSources: { NFC: number; QR: number; DIRECT: number }; cards: { slug: string; fullName: string; profileViews: number; leads: number }[] };
type CompanyLead = { id: string; name: string; email: string | null; phone: string | null; message: string | null; status: 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'CONVERTED' | 'LOST'; source: string; createdAt: string; card: { slug: string; fullName: string; company: string | null } };
type Workspace = {
  id: string; name: string; slug: string; role: string; branding: Record<string, unknown> | null;
  includedSeats: number; additionalSeats: number; usedSeats: number; pendingSeats: number;
  availableSeats: number; members: Member[]; pendingInvitations: Invitation[];
};

async function readJson(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'The request could not be completed.');
  return data;
}

export default function CompanyDashboard() {
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [companyCards, setCompanyCards] = useState<CompanyCard[]>([]);
  const [companyAnalytics, setCompanyAnalytics] = useState<CompanyAnalytics | null>(null);
  const [companyLeads, setCompanyLeads] = useState<CompanyLead[]>([]);
  const [cardName, setCardName] = useState('');
  const [cardSlug, setCardSlug] = useState('');
  const [cardJobTitle, setCardJobTitle] = useState('');
  const [cardEmail, setCardEmail] = useState('');
  const [cardWebsite, setCardWebsite] = useState('');
  const [assignedUserId, setAssignedUserId] = useState('');
  const [seatQuantity, setSeatQuantity] = useState(1);
  const [seatInterval, setSeatInterval] = useState<'month' | 'year'>('month');
  const [companyName, setCompanyName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('EMPLOYEE');
  const [inviteToken, setInviteToken] = useState('');
  const [acceptToken, setAcceptToken] = useState('');
  const [brandingName, setBrandingName] = useState('');
  const [brandColor, setBrandColor] = useState('#14b8a6');
  const [brandBackground, setBrandBackground] = useState('#101827');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [brandTemplate, setBrandTemplate] = useState('classic');
  const [brandFontFamily, setBrandFontFamily] = useState('sans');
  const [employeeEditableFields, setEmployeeEditableFields] = useState<string[]>(['fullName', 'jobTitle', 'bio', 'email', 'phone', 'website']);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    try {
      const result = await readJson(await fetch('/api/companies', { cache: 'no-store' })) as CompanySummary[];
      setCompanies(result);
      setSelectedId((current) => current && result.some((company) => company.id === current) ? current : result[0]?.id ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load company workspaces.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWorkspace = useCallback(async (id: string) => {
    setError('');
    if (!id) { setWorkspace(null); setCompanyCards([]); setCompanyAnalytics(null); setCompanyLeads([]); return; }
    try {
      const [result, cardResult, analyticsResult, leadsResult] = await Promise.all([
        fetch(`/api/companies/${id}`, { cache: 'no-store' }).then(readJson),
        fetch(`/api/companies/${id}/cards`, { cache: 'no-store' }).then(readJson),
        fetch(`/api/companies/${id}/analytics`, { cache: 'no-store' }).then(readJson),
        fetch(`/api/companies/${id}/leads`, { cache: 'no-store' }).then(readJson),
      ]) as [Workspace, CompanyCard[], CompanyAnalytics, CompanyLead[]];
      setWorkspace(result); setCompanyCards(cardResult); setCompanyAnalytics(analyticsResult); setCompanyLeads(leadsResult);
      setBrandingName(result.name);
      const color = result.branding?.accentColor;
      setBrandColor(typeof color === 'string' ? color : '#14b8a6');
      const background = result.branding?.backgroundColor;
      setBrandBackground(typeof background === 'string' ? background : '#101827');
      const logo = result.branding?.logoUrl;
      setBrandLogoUrl(typeof logo === 'string' ? logo : '');
      const template = result.branding?.template;
      setBrandTemplate(typeof template === 'string' ? template : 'classic');
      const font = result.branding?.fontFamily;
      setBrandFontFamily(typeof font === 'string' ? font : 'sans');
      const editable = result.branding?.employeeEditableFields;
      setEmployeeEditableFields(Array.isArray(editable) ? editable.filter((field): field is string => typeof field === 'string') : ['fullName', 'jobTitle', 'bio', 'email', 'phone', 'website']);
    } catch (err) {
      setWorkspace(null); setCompanyCards([]); setCompanyAnalytics(null); setCompanyLeads([]);
      setError(err instanceof Error ? err.message : 'Unable to load this workspace.');
    }
  }, []);

  useEffect(() => {
    void loadCompanies();
    const token = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('invite');
    if (token) setAcceptToken(token);
  }, [loadCompanies]);
  useEffect(() => { void loadWorkspace(selectedId); }, [selectedId, loadWorkspace]);

  async function createCompany(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const created = await readJson(await fetch('/api/companies', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: companyName }),
      })) as { id: string };
      setCompanyName(''); setMessage('Company workspace created with 10 included seats.');
      await loadCompanies(); setSelectedId(created.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create company.'); }
    finally { setBusy(false); }
  }

  async function acceptInvitation(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await readJson(await fetch('/api/companies/accept-invitation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: acceptToken }),
      }));
      setAcceptToken(''); window.history.replaceState(null, '', window.location.pathname); setMessage('You joined the company workspace.');
      await loadCompanies();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not accept invitation.'); }
    finally { setBusy(false); }
  }

  async function inviteMember(event: FormEvent) {
    event.preventDefault(); if (!workspace) return;
    setBusy(true); setError(''); setMessage(''); setInviteToken('');
    try {
      const result = await readJson(await fetch(`/api/companies/${workspace.id}/invitations`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      })) as { invitationToken?: string; delivery?: string; note?: string };
      setInviteToken(result.invitationToken ?? ''); setInviteEmail('');
      setMessage(result.note ?? (result.delivery === 'email' ? 'Invitation email sent.' : 'Invitation created.'));
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create invitation.'); }
    finally { setBusy(false); }
  }

  async function purchaseSeats(event: FormEvent) {
    event.preventDefault(); if (!workspace) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await readJson(await fetch('/api/billing/company-seats', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId: workspace.id, quantity: seatQuantity, interval: seatInterval }),
      })) as { url?: string; updated?: boolean; additionalSeats?: number };
      if (result.url) { window.location.assign(result.url); return; }
      setMessage(`Additional seat allocation updated to ${result.additionalSeats ?? workspace.additionalSeats} seats. Stripe will apply the configured proration.`);
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not add seats.'); }
    finally { setBusy(false); }
  }

  async function createCompanyCard(event: FormEvent) {
    event.preventDefault(); if (!workspace) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/cards`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cardName, slug: cardSlug, jobTitle: cardJobTitle || undefined,
          email: cardEmail || undefined, website: cardWebsite || undefined,
          assignedToUserId: assignedUserId || undefined,
        }),
      }));
      setCardName(''); setCardSlug(''); setCardJobTitle(''); setCardEmail(''); setCardWebsite(''); setAssignedUserId('');
      setMessage('Company-owned digital business card created.');
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create company card.'); }
    finally { setBusy(false); }
  }

  async function updateLeadStatus(leadId: string, status: CompanyLead['status']) {
    if (!workspace) return;
    setBusy(true); setError('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/leads/${leadId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }));
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update lead.'); }
    finally { setBusy(false); }
  }

  async function assignCard(cardId: string, assignedToUserId: string) {
    if (!workspace) return;
    setBusy(true); setError('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/cards/${cardId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assignedToUserId: assignedToUserId || null }),
      }));
      setMessage('Company card assignment updated.');
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not reassign card.'); }
    finally { setBusy(false); }
  }

  async function deactivateCard(cardId: string) {
    if (!workspace || !window.confirm('Deactivate this company card? Its leads and analytics history will be retained.')) return;
    setBusy(true); setError('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/cards/${cardId}`, { method: 'DELETE' }));
      setMessage('Card deactivated. Its company-owned history remains available.');
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not deactivate card.'); }
    finally { setBusy(false); }
  }

  async function saveBranding(event: FormEvent) {
    event.preventDefault(); if (!workspace) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/branding`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: brandingName, branding: { accentColor: brandColor, backgroundColor: brandBackground, logoUrl: brandLogoUrl || null, template: brandTemplate, fontFamily: brandFontFamily, employeeEditableFields } }),
      }));
      setMessage('Company name and branding saved.');
      await loadCompanies(); await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save branding.'); }
    finally { setBusy(false); }
  }

  async function updateMember(membershipId: string, role: string, department: string | null) {
    if (!workspace) return;
    setBusy(true); setError('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/members/${membershipId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, department }),
      }));
      setMessage('Team member access updated.');
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update member access.'); }
    finally { setBusy(false); }
  }

  async function removeMember(membershipId: string) {
    if (!workspace || !window.confirm('Remove this person from the company workspace? Their company cards and lead history will remain with the company.')) return;
    setBusy(true); setError('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/members/${membershipId}`, { method: 'DELETE' }));
      setMessage('Member removed. Company-owned cards and their history were retained.');
      await loadWorkspace(workspace.id); await loadCompanies();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not remove member.'); }
    finally { setBusy(false); }
  }

  async function revokeInvitation(invitationId: string) {
    if (!workspace) return;
    setBusy(true); setError('');
    try {
      await readJson(await fetch(`/api/companies/${workspace.id}/invitations/${invitationId}`, { method: 'DELETE' }));
      setMessage('Invitation revoked. The reserved seat is available again.');
      await loadWorkspace(workspace.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not revoke invitation.'); }
    finally { setBusy(false); }
  }

  const canManage = workspace?.role === 'OWNER' || workspace?.role === 'ADMIN';

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link href="/dashboard" className="mb-3 inline-flex text-sm text-teal-300 hover:text-teal-200">← Back to personal dashboard</Link>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-300">NFCConnect for Teams</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Company workspace</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-400">Manage your company identity, team access, and employee seat allocation in one place.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 text-right">
            <p className="text-xs text-slate-400">Workspace model</p>
            <p className="mt-1 text-sm font-semibold">Company-owned team data</p>
          </div>
        </div>

        {message && <div className="mb-5 rounded-xl border border-teal-400/30 bg-teal-400/10 px-4 py-3 text-sm text-teal-200">{message}</div>}
        {error && <div className="mb-5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</div>}

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-5">
            <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl">
              <h2 className="text-base font-semibold">Your companies</h2>
              {loading ? <p className="mt-4 text-sm text-slate-400">Loading workspaces…</p> : companies.length === 0 ? <p className="mt-4 text-sm leading-6 text-slate-400">You do not belong to a company workspace yet. Create one to begin managing a team.</p> : (
                <div className="mt-4 space-y-2">
                  {companies.map((company) => (
                    <button key={company.id} onClick={() => setSelectedId(company.id)} className={`w-full rounded-xl border p-3 text-left transition ${selectedId === company.id ? 'border-teal-300/50 bg-teal-300/10' : 'border-white/10 bg-slate-950 hover:border-white/20'}`}>
                      <span className="block font-semibold">{company.name}</span>
                      <span className="mt-1 block text-xs text-slate-400">{company.role.toLowerCase()} · {company.memberCount} members</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
            <form onSubmit={createCompany} className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl">
              <h2 className="text-base font-semibold">Create a workspace</h2>
              <label className="mt-4 block text-xs font-semibold text-slate-400">Company name</label>
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} required minLength={2} maxLength={120} placeholder="Acme Corporation" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm outline-none focus:border-teal-300" />
              <button disabled={busy} className="mt-3 w-full rounded-xl bg-teal-300 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-teal-200 disabled:opacity-50">Create company</button>
              <p className="mt-3 text-xs leading-5 text-slate-500">A current Business subscription is required. Each company starts with 10 included team seats.</p>
            </form>
            <form onSubmit={acceptInvitation} className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl">
              <h2 className="text-base font-semibold">Accept an invitation</h2>
              <p className="mt-1 text-xs leading-5 text-slate-400">Paste the one-time token shared by your company administrator. Your signed-in email must match the invitation.</p>
              <input value={acceptToken} onChange={(e) => setAcceptToken(e.target.value)} required minLength={20} maxLength={200} placeholder="Invitation token" className="mt-3 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" />
              <button disabled={busy} className="mt-3 w-full rounded-xl border border-teal-300/40 px-4 py-3 text-sm font-semibold text-teal-200 hover:bg-teal-300/10 disabled:opacity-50">Accept invitation</button>
            </form>
          </aside>

          <section className="min-w-0 space-y-6">
            {!workspace ? (
              <div className="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-white/15 bg-slate-900/60 p-8 text-center">
                <div><div className="text-4xl">▦</div><h2 className="mt-3 text-lg font-semibold">Your company hub starts here</h2><p className="mt-2 text-sm text-slate-400">Create a company workspace or accept an invitation to see your team.</p></div>
              </div>
            ) : <>
              <div className="grid gap-4 sm:grid-cols-3">
                <Metric label="Included seats" value={workspace.includedSeats} />
                <Metric label="Additional seats" value={workspace.additionalSeats} />
                <Metric label="Available seats" value={workspace.availableSeats} />
              </div>
              {workspace.role === 'OWNER' && <form onSubmit={purchaseSeats} className="rounded-2xl border border-teal-300/20 bg-teal-300/[0.06] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-base font-semibold">Add employee seats</h2><p className="mt-1 text-xs leading-5 text-slate-400">Buy extra seat allocations in the quantity you need. Pricing comes from the Stripe seat price configured for your account.</p></div><span className="rounded-full bg-teal-300/10 px-3 py-1 text-xs font-semibold text-teal-200">Owner billing</span></div>
                <div className="mt-4 grid gap-3 sm:grid-cols-[150px_180px_auto] sm:items-end"><div><label className="block text-xs font-semibold text-slate-400">Additional seats</label><input type="number" min={1} max={1000} value={seatQuantity} onChange={(e) => setSeatQuantity(Math.max(1, Math.min(1000, Number(e.target.value))))} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div><div><label className="block text-xs font-semibold text-slate-400">Billing period</label><select value={seatInterval} onChange={(e) => setSeatInterval(e.target.value as 'month' | 'year')} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm"><option value="month">Monthly</option><option value="year">Yearly</option></select></div><button disabled={busy} className="rounded-xl bg-teal-300 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-teal-200 disabled:opacity-50">Add seats</button></div>
                <p className="mt-3 text-xs text-slate-500">Existing seat subscriptions are increased with Stripe proration. New seat subscriptions open Stripe Checkout. Configure STRIPE_PRICE_BUSINESS_SEAT_MONTH and STRIPE_PRICE_BUSINESS_SEAT_YEAR before using this feature.</p>
              </form>}

              <div className="grid gap-4 sm:grid-cols-3">
                <Metric label="Team profile views" value={companyAnalytics?.totalProfileViews ?? 0} />
                <Metric label="Team leads" value={companyAnalytics?.totalLeads ?? 0} />
                <Metric label="Company cards" value={companyCards.length} />
              </div>

              <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="text-xs font-bold uppercase tracking-wider text-teal-300">Workspace settings</p><h2 className="mt-1 text-xl font-semibold">{workspace.name}</h2></div>
                  <span className="rounded-full border border-teal-300/30 bg-teal-300/10 px-3 py-1 text-xs font-semibold text-teal-200">{workspace.role}</span>
                </div>
                <form onSubmit={saveBranding} className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div><label className="block text-xs font-semibold text-slate-400">Company display name</label><input disabled={!canManage} value={brandingName} onChange={(e) => setBrandingName(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm disabled:opacity-60" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Company logo URL (HTTPS)</label><input disabled={!canManage} type="url" value={brandLogoUrl} onChange={(e) => setBrandLogoUrl(e.target.value)} placeholder="https://company.com/logo.png" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm disabled:opacity-60" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Brand accent</label><input disabled={!canManage} type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-slate-950 p-1 disabled:opacity-60" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Card background</label><input disabled={!canManage} type="color" value={brandBackground} onChange={(e) => setBrandBackground(e.target.value)} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-slate-950 p-1 disabled:opacity-60" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Card template</label><select disabled={!canManage} value={brandTemplate} onChange={(e) => setBrandTemplate(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm"><option value="classic">Classic</option><option value="minimal">Minimal</option><option value="bold">Bold</option></select></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Typography</label><select disabled={!canManage} value={brandFontFamily} onChange={(e) => setBrandFontFamily(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm"><option value="sans">Modern sans</option><option value="serif">Editorial serif</option></select></div>
                  <fieldset className="sm:col-span-2"><legend className="text-xs font-semibold text-slate-400">Fields employees may edit</legend><div className="mt-3 grid gap-2 sm:grid-cols-3">{[
                    ['fullName', 'Full name'], ['jobTitle', 'Job title'], ['bio', 'Biography'], ['email', 'Email'], ['phone', 'Phone'], ['website', 'Website'],
                  ].map(([field, label]) => <label key={field} className="flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-xs text-slate-300"><input type="checkbox" disabled={!canManage} checked={employeeEditableFields.includes(field)} onChange={(e) => setEmployeeEditableFields((current) => e.target.checked ? [...current, field] : current.filter((item) => item !== field))} />{label}</label>)}</div></fieldset>
                  {canManage && <div className="sm:col-span-2"><button disabled={busy} className="rounded-xl border border-teal-300/40 px-4 py-3 text-sm font-semibold text-teal-200 hover:bg-teal-300/10 disabled:opacity-50">Save company branding</button></div>}
                </form>
                <p className="mt-3 text-xs text-slate-500">Company logo URLs must use HTTPS. Branding is applied to company-owned public cards, and the selected employee-editable fields are enforced by the API.</p>
              </section>

              {companyAnalytics && <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Card performance</h2><div className="flex gap-3 text-xs text-slate-400"><span>NFC {companyAnalytics.trafficSources.NFC}</span><span>QR {companyAnalytics.trafficSources.QR}</span><span>Direct {companyAnalytics.trafficSources.DIRECT}</span></div></div><div className="mt-4 space-y-2">{companyAnalytics.cards.length === 0 ? <p className="text-sm text-slate-400">Create or receive a card to see its performance.</p> : companyAnalytics.cards.map((card) => <div key={card.slug} className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 p-3"><div><p className="text-sm font-semibold">{card.fullName}</p><p className="text-xs text-slate-500">/{card.slug}</p></div><div className="flex gap-4 text-right text-xs"><div><p className="text-slate-500">Views</p><p className="mt-1 font-semibold">{card.profileViews}</p></div><div><p className="text-slate-500">Leads</p><p className="mt-1 font-semibold">{card.leads}</p></div></div></div>)}</div></section>}

              <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Company digital cards</h2><p className="mt-1 text-sm text-slate-400">Cards belong to the company workspace and stay with the company when a member leaves.</p></div><span className="text-sm text-slate-400">{companyCards.filter((card) => card.isActive).length} active</span></div>
                <div className="mt-4 space-y-2">{companyCards.length === 0 ? <p className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-slate-400">No company cards yet. Create the first employee card below.</p> : companyCards.map((card) => <div key={card.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950 p-3"><div><p className="font-semibold">{card.fullName} <span className={`ml-2 text-xs ${card.isActive ? 'text-teal-300' : 'text-slate-500'}`}>{card.isActive ? 'Active' : 'Inactive'}</span></p><p className="text-xs text-slate-400">/{card.slug} · {card.assignedTo?.name ?? 'Unassigned'}{card.jobTitle ? ` · ${card.jobTitle}` : ''}</p></div><div className="flex flex-wrap items-center gap-3"><Link href={`/c/${card.slug}`} target="_blank" className="text-xs font-semibold text-teal-300 hover:text-teal-200">Preview</Link>{canManage && card.isActive && <select aria-label={`Assign ${card.fullName}`} value={card.assignedTo?.id ?? ''} onChange={(e) => void assignCard(card.id, e.target.value)} className="max-w-44 rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs"><option value="">Unassigned</option>{workspace.members.map((m) => <option key={m.user.id} value={m.user.id}>{m.user.name}</option>)}</select>}{card.isActive && card.canDeactivate && <button onClick={() => void deactivateCard(card.id)} className="text-xs font-semibold text-rose-300">Deactivate</button>}</div></div>)}</div>
                <form onSubmit={createCompanyCard} className="mt-5 grid gap-3 border-t border-white/10 pt-5 sm:grid-cols-2">
                  <div><label className="block text-xs font-semibold text-slate-400">Employee full name</label><input required value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="Alex Morgan" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Public card URL slug</label><input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={cardSlug} onChange={(e) => setCardSlug(e.target.value)} placeholder="alex-morgan" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Job title</label><input value={cardJobTitle} onChange={(e) => setCardJobTitle(e.target.value)} placeholder="Account Executive" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Card email</label><input type="email" value={cardEmail} onChange={(e) => setCardEmail(e.target.value)} placeholder="alex@company.com" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Website (HTTPS)</label><input type="url" value={cardWebsite} onChange={(e) => setCardWebsite(e.target.value)} placeholder="https://company.com" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div>
                  {canManage && <div><label className="block text-xs font-semibold text-slate-400">Assign to team member</label><select value={assignedUserId} onChange={(e) => setAssignedUserId(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm"><option value="">Assign to me</option>{workspace.members.filter((m) => m.role !== 'OWNER').map((m) => <option key={m.user.id} value={m.user.id}>{m.user.name} · {m.role}</option>)}</select></div>}
                  <div className="sm:col-span-2"><button disabled={busy} className="rounded-xl bg-teal-300 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-teal-200 disabled:opacity-50">Create company card</button></div>
                </form>
              </section>

              <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Company leads</h2><p className="mt-1 text-sm text-slate-400">Manage contacts captured through company-owned cards.</p></div><span className="text-sm text-slate-400">{companyLeads.length} recent leads</span></div>
                {companyLeads.length === 0 ? <p className="mt-4 rounded-xl border border-dashed border-white/15 p-4 text-sm text-slate-400">No leads have been captured through company cards yet.</p> : <div className="mt-4 space-y-3">{companyLeads.map((lead) => <div key={lead.id} className="rounded-xl border border-white/10 bg-slate-950 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold">{lead.name}</p><p className="mt-1 text-xs text-slate-400">{lead.email ?? lead.phone ?? 'No contact details'} · {lead.card.fullName} · {new Date(lead.createdAt).toLocaleDateString()}</p>{lead.message && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{lead.message}</p>}</div><select value={lead.status} disabled={busy} onChange={(e) => void updateLeadStatus(lead.id, e.target.value as CompanyLead['status'])} className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs"><option value="NEW">New</option><option value="CONTACTED">Contacted</option><option value="QUALIFIED">Qualified</option><option value="CONVERTED">Converted</option><option value="LOST">Lost</option></select></div></div>)}</div>}
              </section>

              <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-semibold">Team members</h2><p className="mt-1 text-sm text-slate-400">Role-based access to this company workspace.</p></div><span className="text-sm text-slate-400">{workspace.usedSeats} / {workspace.includedSeats + workspace.additionalSeats} seats used</span></div>
                <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="text-xs uppercase tracking-wider text-slate-500"><tr><th className="pb-3 font-semibold">Member</th><th className="pb-3 font-semibold">Role</th><th className="pb-3 text-right font-semibold">Access</th></tr></thead><tbody>{workspace.members.map((member) => <tr key={member.id} className="border-t border-white/10"><td className="py-3"><p className="font-medium">{member.user.name}</p><p className="text-xs text-slate-400">{member.user.email}</p></td><td className="py-3 text-slate-300">{canManage && member.role !== 'OWNER' && !(workspace.role === 'ADMIN' && member.role === 'ADMIN') ? <div className="space-y-2"><select value={member.role} disabled={busy} onChange={(e) => void updateMember(member.id, e.target.value, member.department)} className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs"><option value="EMPLOYEE">Employee</option><option value="MANAGER">Manager</option>{workspace.role === 'OWNER' && <option value="ADMIN">Admin</option>}</select><input key={`${member.id}-${member.department ?? ''}`} defaultValue={member.department ?? ''} maxLength={80} placeholder="Department" onBlur={(e) => { if (e.target.value !== (member.department ?? '')) void updateMember(member.id, member.role, e.target.value || null); }} className="block w-32 rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs" /></div> : <span>{member.role}{member.department ? ` · ${member.department}` : ''}</span>}</td><td className="py-3 text-right">{canManage && member.role !== 'OWNER' && !(workspace.role === 'ADMIN' && member.role === 'ADMIN') ? <button disabled={busy} onClick={() => void removeMember(member.id)} className="text-xs font-semibold text-rose-300 hover:text-rose-200">Remove</button> : <span className="text-xs text-slate-500">{member.role === 'OWNER' ? 'Owner' : 'Managed'}</span>}</td></tr>)}</tbody></table></div>
              </section>

              {canManage && <section className="rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-xl sm:p-6">
                <h2 className="text-xl font-semibold">Invite your team</h2><p className="mt-1 text-sm text-slate-400">Invitations reserve a seat for seven days. The invited person must sign in using the matching email address.</p>
                <form onSubmit={inviteMember} className="mt-5 grid gap-3 sm:grid-cols-[1fr_170px_auto] sm:items-end">
                  <div><label className="block text-xs font-semibold text-slate-400">Work email</label><input type="email" required value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="teammate@company.com" className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm" /></div>
                  <div><label className="block text-xs font-semibold text-slate-400">Role</label><select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-3 text-sm"><option value="EMPLOYEE">Employee</option><option value="MANAGER">Manager</option>{workspace.role === 'OWNER' && <option value="ADMIN">Admin</option>}</select></div>
                  <button disabled={busy || workspace.availableSeats <= 0} className="rounded-xl bg-teal-300 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-teal-200 disabled:opacity-50">Create invite</button>
                </form>
                {inviteToken && <div className="mt-4 rounded-xl border border-amber-300/30 bg-amber-300/10 p-4"><p className="text-sm font-semibold text-amber-200">One-time invitation token</p><p className="mt-1 break-all font-mono text-xs text-slate-200">{inviteToken}</p><button onClick={() => void navigator.clipboard.writeText(inviteToken)} className="mt-3 rounded-lg border border-amber-200/30 px-3 py-2 text-xs font-semibold text-amber-100">Copy token</button><p className="mt-2 text-xs text-slate-400">This token is shown only once. Send it privately to the invited person. Do not post this token publicly.</p></div>}
                {workspace.pendingInvitations.length > 0 && <div className="mt-5"><h3 className="text-sm font-semibold">Pending invitations</h3><div className="mt-2 space-y-2">{workspace.pendingInvitations.map((invite) => <div key={invite.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950 p-3"><div><p className="text-sm">{invite.email}</p><p className="text-xs text-slate-500">{invite.role} · expires {new Date(invite.expiresAt).toLocaleDateString()}</p></div><button onClick={() => void revokeInvitation(invite.id)} className="text-xs font-semibold text-rose-300">Revoke</button></div>)}</div></div>}
              </section>}
            </>}
          </section>
        </div>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border border-white/10 bg-slate-900 p-5"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p></div>;
}
