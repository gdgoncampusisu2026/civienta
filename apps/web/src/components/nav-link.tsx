"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLinkProps = {
  href: string;
  children: React.ReactNode;
};

// Üst menüde mevcut rota ve alt yolları için aktif durum ve aria-current="page" uygular.
export function NavLink({ href, children }: NavLinkProps) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={
        isActive ? "font-medium text-foreground" : "hover:text-foreground"
      }
    >
      {children}
    </Link>
  );
}
