"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type User = {
  id: string;
  name: string;
  email: string;
  platformRole: string;
  isSuspended: boolean;
  createdAt: string;
  subscription: { plan: string; status: string } | null;
  _count: { cards: number; memberships: number; ownedCompanies: number };
};

export default function PlatformUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `/api/platform/users?search=${encodeURIComponent(search)}`,
          { cache: "no-store" },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Unable to load users");
        setUsers(data);
        setError("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to load users");
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/platform"
          className="text-sm text-teal-300 hover:text-teal-200"
        >
          ← Platform dashboard
        </Link>
        <h1 className="mt-5 text-3xl font-semibold">Registered users</h1>
        <p className="mt-2 text-sm text-slate-400">
          View customer accounts, subscriptions and company memberships.
        </p>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="mt-6 w-full max-w-lg rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-sm outline-none focus:border-teal-400"
        />
        {error && <p className="mt-5 text-sm text-rose-300">{error}</p>}
        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
          {loading ? (
            <p className="p-6 text-sm text-slate-400">Loading users...</p>
          ) : users.length === 0 ? (
            <p className="p-6 text-sm text-slate-400">No users found.</p>
          ) : (
            users.map((user) => (
              <Link
                key={user.id}
                href={`/platform/users/${user.id}`}
                className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 p-5 last:border-0 hover:bg-white/5"
              >
                <div>
                  <p className="font-semibold">{user.name}</p>
                  <p className="mt-1 text-sm text-slate-400">{user.email}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    Joined {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-slate-800 px-3 py-1.5">
                    {user.platformRole === "PLATFORM_ADMIN"
                      ? "PLATFORM ADMIN"
                      : "USER"}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1.5 ${user.isSuspended ? "bg-rose-500/15 text-rose-300" : "bg-emerald-500/15 text-emerald-300"}`}
                  >
                    {user.isSuspended ? "SUSPENDED" : "ACTIVE"}
                  </span>
                  <span className="rounded-full bg-slate-800 px-3 py-1.5">
                    {user.subscription?.plan ?? "NO PLAN"} ·{" "}
                    {user.subscription?.status ?? "NO SUBSCRIPTION"}
                  </span>
                  <span className="rounded-full bg-slate-800 px-3 py-1.5">
                    {user._count.cards} cards
                  </span>
                  <span className="rounded-full bg-slate-800 px-3 py-1.5">
                    {user._count.memberships} memberships
                  </span>
                  <span className="text-teal-300">View details →</span>
                </div>
              </Link>
            ))
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Showing up to 250 accounts.
        </p>
      </div>
    </main>
  );
}
