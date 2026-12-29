'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const features = [
  {
    icon: '◈',
    title: 'Digital business cards',
    description:
      'Create a professional digital identity with your contact details, profile, company information, and personal branding.',
  },
  {
    icon: '⌁',
    title: 'Instant NFC and QR sharing',
    description:
      'Let people connect with you instantly. Share your card with an NFC tap or a scannable QR code.',
  },
  {
    icon: '◎',
    title: 'Smart lead capture',
    description:
      'Turn connections into opportunities. Collect visitor contact details and messages directly from your card.',
  },
  {
    icon: '▥',
    title: 'Business analytics',
    description:
      'Understand how people discover your card with profile views, traffic sources, and engagement insights.',
  },
  {
    icon: '▤',
    title: 'Lead management',
    description:
      'Keep your connections organized. Review visitor information and manage leads from one dashboard.',
  },
  {
    icon: '↗',
    title: 'Share anywhere',
    description:
      'Your digital card has a shareable web address. Make it accessible on your website, social profiles, or email signature.',
  },
];

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === 'login') {
      emailInputRef.current?.focus();
    }
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: mode,
          name,
          email,
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(
          Array.isArray(result.message)
            ? result.message.join(', ')
            : result.message ?? 'Authentication failed',
        );
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Unable to connect to the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode);
    setError('');
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#07111f] text-white">
      <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#07111f]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400 text-xl font-black text-slate-950 shadow-lg shadow-cyan-400/20">
              N
            </span>
            <span className="text-xl font-bold tracking-tight">
              NFC<span className="text-cyan-400">Connect</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#features" className="transition hover:text-cyan-300">Features</a>
            <a href="#how-it-works" className="transition hover:text-cyan-300">How it works</a>
            <a href="#get-started" className="transition hover:text-cyan-300">Get started</a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                switchMode('login');
                document.getElementById('auth-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                emailInputRef.current?.focus({ preventScroll: true });
              }}
              className="hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/5 sm:block"
            >
              Sign in
            </button>
            <a
              href="#get-started"
              className="rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-400/10 transition hover:bg-cyan-300"
            >
              Get started
            </a>
          </div>
        </div>
      </header>

      <section className="relative">
        <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 top-32 h-96 w-96 rounded-full bg-blue-600/10 blur-[120px]" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 py-24 lg:grid-cols-2 lg:px-8 lg:py-32">
          <div>
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-4 py-2 text-xs font-semibold tracking-wide text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              THE SMARTER WAY TO NETWORK
            </div>

            <h1 className="max-w-2xl text-5xl font-black leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
              Make every
              <span className="block text-cyan-400">connection</span>
              count.
            </h1>

            <p className="mt-8 max-w-xl text-lg leading-8 text-slate-300">
              Your professional identity, shared in a tap. Create a digital
              business card, connect through NFC or QR, and turn everyday
              introductions into meaningful business opportunities.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <a
                href="#get-started"
                className="rounded-xl bg-cyan-400 px-7 py-4 text-center font-bold text-slate-950 shadow-xl shadow-cyan-400/15 transition hover:-translate-y-0.5 hover:bg-cyan-300"
              >
                Create your free account <span className="ml-2">→</span>
              </a>
              <a
                href="#features"
                className="rounded-xl border border-white/15 px-7 py-4 text-center font-semibold text-white transition hover:border-cyan-400/50 hover:bg-white/5"
              >
                Explore features
              </a>
            </div>

            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-slate-400">
              <span className="flex items-center gap-2"><span className="text-cyan-400">✓</span> No paper cards needed</span>
              <span className="flex items-center gap-2"><span className="text-cyan-400">✓</span> Share in seconds</span>
              <span className="flex items-center gap-2"><span className="text-cyan-400">✓</span> Manage your connections</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-lg">
            <div className="absolute -inset-8 rounded-[3rem] bg-gradient-to-br from-cyan-400/15 via-blue-500/10 to-transparent blur-2xl" />

            <div className="relative rotate-1 rounded-[2rem] border border-white/10 bg-[#101e30] p-5 shadow-2xl shadow-black/40 sm:p-7">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                  <span className="text-xs font-semibold tracking-widest text-slate-400">DIGITAL PROFILE</span>
                </div>
                <span className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-300">Live preview</span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0a1625]">
                <div className="relative h-32 overflow-hidden bg-gradient-to-br from-cyan-500/30 via-blue-700/40 to-[#0a1625]">
                  <div className="absolute -right-8 -top-20 h-56 w-56 rounded-full border border-cyan-300/20" />
                  <div className="absolute -right-2 -top-14 h-44 w-44 rounded-full border border-cyan-300/20" />
                  <div className="absolute bottom-4 left-5 text-xs font-semibold tracking-[0.25em] text-cyan-100/70">CONNECT • SHARE • GROW</div>
                </div>

                <div className="px-6 pb-6">
                  <div className="-mt-11 flex items-end justify-between">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-[#0a1625] bg-gradient-to-br from-cyan-300 to-blue-600 text-3xl font-black text-slate-950 shadow-lg">
                      JD
                    </div>
                    <span className="mb-2 rounded-lg border border-cyan-400/20 bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-300">NFC enabled</span>
                  </div>

                  <div className="mt-4">
                    <h3 className="text-2xl font-bold">Jordan Davis</h3>
                    <p className="mt-1 text-sm text-cyan-300">Business Consultant</p>
                    <p className="mt-1 text-sm text-slate-400">Your Company</p>
                  </div>

                  <p className="mt-5 text-sm leading-6 text-slate-400">
                    Building relationships and creating opportunities through better connections.
                  </p>

                  <div className="mt-6 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
                      <div className="text-xs text-slate-500">EMAIL</div>
                      <div className="mt-1 truncate text-sm font-medium">jordan@example.com</div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
                      <div className="text-xs text-slate-500">WEBSITE</div>
                      <div className="mt-1 truncate text-sm font-medium">yourcompany.com</div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3 font-bold text-slate-950">
                    <span>＋</span> Save contact
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3 text-center">
                  <div className="text-xl font-bold text-cyan-300">NFC</div>
                  <div className="mt-1 text-[11px] text-slate-400">Tap to share</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3 text-center">
                  <div className="text-xl font-bold text-cyan-300">QR</div>
                  <div className="mt-1 text-[11px] text-slate-400">Scan to connect</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3 text-center">
                  <div className="text-xl font-bold text-cyan-300">CRM</div>
                  <div className="mt-1 text-[11px] text-slate-400">Track leads</div>
                </div>
              </div>
            </div>

            <div className="relative mt-5 w-full max-w-sm rounded-2xl border border-white/10 bg-[#13243a] p-4 shadow-xl sm:mt-6 sm:ml-auto lg:mr-2">
              <div className="text-xs text-slate-400">Your connections</div>
              <div className="mt-1 text-xl font-bold">
                One smart platform<span className="text-cyan-400">.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24 border-y border-white/[0.07] bg-[#0b1727] py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold tracking-[0.2em] text-cyan-400">BUILT FOR MODERN NETWORKING</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              More than a business card.
            </h2>
            <p className="mt-5 leading-7 text-slate-400">
              Everything you need to introduce yourself, build relationships,
              and manage the connections that matter.
            </p>
          </div>

          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <article
                key={feature.title}
                className="group rounded-2xl border border-white/[0.08] bg-[#101e30] p-7 transition duration-300 hover:-translate-y-1 hover:border-cyan-400/30 hover:bg-[#14253a]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-2xl text-cyan-300 transition group-hover:bg-cyan-400 group-hover:text-slate-950">
                  {feature.icon}
                </div>
                <h3 className="mt-6 text-xl font-bold">{feature.title}</h3>
                <p className="mt-3 text-sm leading-7 text-slate-400">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 py-24">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="text-center">
            <p className="text-sm font-bold tracking-[0.2em] text-cyan-400">SIMPLE BY DESIGN</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              From introduction to opportunity.
            </h2>
          </div>

          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {[
              {
                number: '01',
                title: 'Create your card',
                description: 'Build your digital business profile with your professional details and contact information.',
              },
              {
                number: '02',
                title: 'Share your identity',
                description: 'Let people connect with you through an NFC tap, QR code, or your personal card link.',
              },
              {
                number: '03',
                title: 'Manage your leads',
                description: 'Receive visitor inquiries, organize new connections, and understand your engagement.',
              },
            ].map((step) => (
              <div key={step.number} className="relative border-t border-cyan-400/30 pt-7">
                <div className="text-5xl font-black text-cyan-400/30">{step.number}</div>
                <h3 className="mt-5 text-xl font-bold">{step.title}</h3>
                <p className="mt-3 leading-7 text-slate-400">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="get-started" className="scroll-mt-24 border-y border-white/[0.07] bg-[#0b1727] py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-sm font-bold tracking-[0.2em] text-cyan-400">START CONNECTING</p>
            <h2 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-5xl">
              Your next great connection starts here.
            </h2>
            <p className="mt-6 max-w-lg leading-8 text-slate-400">
              Create your account and take control of how you introduce
              yourself, share your details, and manage your professional
              connections.
            </p>
            <div className="mt-8 space-y-3 text-sm text-slate-300">
              <p><span className="mr-3 text-cyan-400">✓</span> Build and manage your digital business cards</p>
              <p><span className="mr-3 text-cyan-400">✓</span> Capture and organize visitor leads</p>
              <p><span className="mr-3 text-cyan-400">✓</span> Track engagement from your dashboard</p>
            </div>
          </div>

          <div id="auth-form" className="rounded-3xl border border-white/10 bg-[#101e30] p-7 shadow-2xl shadow-black/20 sm:p-9">
            <div className="mb-7 flex gap-2 rounded-xl bg-[#091522] p-1">
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex-1 rounded-lg py-3 text-sm font-bold transition ${
                  mode === 'register'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Create account
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex-1 rounded-lg py-3 text-sm font-bold transition ${
                  mode === 'login'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sign in
              </button>
            </div>

            <h3 className="text-2xl font-bold">
              {mode === 'register' ? 'Create your account' : 'Welcome back'}
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              {mode === 'register'
                ? 'Start building your professional digital identity.'
                : 'Sign in to manage your cards and connections.'}
            </p>

            <form onSubmit={submit} className="mt-7 space-y-5">
              {mode === 'register' && (
                <label className="block text-sm font-medium text-slate-300">
                  Full name
                  <input
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your full name"
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#091522] px-4 py-3.5 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                  />
                </label>
              )}

              <label className="block text-sm font-medium text-slate-300">
                Email address
                <input
                  type="email"
                  name="email"
                  ref={emailInputRef}
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#091522] px-4 py-3.5 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                />
              </label>

              <label className="block text-sm font-medium text-slate-300">
                Password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={mode === 'register' ? 12 : 1}
                  maxLength={128}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'register' ? 'At least 12 characters' : 'Your password'}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-[#091522] px-4 py-3.5 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                />
              </label>

              {error && (
                <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-cyan-400 px-5 py-4 font-bold text-slate-950 shadow-lg shadow-cyan-400/10 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'register'
                    ? 'Create your account →'
                    : 'Sign in →'}
              </button>
            </form>

            <p className="mt-6 text-center text-xs leading-5 text-slate-500">
              By continuing, you agree to use NFCConnect responsibly and provide accurate account information.
            </p>
          </div>
        </div>
      </section>

      <footer className="bg-[#050c15]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 py-9 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <Link href="/" className="text-lg font-bold text-white">
            NFC<span className="text-cyan-400">Connect</span>
          </Link>
          <p>Make every connection count.</p>
          <div className="flex gap-6">
            <a href="#features" className="transition hover:text-cyan-300">Features</a>
            <a href="#get-started" className="transition hover:text-cyan-300">Get started</a>
            <Link href="/dashboard" className="transition hover:text-cyan-300">Dashboard</Link>
          </div>
          <p>© 2026 NFCConnect.</p>
        </div>
      </footer>
    </main>
  );
}
