"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type PlatformUser = {
  id: string;
  name: string;
  email: string;
  platformRole: "USER" | "PLATFORM_ADMIN";
  isSuspended: boolean;
  createdAt: string;
  subscription: {
    plan: string;
    status: string;
    currentPeriodStart?: string | null;
    currentPeriodEnd?: string | null;
    cancelAtPeriodEnd?: boolean;
  } | null;
  cards: Array<{
    id: string;
    slug: string;
    fullName: string;
    isActive: boolean;
    companyId: string | null;
    createdAt: string;
  }>;
  memberships: Array<{
    id: string;
    role: string;
    department: string | null;
    createdAt: string;
    company: { id: string; name: string; slug: string };
  }>;
  ownedCompanies: Array<{
    id: string;
    name: string;
    slug: string;
    createdAt: string;
  }>;
};

async function readJson(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

export default function PlatformUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [id, setId] = useState("");
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [role, setRole] = useState<"USER" | "PLATFORM_ADMIN">("USER");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [sessionVerified, setSessionVerified] = useState(false);

  useEffect(() => {
    void params.then((value) => setId(value.id));
  }, [params]);

  // Verify the signed-in account before enabling any platform-role changes.
  // If identity cannot be verified, keep role controls disabled (fail closed).
  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to verify the current session");
        return response.json();
      })
      .then((data) => {
        if (active && typeof data.id === "string") {
          setCurrentUserId(data.id);
          setSessionVerified(true);
        }
      })
      .catch(() => {
        if (active) setSessionVerified(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadUser = useCallback(async () => {
    if (!id) return;
    const data = await readJson(
      await fetch(`/api/platform/users/${encodeURIComponent(id)}`, {
        cache: "no-store",
      }),
    );
    setUser(data);
    setRole(data.platformRole);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadUser().catch((e) => setError(e.message));
  }, [id, loadUser]);

  async function saveRole() {
    if (!user || role === user.platformRole) return;
    const action =
      role === "PLATFORM_ADMIN"
        ? "promote this user to platform administrator"
        : "remove this user's platform administrator access";
    if (!window.confirm(`Are you sure you want to ${action}?`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await readJson(
        await fetch(`/api/platform/users/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platformRole: role,
            isSuspended: user.isSuspended,
          }),
        }),
      );
      await loadUser();
      setNotice("Platform role updated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update role");
    } finally {
      setSaving(false);
    }
  }

  async function toggleSuspension() {
    if (!user || user.platformRole === "PLATFORM_ADMIN") return;
    const next = !user.isSuspended;
    const action = next ? "suspend" : "reactivate";
    if (
      !window.confirm(
        `Are you sure you want to ${action} ${user.name}'s account? ${next ? "They will immediately lose access to the platform." : "They will be able to sign in again."}`,
      )
    )
      return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await readJson(
        await fetch(`/api/platform/users/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            platformRole: user.platformRole,
            isSuspended: next,
          }),
        }),
      );
      await loadUser();
      setNotice(next ? "Account suspended." : "Account reactivated.");
    } catch (e) {
      setError(e instanceof Error ? e.message : `Unable to ${action} account`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-16 pt-24 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/platform/users" className="text-sm text-teal-300">
          ← All users
        </Link>
        {error && (
          <p
            role="alert"
            className="mt-6 rounded-lg border border-rose-500/30 bg-rose-950/30 p-3 text-sm text-rose-200"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mt-6 rounded-lg border border-emerald-500/30 bg-emerald-950/30 p-3 text-sm text-emerald-200"
          >
            {notice}
          </p>
        )}
        {!user && !error && (
          <p className="mt-6 text-slate-400">Loading user...</p>
        )}
        {user && (
          <>
            {sessionVerified && currentUserId === user.id && (
              <p
                role="status"
                className="mt-6 rounded-lg border border-amber-400/30 bg-amber-950/20 p-3 text-sm text-amber-200"
              >
                You cannot change your own platform administrator role. Another platform administrator must make this change.
              </p>
            )}
            {!sessionVerified && (
              <p
                role="status"
                className="mt-6 rounded-lg border border-amber-400/30 bg-amber-950/20 p-3 text-sm text-amber-200"
              >
                Verifying your administrator session. Role changes remain disabled until your identity is verified.
              </p>
            )}
            <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-semibold">{user.name}</h1>
                <p className="mt-2 text-slate-400">{user.email}</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${user.isSuspended ? "bg-rose-500/15 text-rose-300" : "bg-emerald-500/15 text-emerald-300"}`}
              >
                {user.isSuspended ? "Suspended" : "Active account"}
              </span>
            </div>
            <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5">
              <h2 className="text-lg font-semibold">Account management</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="platform-role"
                    className="text-sm text-slate-300"
                  >
                    Platform role
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <select
                      id="platform-role"
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as "USER" | "PLATFORM_ADMIN")
                      }
                      disabled={saving || !sessionVerified || currentUserId === user.id}
                      className="min-h-11 rounded-lg border border-white/15 bg-slate-950 px-3 text-sm text-white disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <option value="USER">User</option>
                      <option value="PLATFORM_ADMIN">
                        Platform administrator
                      </option>
                    </select>
                    <button
                      onClick={saveRole}
                      disabled={saving || !sessionVerified || currentUserId === user.id || role === user.platformRole}
                      className="min-h-11 rounded-lg bg-teal-500 px-4 text-sm font-semibold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Save role
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-sm text-slate-300">Account access</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Suspension blocks new sign-ins and invalidates access on the
                    next API request.
                  </p>
                  <button
                    onClick={toggleSuspension}
                    disabled={saving || user.platformRole === "PLATFORM_ADMIN"}
                    className={`mt-2 min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${user.isSuspended ? "border-emerald-400/40 text-emerald-300 hover:bg-emerald-400/10" : "border-rose-400/40 text-rose-300 hover:bg-rose-400/10"}`}
                  >
                    {user.isSuspended
                      ? "Reactivate account"
                      : "Suspend account"}
                  </button>
                  {user.platformRole === "PLATFORM_ADMIN" && (
                    <p className="mt-2 text-xs text-amber-300">
                      Administrator accounts cannot be suspended.
                    </p>
                  )}
                </div>
              </div>
            </section>
            <section className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-slate-900 p-5">
                <p className="text-xs text-slate-400">Platform role</p>
                <p className="mt-2 font-semibold">{user.platformRole}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900 p-5">
                <p className="text-xs text-slate-400">Subscription</p>
                <p className="mt-2 font-semibold">
                  {user.subscription
                    ? `${user.subscription.plan} · ${user.subscription.status}`
                    : "None"}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-slate-900 p-5">
                <p className="text-xs text-slate-400">Registered</p>
                <p className="mt-2 font-semibold">
                  {new Date(user.createdAt).toLocaleDateString()}
                </p>
              </div>
            </section>
            <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5">
              <h2 className="text-lg font-semibold">
                Digital cards ({user.cards.length})
              </h2>
              {user.cards.length ? (
                user.cards.map((card) => (
                  <div
                    key={card.id}
                    className="mt-3 flex flex-wrap justify-between gap-2 border-t border-white/10 pt-3 text-sm"
                  >
                    <span>
                      {card.fullName} · {card.slug}
                    </span>
                    <span
                      className={
                        card.isActive ? "text-teal-300" : "text-slate-500"
                      }
                    >
                      {card.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                ))
              ) : (
                <p className="mt-3 text-sm text-slate-400">No cards.</p>
              )}
            </section>
            <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5">
              <h2 className="text-lg font-semibold">
                Company memberships ({user.memberships.length})
              </h2>
              {user.memberships.length ? (
                user.memberships.map((m) => (
                  <div
                    key={m.id}
                    className="mt-3 border-t border-white/10 pt-3 text-sm"
                  >
                    <Link
                      className="text-teal-300 hover:underline"
                      href={`/platform/companies/${m.company.id}`}
                    >
                      {m.company.name}
                    </Link>
                    <p className="mt-1 text-slate-400">
                      {m.role} · {m.department || "No department"}
                    </p>
                  </div>
                ))
              ) : (
                <p className="mt-3 text-sm text-slate-400">No memberships.</p>
              )}
            </section>
            <section className="mt-6 rounded-xl border border-white/10 bg-slate-900 p-5">
              <h2 className="text-lg font-semibold">
                Owned companies ({user.ownedCompanies.length})
              </h2>
              {user.ownedCompanies.map((c) => (
                <p key={c.id} className="mt-3">
                  <Link
                    className="text-teal-300 hover:underline"
                    href={`/platform/companies/${c.id}`}
                  >
                    {c.name}
                  </Link>
                </p>
              ))}
              {!user.ownedCompanies.length && (
                <p className="mt-3 text-sm text-slate-400">
                  No owned companies.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
