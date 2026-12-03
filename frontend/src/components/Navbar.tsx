import React, { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Navigation, Users, LayoutDashboard, RotateCcw, Check } from "lucide-react";
import { useTransit } from "../context/TransitContext";

export const Navbar: React.FC = () => {
  const { activeStationId, backendOnline, resetDemoState } = useTransit();
  const [justReset, setJustReset] = useState(false);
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

  const handleReset = async () => {
    await resetDemoState();
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 1600);
  };

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E0E3E7]">
      <div className="h-full max-w-[1600px] mx-auto px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Clickable Wordmark -> /dispatcher */}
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

        {/* Segmented Pill Role Switcher */}
        <nav
          aria-label="Role view switcher"
          className="flex items-center bg-[#F1F3F4] p-1 rounded-full border border-[#E0E3E7]"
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

        {/* Clickable Live Sync Demo Reset Pill */}
        <button
          type="button"
          onClick={handleReset}
          title="Click to reset demo state"
          className="group hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F8F9FA] hover:bg-[#F1F3F4] border border-[#E0E3E7] text-[12px] font-medium text-[#202124] transition-colors duration-200 cursor-pointer"
        >
          {justReset ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#1E8E3E]" />
              <span className="text-[#137333]">Demo Reset</span>
            </>
          ) : (
            <>
              <span className="relative flex h-2 w-2">
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    backendOnline ? "bg-[#1E8E3E]" : "bg-[#E37400]"
                  }`}
                />
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    backendOnline ? "bg-[#1E8E3E]" : "bg-[#E37400]"
                  }`}
                />
              </span>
              <span>Live Sync</span>
              <RotateCcw className="w-3 h-3 text-[#5F6368] opacity-60 group-hover:opacity-100 transition-opacity duration-200" />
            </>
          )}
        </button>
      </div>
    </header>
  );
};
