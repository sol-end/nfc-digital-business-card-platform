'use client';

import { useState, type FormEvent } from 'react';

type LeadSource = 'NFC' | 'QR' | 'DIRECT';

type Props = {
  slug: string;
  source: LeadSource;
  fullName: string;
};

const initialForm = {
  name: '',
  email: '',
  phone: '',
  message: '',
  websiteConfirm: '',
};

type FormValues = typeof initialForm;

export default function LeadForm({ slug, source, fullName }: Props) {
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  function updateField(field: keyof FormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage('');
    setSuccess(false);

    if (!form.name.trim()) {
      setMessage('Please enter your name.');
      return;
    }

    if (!form.email.trim() && !form.phone.trim()) {
      setMessage('Please provide an email address or phone number.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch(
        `/api/leads/public/${encodeURIComponent(slug)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: form.name.trim(),
            source,
            ...(form.email.trim() ? { email: form.email.trim() } : {}),
            ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
            ...(form.message.trim() ? { message: form.message.trim() } : {}),
            websiteConfirm: form.websiteConfirm,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        setMessage(
          Array.isArray(result.message)
            ? result.message.join(', ')
            : result.message ?? 'Unable to send your inquiry.',
        );
        return;
      }

      setForm(initialForm);
      setSuccess(true);
      setMessage(`Thank you! Your inquiry has been sent to ${fullName}.`);
    } catch {
      setMessage('Unable to connect. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'mt-2 w-full rounded-xl border border-white/10 bg-[#0b1220] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/10';

  return (
    <section className="mt-8 border-t border-white/10 pt-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">
        Get in touch
      </p>

      <h2 className="mt-2 text-xl font-bold text-white">
        Send an inquiry
      </h2>

      <p className="mt-2 text-sm leading-6 text-slate-400">
        Interested in connecting with {fullName}? Introduce yourself using
        the form below. Your inquiry will be delivered to the card owner
        through their Leads dashboard.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-px w-px overflow-hidden"
        >
          <label htmlFor="websiteConfirm">Leave this field empty</label>
          <input
            id="websiteConfirm"
            name="websiteConfirm"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.websiteConfirm}
            onChange={(event) =>
              updateField('websiteConfirm', event.target.value)
            }
          />
        </div>

        <label className="block text-sm font-medium text-slate-300">
          Your name <span className="text-cyan-400">*</span>
          <input
            required
            maxLength={120}
            autoComplete="name"
            value={form.name}
            onChange={(event) => updateField('name', event.target.value)}
            className={inputClass}
            placeholder="Enter your name"
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Email address
          <input
            type="email"
            maxLength={254}
            autoComplete="email"
            value={form.email}
            onChange={(event) => updateField('email', event.target.value)}
            className={inputClass}
            placeholder="you@example.com"
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Phone number
          <input
            type="tel"
            maxLength={40}
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => updateField('phone', event.target.value)}
            className={inputClass}
            placeholder="Your phone number"
          />
        </label>

        <p className="-mt-1 text-xs text-slate-500">
          Please provide at least one contact method: email or phone.
        </p>

        <label className="block text-sm font-medium text-slate-300">
          Message
          <textarea
            maxLength={2000}
            rows={4}
            value={form.message}
            onChange={(event) => updateField('message', event.target.value)}
            className={`${inputClass} resize-y`}
            placeholder={`Write a message to ${fullName}...`}
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-white px-5 py-4 text-sm font-bold text-slate-950 transition hover:bg-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? 'Sending inquiry...' : 'Send inquiry →'}
        </button>

        {message && (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-3 text-sm leading-6 ${
              success
                ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'
                : 'border-red-400/20 bg-red-400/10 text-red-300'
            }`}
          >
            {message}
          </p>
        )}
      </form>
    </section>
  );
}
