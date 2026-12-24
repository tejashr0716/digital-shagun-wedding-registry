"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/w/priya-and-rohit", label: "Registry", match: (p: string) => p.startsWith("/w/") && !p.endsWith("/live") },
  { href: "/dashboard", label: "Organizer Dashboard", match: (p: string) => p === "/dashboard" },
  { href: "/dashboard/rsvps", label: "Guest RSVPs", match: (p: string) => p === "/dashboard/rsvps" },
  { href: "/w/priya-and-rohit/live", label: "Live Kiosk", match: (p: string) => p.endsWith("/live") },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50">
      <div className="bg-[#5331C6] text-white text-[11px] font-medium py-2 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 text-white/90">
            <span className="font-semibold text-white">Digital Wedding Gift</span>
            <span className="hidden sm:inline text-white/75">PostgreSQL-backed Registry &amp; Idempotent RSVPs</span>
          </div>
          <div className="flex items-center gap-4 text-white/90">
            <Link href="/w/priya-and-rohit" className="underline underline-offset-2 hover:text-white hidden sm:inline">
              View Demo Wedding
            </Link>
            <span className="bg-white/20 text-white px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide">
              1.5% Platform Fee
            </span>
          </div>
        </div>
      </div>

      <nav className="bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link href="/" className="flex items-center gap-2 group shrink-0">
              <span className="text-2xl">💍</span>
              <span className="font-serif text-lg font-bold tracking-tight text-[#212121]">
                Wedding <span className="text-[#5331C6]">Gift</span> Registry
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#444444]">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`hover:text-[#5331C6] transition-colors ${
                    item.match(pathname) ? "text-[#5331C6] font-semibold" : ""
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-3">
              <Link
                href="/auth"
                className="px-5 py-2 text-sm font-semibold text-[#5331C6] border border-[#5331C6] rounded-full hover:bg-[#5331C6]/5 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/setup"
                className="px-5 py-2 text-sm font-semibold text-white bg-[#5331C6] rounded-full hover:bg-[#4225a8] transition-colors shadow-sm"
              >
                Get Started
              </Link>
            </div>

            <button
              aria-label="Toggle navigation menu"
              className="sm:hidden p-2 rounded-lg text-[#444444]"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-gray-100 bg-white px-5 py-4 space-y-3">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm font-medium text-[#444444] border-b border-gray-50 hover:text-[#5331C6]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <Link
                href="/auth"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 text-center text-sm font-semibold text-[#5331C6] border border-[#5331C6] rounded-full"
              >
                Log in
              </Link>
              <Link
                href="/setup"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 text-center text-sm font-semibold text-white bg-[#5331C6] rounded-full"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
