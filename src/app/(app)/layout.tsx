import { Suspense } from "react";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { logout } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/session";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Logo href="/dashboard" />
          <Suspense fallback={<div className="h-8 w-32" />}>
            <UserMenu />
          </Suspense>
        </div>
      </header>
      {children}
    </div>
  );
}

async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="hidden text-neutral-500 sm:inline">{user.email}</span>
      <form action={logout}>
        <button className="btn-ghost px-2.5 py-1.5">Log out</button>
      </form>
    </div>
  );
}
