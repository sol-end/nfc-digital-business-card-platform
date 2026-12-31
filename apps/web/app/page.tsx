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
    <main className="home-page min-h-screen overflow-hidden bg-[#07111f] text-white">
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

          <div className="home-hero-visual">
            <div className="home-device-glow" aria-hidden="true" />

            <div className="home-device-stage">
              <span className="home-device-side-button home-device-volume" aria-hidden="true" />
              <span className="home-device-side-button home-device-power" aria-hidden="true" />

              <div className="home-device">
                <div className="home-device-frame">
                  <div className="home-device-screen">
                    <div className="home-device-status">
                      <span>9:41</span>
                      <span className="home-device-status-icons">●  ◔  ▰</span>
                    </div>

                    <div className="home-device-island" aria-hidden="true">
                      <span />
                      <i />
                    </div>

                    <div className="home-public-topbar">
                      <div className="home-public-brand">
                        <span className="home-public-brand-icon">N</span>
                        <span>NFCConnect</span>
                      </div>
                      <span className="home-public-menu">•••</span>
                    </div>

                    <div className="home-public-content">
                      <div className="home-public-profile">
                        <div className="home-public-avatar">
                          <img
                            src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=320&h=320&q=90"
                            alt="Illustrative profile portrait of Jordan Davis"
                          />
                          <span className="home-public-online" />
                        </div>

                        <span className="home-public-eyebrow">HELLO, I'M</span>
                        <h3>Jordan Davis</h3>
                        <p className="home-public-job">Business Consultant</p>
                        <p className="home-public-company">Your Company</p>
                      </div>

                      <p className="home-public-bio">
                        Building relationships and creating opportunities through better connections.
                      </p>

                      <div className="home-public-contact">
                        <div className="home-public-contact-row">
                          <span className="home-public-contact-icon">✉</span>
                          <div>
                            <small>EMAIL</small>
                            <strong>jordan@example.com</strong>
                          </div>
                        </div>
                        <div className="home-public-contact-row">
                          <span className="home-public-contact-icon">⌕</span>
                          <div>
                            <small>PHONE</small>
                            <strong>+1 (555) 123-4567</strong>
                          </div>
                        </div>
                        <div className="home-public-contact-row">
                          <span className="home-public-contact-icon">↗</span>
                          <div>
                            <small>WEBSITE</small>
                            <strong>yourcompany.com</strong>
                          </div>
                        </div>
                      </div>

                      <div className="home-public-social">
                        <span>in</span>
                        <span>◎</span>
                        <span>f</span>
                        <span>↗</span>
                      </div>

                      <div className="home-public-save">
                        <span>＋</span>
                        Save Contact
                      </div>

                      <div className="home-public-connect">
                        <div>
                          <strong>Let's connect</strong>
                          <small>Have a question? Get in touch.</small>
                        </div>
                        <span>↗</span>
                      </div>

                      <div className="home-public-powered">
                        Digital identity. One simple connection.
                      </div>
                    </div>

                    <div className="home-device-home-indicator" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>

            <div className="home-device-floating-note">
              <span className="home-device-note-icon">⌁</span>
              <div>
                <strong>One tap. One connection.</strong>
                <small>Your digital identity, everywhere.</small>
              </div>
            </div>
          </div>
        </div>
      </section>


      <section className="home-showcase relative overflow-hidden border-y border-white/[0.07] py-24">
        <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-80 -translate-x-1/2 rounded-full bg-cyan-400/[0.08] blur-[110px]" />
        <div className="relative mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-bold tracking-[0.2em] text-cyan-400">YOUR IDENTITY. REIMAGINED.</p>
            <h2 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
              A card worth remembering.
            </h2>
            <p className="mt-5 leading-7 text-slate-400">
              Make a stronger first impression with a digital profile that brings your professional identity and contact details together.
            </p>
          </div>

          <div className="mt-16 grid items-center gap-7 md:grid-cols-3">
            <article className="home-showcase-card home-card-personal">
              <div className="home-card-cover">
                <span className="home-card-tag">PERSONAL PROFILE</span>
              </div>
              <div className="home-card-content">
                <div className="home-card-avatar home-card-photo">
                  <img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=180&h=180&q=85" alt="Sample portrait for Jordan Davis" />
                </div>
                <h3>Jordan Davis</h3>
                <p className="home-card-role">Business Consultant</p>
                <p className="home-card-description">Building relationships and creating opportunities through better connections.</p>
                <div className="home-card-details">
                  <span>✉ jordan@example.com</span>
                  <span>↗ yourwebsite.com</span>
                </div>
                <div className="home-card-action">＋ Save contact</div>
              </div>
            </article>

            <article className="home-showcase-card home-card-company">
              <div className="home-card-cover">
                <span className="home-card-tag">COMPANY PROFILE</span>
              </div>
              <div className="home-card-content">
                <div className="home-company-mark">N</div>
                <h3>Northstar Studio</h3>
                <p className="home-card-role">Creative & Digital Solutions</p>
                <p className="home-card-description">One professional destination for your company information and ways to connect.</p>
                <div className="home-card-details">
                  <span>✉ hello@northstar.example</span>
                  <span>↗ northstar.example</span>
                </div>
                <div className="home-card-action">Explore company</div>
              </div>
            </article>

            <article className="home-showcase-card home-card-professional">
              <div className="home-card-cover">
                <span className="home-card-tag">PROFESSIONAL PROFILE</span>
              </div>
              <div className="home-card-content">
                <div className="home-card-avatar home-card-photo home-avatar-violet">
                  <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=180&h=180&q=85" alt="Sample portrait for Alex Morgan" />
                </div>
                <h3>Alex Morgan</h3>
                <p className="home-card-role">Technology Professional</p>
                <p className="home-card-description">Share your professional details and make it easy for new connections to reach you.</p>
                <div className="home-card-details">
                  <span>✉ alex@example.com</span>
                  <span>↗ Connect online</span>
                </div>
                <div className="home-card-action">＋ Connect with me</div>
              </div>
            </article>
          </div>

          <p className="mt-9 text-center text-xs text-slate-500">
            Illustrative card previews. Your own profile displays the information you choose to share.
          </p>
          <div className="mt-9 text-center">
            <a href="#get-started" className="inline-flex items-center justify-center rounded-xl bg-cyan-400 px-7 py-3.5 font-bold text-slate-950 shadow-lg shadow-cyan-400/15 transition hover:-translate-y-0.5 hover:bg-cyan-300">
              Create your digital card <span className="ml-2">→</span>
            </a>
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

          <div id="auth-form" className="home-auth-panel rounded-3xl border border-white/10 bg-[#101e30] p-7 shadow-2xl shadow-black/20 sm:p-9">
            <div className="home-auth-tabs mb-7 flex gap-2 rounded-xl bg-[#091522] p-1">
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

            <form onSubmit={submit} className="home-auth-fields mt-7 space-y-5">
              {mode === 'register' && (
                <label className="home-auth-label block text-sm font-medium text-slate-300">
                  Full name
                  <input
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your full name"
                    className="home-auth-input mt-2 w-full rounded-xl border border-white/10 bg-[#091522] px-4 py-3.5 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                  />
                </label>
              )}

              <label className="home-auth-label block text-sm font-medium text-slate-300">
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
                  className="home-auth-input mt-2 w-full rounded-xl border border-white/10 bg-[#091522] px-4 py-3.5 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                />
              </label>

              <label className="home-auth-label block text-sm font-medium text-slate-300">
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
                  className="home-auth-input mt-2 w-full rounded-xl border border-white/10 bg-[#091522] px-4 py-3.5 text-white outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                />
              </label>

              {error && (
                <p role="alert" className="home-auth-error rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="home-auth-submit w-full rounded-xl bg-cyan-400 px-5 py-4 font-bold text-slate-950 shadow-lg shadow-cyan-400/10 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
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
