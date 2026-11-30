"use client";

import React, { useState, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Clock,
  LogOut,
  Search,
  PanelLeft,
  PanelLeftOpen,
  ChevronRight,
  Home,
  CalendarCheck,
  FileText,
  FolderCheck,
  Users,
  PenTool,
  CheckSquare,
  Menu,
  X,
  Shield,
  ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NotificationBell } from "@/components/NotificationBell";
import { BrandLogo } from "@/components/BrandLogo";

interface AppShellProps {
  user: {
    fullName: string;
    email: string;
    role: string;
  };
  subtitle?: string;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

interface RoleConfig {
  workspaceLabel: string;
  links: NavItem[];
}

const ROLE_CONFIG: Record<string, RoleConfig> = {
  STUDENT: {
    workspaceLabel: "Student Portal",
    links: [
      { href: "/student", label: "Overview", icon: Home },
      { href: "/student/attendance", label: "Attendance & DTR", icon: CalendarCheck },
      { href: "/student/reports", label: "Narrative Reports", icon: FileText },
      { href: "/student/compliance", label: "Compliance Docs", icon: FolderCheck },
    ],
  },
  COORDINATOR: {
    workspaceLabel: "Coordinator Portal",
    links: [
      { href: "/coordinator", label: "Overview", icon: Home },
      { href: "/coordinator/cohorts", label: "OJT Cohorts", icon: Users },
      { href: "/coordinator/students", label: "Students", icon: Users },
      { href: "/coordinator/attendance", label: "Attendance Monitor", icon: CalendarCheck },
      { href: "/coordinator/reports", label: "Narrative Reports", icon: FileText },
      { href: "/coordinator/compliance", label: "Compliance Docs", icon: FolderCheck },
      { href: "/coordinator/audit", label: "DTR QR Audit", icon: Shield },
    ],
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

export function AppShell({ user, subtitle, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  function handleExpandAndSearch() {
    setCollapsed(false);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  }

  const config = ROLE_CONFIG[user.role] || ROLE_CONFIG.STUDENT;
  const profileHref = user.role === "COORDINATOR" ? "/coordinator/profile" : "/student/profile";
  const isProfileActive = pathname === profileHref;

  const activeLink = useMemo(
    () =>
      isProfileActive
        ? { href: profileHref, label: "Profile & Settings", icon: Users }
        : config.links.find(
            (l) =>
              pathname === l.href ||
              (l.href !== config.links[0]?.href && pathname.startsWith(`${l.href}/`))
          ) || config.links[0],
    [config, pathname, isProfileActive, profileHref]
  );

  const query = searchQuery.trim().toLowerCase();
  const initials = getInitials(user.fullName);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function renderExpandedSidebar(onNavigate?: () => void) {
    const filteredLinks = config.links.filter(
      (l) => !query || l.label.toLowerCase().includes(query)
    );

    return (
      <div className="flex flex-col h-full select-none">
        {/* Brand Header */}
        <div className="px-4 pt-4 pb-3 flex items-center justify-between">
          <Link
            href={config.links[0]?.href || "/"}
            onClick={onNavigate}
            className="flex items-center gap-2.5 text-slate-900 hover:text-blue-700 transition"
          >
            <BrandLogo size={30} variant="tile" className="shadow-sm rounded-xl" />
            <span className="text-[15px] font-semibold tracking-tight">VeroDTR</span>
          </Link>

          <button
            type="button"
            onClick={() => (onNavigate ? setMobileOpen(false) : setCollapsed(true))}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/60 transition"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            {onNavigate ? (
              <X className="w-4 h-4" />
            ) : (
              <PanelLeft className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {/* Minimal Search Input */}
        <div className="px-4 pb-3">
          <div className="relative flex items-center">
            <Search
              className="w-4 h-4 text-neutral-400 absolute left-2.5 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-transparent text-sm text-neutral-800 placeholder:text-neutral-400 hover:bg-neutral-200/45 focus:bg-white focus:outline-none focus:ring-1 focus:ring-neutral-200 transition"
            />
          </div>
        </div>

        {/* Flat Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 space-y-1">
          {filteredLinks.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== config.links[0]?.href && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13.5px] transition-colors",
                  active
                    ? "bg-blue-50 text-blue-700 font-medium"
                    : "text-slate-600 hover:text-slate-900 hover:bg-blue-50/50"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    active ? "text-blue-600" : "text-slate-400"
                  )}
                  strokeWidth={1.75}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Clickable User Profile Footer */}
        <div className="p-3 border-t border-neutral-200/70">
          <div className="flex items-center justify-between gap-1.5">
            <Link
              href={profileHref}
              onClick={onNavigate}
              title="Profile & Settings"
              className={cn(
                "flex items-center gap-2.5 px-2 py-1.5 rounded-lg min-w-0 flex-1 transition-colors",
                isProfileActive
                  ? "bg-blue-50 text-blue-700"
                  : "hover:bg-blue-50/60"
              )}
            >
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-neutral-900 truncate">
                  {user.fullName}
                </div>
                <div className="text-[11px] text-neutral-500 truncate">{user.email}</div>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-800 hover:bg-neutral-200/60 transition shrink-0"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  function renderCollapsedRail() {
    return (
      <div className="h-full flex flex-col items-center py-4 select-none">
        {/* Top Expand & Search Buttons */}
        <div className="flex flex-col items-center gap-1.5 mb-3">
          <div className="relative group">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 px-3 py-1.5 rounded-xl bg-white border border-neutral-200/80 shadow-md text-xs font-medium text-neutral-800 whitespace-nowrap">
              Expand
            </span>
          </div>

          <div className="relative group">
            <button
              type="button"
              onClick={handleExpandAndSearch}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/45 transition"
              aria-label="Search navigation"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 px-3 py-1.5 rounded-xl bg-white border border-neutral-200/80 shadow-md text-[13px] font-medium text-neutral-800 whitespace-nowrap">
              Search
            </span>
          </div>
        </div>

        {/* Icon Navigation Links with Right-Side Hover Tooltips */}
        <nav className="flex-1 flex flex-col items-center gap-1.5">
          {config.links.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== config.links[0]?.href && pathname.startsWith(`${item.href}/`));
            return (
              <div key={item.href} className="relative group">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  className={cn(
                    "w-10 h-10 rounded-lg flex items-center justify-center transition-colors",
                    active
                      ? "bg-blue-50 text-blue-600"
                      : "text-slate-500 hover:text-slate-900 hover:bg-blue-50/50"
                  )}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                </Link>
                <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 px-3 py-1.5 rounded-xl bg-white border border-neutral-200/80 shadow-md text-[13px] font-medium text-neutral-800 whitespace-nowrap">
                  {item.label}
                </span>
              </div>
            );
          })}
        </nav>

        {/* Bottom Circular Avatar & Sign-Out */}
        <div className="flex flex-col items-center gap-2.5 pt-3 border-t border-neutral-200/70 w-11">
          <div className="relative group">
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-neutral-400 hover:text-neutral-900 hover:bg-neutral-200/60 transition"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 px-3 py-1.5 rounded-xl bg-white border border-neutral-200/80 shadow-md text-xs font-medium text-neutral-800 whitespace-nowrap">
              Sign out
            </span>
          </div>

          <div className="relative group">
            <Link
              href={profileHref}
              aria-label="Profile & Settings"
              className={cn(
                "w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center transition",
                isProfileActive ? "ring-2 ring-blue-600 ring-offset-2" : "hover:opacity-90"
              )}
            >
              {initials}
            </Link>
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 px-3 py-1.5 rounded-xl bg-white border border-neutral-200/80 shadow-md text-xs font-medium text-neutral-800 whitespace-nowrap">
              {user.fullName} · Profile
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-white lg:bg-[#F4F7FC] text-slate-900">
      {/* Desktop Sidebar (Expanded vs Seamless Collapsed Icon Rail) */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 z-30",
          collapsed ? "w-16" : "w-64"
        )}
      >
        {collapsed ? renderCollapsedRail() : renderExpandedSidebar()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-neutral-900/35 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[85vw] bg-[#F4F7FC] h-full shadow-xl z-10 border-r border-slate-200">
            {renderExpandedSidebar(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Full-Bleed on Mobile/Portrait Tablet; Inset Rounded White Sheet on Desktop/Landscape Tablet (lg+) */}
      <div className="flex-1 min-w-0 p-0 lg:p-3 flex flex-col">
        <div className="flex-1 bg-white rounded-none border-0 shadow-none lg:rounded-2xl lg:border lg:border-neutral-200/80 lg:shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col lg:overflow-hidden">
          {/* Clean Breadcrumb Top Bar */}
          <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-sm lg:static px-4 sm:px-6 lg:px-8 py-3.5 lg:pt-5 lg:pb-4 flex items-center justify-between gap-4 border-b border-neutral-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 text-sm truncate">
                <span className="font-medium text-neutral-900">{config.workspaceLabel}</span>
                <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                <span className="text-neutral-500 truncate">{activeLink?.label || "Overview"}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {subtitle && (
                <span className="hidden md:inline-block text-xs text-neutral-400 truncate max-w-sm">
                  {subtitle}
                </span>
              )}
              <NotificationBell />
            </div>
          </header>

          {/* Main Page Content */}
          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 lg:py-6 w-full">{children}</main>
        </div>
      </div>
    </div>
  );
}
