"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="8" fill="#FFB31A" />
      <g fill="#2B1D12">
        <rect x="9.25" y="4" width="5.5" height="5.5" rx="2" />
        <rect x="4" y="9.25" width="5.5" height="5.5" rx="2" />
        <rect x="14.5" y="9.25" width="5.5" height="5.5" rx="2" />
        <rect x="9.25" y="14.5" width="5.5" height="5.5" rx="2" />
      </g>
    </svg>
  );
}

/** Site header. `onHome` lets the builder reset itself; `children` are its project controls. */
export function Navbar({ onHome, children }: { onHome?: () => void; children?: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const link = (href: string, label: string) => (
    <Link href={href} className="nav-link" aria-current={pathname === href ? "page" : undefined}>{label}</Link>
  );

  return (
    <header className="nav">
      <Link href="/" className="nav-brand" onClick={onHome}>
        <BrandMark />
        <span>Repl</span>
      </Link>
      {children}
      <nav className="nav-links" aria-label="Main">
        {link("/projects", "Projects")}
        {link("/customize", "Customize")}
      </nav>
      {status === "authenticated" && session ? (
        <div className="nav-user">
          {session.user.image ? (
            <Image src={session.user.image} alt="" width={32} height={32} className="nav-avatar" />
          ) : (
            <span className="nav-avatar nav-avatar-letter">{session.user.name?.[0] ?? "?"}</span>
          )}
          <button type="button" className="nav-link nav-signout" onClick={() => signOut()}>Sign out</button>
        </div>
      ) : status !== "loading" ? (
        <button type="button" className="btn btn-primary" onClick={() => signIn("google")}>Sign in</button>
      ) : null}
    </header>
  );
}
