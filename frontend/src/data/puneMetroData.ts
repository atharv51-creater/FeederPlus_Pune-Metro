import type { DispatchRecommendation, LineId, StationState } from "../types/transit";

export interface LineMetadata {
  id: LineId;
  name: string;
  corridor: string;
  color: string;
  pillBg: string;
  pillText: string;
}

export const METRO_LINES: Record<LineId, LineMetadata> = {
  pink: {
    id: "pink",
    name: "Line 3 · Pink",
    corridor: "Hinjawadi Ph 3 – Shivajinagar",
    color: "#D81B60",
    pillBg: "bg-[#FCE4EC]",
    pillText: "text-[#AD1457]",
  },
  purple: {
    id: "purple",
    name: "Line 1 · Purple",
    corridor: "PCMC – Swargate",
    color: "#7B1FA2",
    pillBg: "bg-[#F3E5F5]",
    pillText: "text-[#6A1B9A]",
  },
  aqua: {
    id: "aqua",
    name: "Line 2 · Aqua",
    corridor: "Vanaz – Ramwadi",
    color: "#0097A7",
    pillBg: "bg-[#E0F7FA]",
    pillText: "text-[#00838F]",
  },
};

export interface MapNode {
  id: string;
  label: string;
  x: number;
  y: number;
  line: LineId;
  isHub?: boolean;
  isInterchange?: boolean;
}

export const MAP_NODES: MapNode[] = [
  // Line 3 Pink: West IT Corridor (Hinjawadi -> Balewadi -> Wakad -> University -> Shivajinagar)
  { id: "megapolis", label: "Hinjawadi Ph 3", x: 95, y: 175, line: "pink" },
  { id: "hinjawadi-phase-2", label: "Infosys Ph 2", x: 170, y: 215, line: "pink", isHub: true },
  { id: "wipro-circle", label: "Wipro Circle", x: 248, y: 245, line: "pink" },
  { id: "wakad-chowk", label: "Wakad Chowk", x: 326, y: 215, line: "pink", isHub: true },
  { id: "balewadi", label: "Balewadi Stadium", x: 382, y: 278, line: "pink", isHub: true },
  { id: "baner-gaothan", label: "Baner", x: 452, y: 312, line: "pink" },
  { id: "university", label: "Savitribai Phule Univ", x: 528, y: 330, line: "pink" },
  { id: "shivajinagar", label: "Shivajinagar", x: 615, y: 342, line: "pink", isHub: true, isInterchange: true },

  // Line 1 Purple: North-South (PCMC -> Dapodi -> Shivajinagar -> Civil Court -> Swargate)
  { id: "pcmc", label: "PCMC", x: 550, y: 64, line: "purple" },
  { id: "bhosari", label: "Nashik Phata", x: 585, y: 122, line: "purple" },
  { id: "dapodi", label: "Dapodi", x: 604, y: 205, line: "purple" },
  { id: "bopodi", label: "Bopodi", x: 612, y: 270, line: "purple" },
  { id: "civil-court", label: "Civil Court", x: 642, y: 405, line: "purple", isInterchange: true },
  { id: "mandai", label: "Mandai", x: 645, y: 488, line: "purple" },
  { id: "swargate", label: "Swargate", x: 648, y: 562, line: "purple" },

  // Line 2 Aqua: West-East (Vanaz -> Nal Stop -> Deccan -> Civil Court -> Pune Station -> Ramwadi)
  { id: "vanaz", label: "Vanaz", x: 345, y: 522, line: "aqua", isHub: true },
  { id: "ideal-colony", label: "Ideal Colony", x: 424, y: 495, line: "aqua" },
  { id: "nal-stop", label: "Nal Stop", x: 498, y: 465, line: "aqua" },
  { id: "deccan", label: "Deccan Gymkhana", x: 568, y: 432, line: "aqua" },
  { id: "pune-railway-station", label: "Pune Railway Stn", x: 742, y: 372, line: "aqua", isHub: true },
  { id: "kalyani-nagar", label: "Kalyani Nagar", x: 836, y: 306, line: "aqua" },
  { id: "ramwadi", label: "Ramwadi", x: 912, y: 255, line: "aqua" },
];

export const LINE_PATHS: Record<LineId, string> = {
  pink: "M 95 175 L 170 215 L 248 245 L 326 215 L 382 278 L 452 312 L 528 330 L 615 342",
  purple: "M 550 64 L 585 122 L 604 205 L 612 270 L 615 342 L 642 405 L 645 488 L 648 562",
  aqua: "M 345 522 L 424 495 L 498 465 L 568 432 L 642 405 L 742 372 L 836 306 L 912 255",
};

export const RIDER_DESTINATION_CHIPS = [
  "Hinjawadi Ph 3",
  "Wakad",
  "Baner",
  "Balewadi",
] as const;

export const SEEDED_STATIONS: StationState[] = [
  {
    id: "hinjawadi-phase-2",
    name: "Infosys Phase 2 (Hinjawadi)",
    short_name: "Hinjawadi Ph 2",
    line_id: "pink",
    line_name: "Line 3 · Pink",
    next_train_eta_min: 4,
    headway_min: 6,
    baseline_exits: 148,
    surge_level: "high",
    feeder_bus: {
      route: "PMPML E-12",
      corridor: "Phase 3 · Megapolis · Quadron",
      eta_min: 4,
      held_for_train: false,
      hold_minutes: 0,
    },
    auto_pool: {
      corridor: "Hinjawadi Ph 3",
      fare_inr: 25,
      seats_filled: 2,
      seats_total: 3,
      incoming_drivers: 2,
    },
    destination_splits: {
      "Hinjawadi Ph 3": 46,
      Wakad: 24,
      Baner: 18,
      Balewadi: 12,
    },
  },
  {
    id: "balewadi",
    name: "Balewadi Stadium",
    short_name: "Balewadi",
    line_id: "pink",
    line_name: "Line 3 · Pink",
    next_train_eta_min: 5,
    headway_min: 6,
    baseline_exits: 112,
    surge_level: "moderate",
    feeder_bus: {
      route: "PMPML 214",
      corridor: "Baner High Street · Balewadi Phata",
      eta_min: 3,
      held_for_train: false,
      hold_minutes: 0,
    },
    auto_pool: {
      corridor: "Baner",
      fare_inr: 25,
      seats_filled: 2,
      seats_total: 3,
      incoming_drivers: 3,
    },
    destination_splits: {
      Baner: 42,
      Balewadi: 31,
      Wakad: 17,
      "Hinjawadi Ph 3": 10,
    },
  },
  {
    id: "wakad-chowk",
    name: "Wakad Chowk",
    short_name: "Wakad Chowk",
    line_id: "pink",
    line_name: "Line 3 · Pink",
    next_train_eta_min: 6,
    headway_min: 6,
    baseline_exits: 94,
    surge_level: "moderate",
    feeder_bus: {
      route: "PMPML 115",
      corridor: "Dange Chowk · Thergaon",
      eta_min: 5,
      held_for_train: false,
      hold_minutes: 0,
    },
    auto_pool: {
      corridor: "Wakad",
      fare_inr: 20,
      seats_filled: 1,
      seats_total: 3,
      incoming_drivers: 2,
    },
    destination_splits: {
      Wakad: 52,
      "Hinjawadi Ph 3": 22,
      Baner: 15,
      Balewadi: 11,
    },
  },
  {
    id: "shivajinagar",
    name: "Shivajinagar",
    short_name: "Shivajinagar",
    line_id: "purple",
    line_name: "Line 1 · Purple",
    next_train_eta_min: 3,
    headway_min: 5,
    baseline_exits: 136,
    surge_level: "optimal",
    feeder_bus: {
      route: "PMPML 103",
      corridor: "FC Road · Deccan · Kothrud",
      eta_min: 3,
      held_for_train: true,
      hold_minutes: 2,
    },
    auto_pool: {
      corridor: "Baner",
      fare_inr: 30,
      seats_filled: 2,
      seats_total: 3,
      incoming_drivers: 4,
    },
    destination_splits: {
      Baner: 34,
      Balewadi: 28,
      Wakad: 20,
      "Hinjawadi Ph 3": 18,
    },
  },
  {
    id: "vanaz",
    name: "Vanaz",
    short_name: "Vanaz",
    line_id: "aqua",
    line_name: "Line 2 · Aqua",
    next_train_eta_min: 7,
    headway_min: 7,
    baseline_exits: 78,
    surge_level: "optimal",
    feeder_bus: {
      route: "PMPML 64",
      corridor: "Paud Road · Chandni Chowk · Bavdhan",
      eta_min: 5,
      held_for_train: false,
      hold_minutes: 0,
    },
    auto_pool: {
      corridor: "Balewadi",
      fare_inr: 25,
      seats_filled: 1,
      seats_total: 3,
      incoming_drivers: 2,
    },
    destination_splits: {
      Balewadi: 38,
      Baner: 32,
      Wakad: 18,
      "Hinjawadi Ph 3": 12,
    },
  },
  {
    id: "pune-railway-station",
    name: "Pune Railway Station",
    short_name: "Pune Station",
    line_id: "aqua",
    line_name: "Line 2 · Aqua",
    next_train_eta_min: 4,
    headway_min: 6,
    baseline_exits: 122,
    surge_level: "moderate",
    feeder_bus: {
      route: "PMPML 158",
      corridor: "Camp · Koregaon Park · Viman Nagar",
      eta_min: 4,
      held_for_train: false,
      hold_minutes: 0,
    },
    auto_pool: {
      corridor: "Baner",
      fare_inr: 35,
      seats_filled: 2,
      seats_total: 3,
      incoming_drivers: 3,
    },
    destination_splits: {
      Baner: 30,
      "Hinjawadi Ph 3": 28,
      Wakad: 24,
      Balewadi: 18,
    },
  },
];

export const SEEDED_RECOMMENDATIONS: DispatchRecommendation[] = [
  {
    id: "rec-balewadi-hold-214",
    station_id: "balewadi",
    station_name: "Balewadi Stadium",
    line_id: "pink",
    severity: "high",
    title: "Hold PMPML Bus 214 at Balewadi for 3 min",
    rationale:
      "172 riders projected off incoming Pink Line train; holding departure prevents a 14-min wait gap.",
    action_type: "hold_bus",
    bus_route: "PMPML 214",
    hold_minutes: 3,
    extra_autos: 2,
    synced_badge_text: "Synced · Bus 214 Held",
    estimated_exits: 172,
    next_train_eta_min: 8,
    context_tags: ["Peak office rush", "Heavy coach load", "Baner corridor"],
    status: "pending",
    source: "live_schedule",
    driver_alerts: {
      en: "Balewadi Exit · High demand in 8 min · Shared rides to Baner",
      hi: "बालेवाड़ी एग्ज़िट · 8 मिनट में ज़्यादा भीड़ · बानेर के लिए शेयर ऑटो",
      mr: "बालेवाडी बाहेर पडण्याचे गेट · ८ मिनिटांत जास्त गर्दी · बाणेरकडे शेअर रिक्षा",
    },
    created_at: "2026-12-03T12:25:00Z",
  },
  {
    id: "rec-hinjawadi-surge-e12",
    station_id: "hinjawadi-phase-2",
    station_name: "Infosys Phase 2 (Hinjawadi)",
    line_id: "pink",
    severity: "moderate",
    title: "Dispatch 1 extra feeder to Hinjawadi Phase 2",
    rationale:
      "IT shift exit wave arriving in 4 min; staging 1 reserve PMPML E-12 shuttle covers Phase 3 overflow.",
    action_type: "dispatch_extra_feeder",
    bus_route: "PMPML E-12",
    hold_minutes: 3,
    extra_autos: 4,
    synced_badge_text: "Synced · Extra Feeder + E-12 Held",
    estimated_exits: 186,
    next_train_eta_min: 4,
    context_tags: ["IT Park shift change", "Phase 3 overflow"],
    status: "pending",
    source: "live_schedule",
    driver_alerts: {
      en: "Hinjawadi Ph 2 Exit · High demand in 4 min · Shared rides to Hinjawadi Ph 3 & Wakad",
      hi: "हिंजवडी फेज़ 2 एग्ज़िट · 4 मिनट में तेज़ भीड़ · फेज़ 3 और वाकड के लिए शेयर ऑटो",
      mr: "हिंजवडी फेज २ गेट · ४ मिनिटांत जास्त गर्दी · फेज ३ आणि वाकडकडे शेअर रिक्षा",
    },
    created_at: "2026-12-03T12:20:00Z",
  },
  {
    id: "rec-wakad-hold-115",
    station_id: "wakad-chowk",
    station_name: "Wakad Chowk",
    line_id: "pink",
    severity: "moderate",
    title: "Hold PMPML 115 at Wakad Chowk for 3 min",
    rationale:
      "94 exiting commuters transferring toward Dange Chowk and Wakad Bridge.",
    action_type: "hold_bus",
    bus_route: "PMPML 115",
    hold_minutes: 3,
    extra_autos: 2,
    synced_badge_text: "Synced · Bus 115 Held",
    estimated_exits: 118,
    next_train_eta_min: 6,
    context_tags: ["Evening peak", "Feeder sync window"],
    status: "pending",
    source: "live_schedule",
    driver_alerts: {
      en: "Wakad Chowk Exit · Steady demand in 6 min · Shared rides to Wakad",
      hi: "वाकड चौक एग्ज़िट · 6 मिनट में भीड़ · वाकड के लिए शेयर ऑटो",
      mr: "वाकड चौक गेट · ६ मिनिटांत गर्दी · वाकडकडे शेअर रिक्षा",
    },
    created_at: "2026-12-03T12:15:00Z",
  },
];
