'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';

export default function FeedbackPage() {
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('GENERAL');
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, category, comment }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || 'Feedback could not be submitted.');
      setMessage('Thank you. Your feedback has been sent to the NFCConnect product team.');
      setComment(''); setRating(5); setCategory('GENERAL');
    } catch (err) { setError(err instanceof Error ? err.message : 'Feedback could not be submitted.'); }
    finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-2xl">
        <Link href="/dashboard" className="text-sm text-teal-300 hover:text-teal-200">← Back to dashboard</Link>
        <div className="mt-6 rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-teal-300">Help us improve</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Share your experience</h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">Your rating, ideas, and reports help us improve NFCConnect for everyone.</p>
          {message && <p className="mt-5 rounded-xl border border-teal-300/30 bg-teal-300/10 p-3 text-sm text-teal-200">{message}</p>}
          {error && <p className="mt-5 rounded-xl border border-rose-300/30 bg-rose-300/10 p-3 text-sm text-rose-200">{error}</p>}
          <form onSubmit={submit} className="mt-7 space-y-6">
            <fieldset><legend className="text-sm font-semibold">How would you rate NFCConnect?</legend><div className="mt-3 flex gap-2" role="radiogroup" aria-label="Rating out of five">{[1,2,3,4,5].map((star) => <button key={star} type="button" role="radio" aria-checked={rating === star} aria-label={`${star} star${star > 1 ? 's' : ''}`} onClick={() => setRating(star)} className={`rounded-xl border px-3 py-2 text-2xl transition ${star <= rating ? 'border-amber-300/40 bg-amber-300/10 text-amber-300' : 'border-white/10 bg-slate-950 text-slate-600'}`}>★</button>)}</div><p className="mt-2 text-xs text-slate-500">{rating} out of 5 stars</p></fieldset>
            <div><label className="block text-sm font-semibold">Feedback type</label><select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm"><option value="GENERAL">General experience</option><option value="FEATURE_REQUEST">Feature request</option><option value="BUG_REPORT">Report a problem</option></select></div>
            <div><label className="block text-sm font-semibold">Comments</label><textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={3000} rows={6} placeholder="Tell us what is working well or what we should improve…" className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-teal-300" /><p className="mt-1 text-right text-xs text-slate-500">{comment.length}/3000</p></div>
            <button disabled={busy} className="w-full rounded-xl bg-teal-300 px-5 py-3.5 text-sm font-bold text-slate-950 hover:bg-teal-200 disabled:opacity-50">{busy ? 'Submitting…' : 'Submit feedback'}</button>
          </form>
        </div>
      </div>
    </main>
  );
}
