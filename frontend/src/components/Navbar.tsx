import React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Navigation, Users, LayoutDashboard } from "lucide-react";
import { useTransit } from "../context/TransitContext";

export const Navbar: React.FC = () => {
  const { activeStationId } = useTransit();
  const location = useLocation();

  const navItems = [
    {
      to: "/dispatcher",
      label: "Dispatcher",
      icon: LayoutDashboard,
      active: location.pathname === "/" || location.pathname.startsWith("/dispatcher"),
    },
    {
      to: "/driver",
      label: "Driver",
      icon: Navigation,
      active: location.pathname.startsWith("/driver"),
    },
    {
      to: `/rider?station=${encodeURIComponent(activeStationId)}`,
      label: "Rider",
      icon: Users,
      active: location.pathname.startsWith("/rider"),
    },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E0E3E7]">
      <div className="h-full max-w-[1600px] mx-auto px-3 sm:px-5 flex items-center justify-between sm:grid sm:grid-cols-3 gap-2">
        {/* Clickable Wordmark -> /dispatcher */}
        <div className="flex items-center justify-start min-w-0">
          <Link
            to="/dispatcher"
            className="flex items-center gap-2.5 min-w-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A73E8]"
          >
            <div className="w-8 h-8 rounded-lg bg-[#1A73E8] flex items-center justify-center shrink-0 shadow-xs">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M3 13h4l2.5-6.5L14 18l2.5-7 2 2H21"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="flex items-baseline gap-2 truncate">
              <span className="font-display text-[17px] font-semibold tracking-tight text-[#202124]">
                FeederPulse
              </span>
              <span className="hidden md:inline-block text-[11px] uppercase tracking-wider font-medium text-[#5F6368]">
                Pune Metro
              </span>
            </div>
          </Link>
        </div>

        {/* Centered Segmented Pill Role Switcher */}
        <nav
          aria-label="Role view switcher"
          className="justify-self-center flex items-center bg-[#F1F3F4] p-1 rounded-full border border-[#E0E3E7]"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.label}
                to={item.to}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1 rounded-full text-[13px] font-medium transition-colors duration-200 ${
                  item.active
                    ? "bg-white text-[#1A73E8] shadow-xs"
                    : "text-[#5F6368] hover:text-[#202124]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Right spacer to keep role switcher dead-center */}
        <div className="hidden sm:block" aria-hidden="true" />
      </div>
    </header>
  );
};
