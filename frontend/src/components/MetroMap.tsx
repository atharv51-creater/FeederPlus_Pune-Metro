import * as React from "react";
import { METRO_LINES } from "../data/puneMetroData";
import type { LineId, SeverityLevel, StationState } from "../types/transit";

interface MetroMapProps {
  stations: StationState[];
  activeStationId: string;
  lineFilter: LineId | "all";
  onSelectLine: (line: LineId | "all") => void;
  onSelectStation: (stationId: string, lineId?: LineId) => void;
}

interface MapStationDef {
  id: string;
  title: string;
  line: number;
  lineId: LineId;
  dispatchId: string;
  isHub?: boolean;
  interchangeLines?: LineId[];
  pinAt?: "shivajinagar" | "civil-court";
  isSecondaryInterchange?: boolean;
}

type Pt = { x: number; y: number };
type Box = { l: number; t: number; r: number; b: number };
type Arc = { c: Pt; r: number; a0: number; da: number };
type Piece = { a: Pt; b: Pt; len: number; arc: Arc | null };
type Route = { points: Pt[]; pieces: Piece[]; length: number; d: string };
type Orientation = "landscape" | "portrait";
type Side = 1 | -1;

type StationGeo = {
  station: MapStationDef;
  id: string;
  line: number;
  index: number;
  count: number;
  distance: number;
  t: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  side: Side;
  terminus: boolean;
  out: Pt | null;
};

type LineGeo = {
  index: number;
  lineId: LineId;
  color: string;
  name: string;
  route: Route;
  stations: StationGeo[];
  roundels: Pt[];
};

type Geometry = {
  orientation: Orientation;
  w: number;
  h: number;
  lines: LineGeo[];
  byId: Record<string, StationGeo>;
};

type Train = {
  at: number;
  to: number;
  dir: Side;
  moving: boolean;
  clock: number;
  pos: number;
  hold: boolean;
};

type Spot = { x: number; y: number; side: "above" | "below" | "right" | "left" };
type LabelSpot = { dx: number; dy: number; offset: number; chip: boolean };
type LabelLayout = Record<string, { spot: number; sx: number; sy: number }>;

const VIEW = { landscape: { w: 1200, h: 560 }, portrait: { w: 560, h: 900 } };
const PORTRAIT_BELOW = 480;
const CORNER = 42;
const CLEAR_OF_STATION = 58;
const MIN_STATION_GAP = 68;
const TRAIN_SPEED = 68;
const DWELL_MS = 1100;
const FIRST_STOP = [3, 1, 2];
const FIRST_ARRIVAL = [0.6, 2.4, 4.2];
const TOOLTIP_W = 228;

// Octilinear 0° / 45° / 90° tracks spanning full canvas width:
// - Line 3 Pink: Hinjawadi Ph 3 (west) -> Balewadi -> Baner -> SPPU -> Shivajinagar -> Civil Court
// - Line 1 Purple: PCMC (north) -> Shivajinagar -> Civil Court -> Mandai -> Swargate (south)
// - Line 2 Aqua: Vanaz (south-west) -> Civil Court -> Pune Station -> Ramwadi (north-east)
const LANDSCAPE_TRACKS: number[][] = [
  [60, 380, 360, 380, 540, 200, 860, 200, 940, 280], // Line 3 Pink
  [250, 80, 740, 80, 940, 280, 940, 495], // Line 1 Purple
  [60, 470, 580, 470, 770, 280, 940, 280, 1140, 80], // Line 2 Aqua
];

const PORTRAIT_TRACKS: number[][] = [
  [100, 45, 100, 360, 260, 520, 260, 595], // Line 3 Pink
  [430, 50, 430, 350, 260, 520, 260, 845], // Line 1 Purple
  [65, 760, 65, 595, 360, 595, 485, 470, 485, 180], // Line 2 Aqua
];

const INTERCHANGE_PTS: Record<Orientation, { shivajinagar: Pt; "civil-court": Pt }> = {
  landscape: {
    shivajinagar: { x: 860, y: 200 },
    "civil-court": { x: 940, y: 280 },
  },
  portrait: {
    shivajinagar: { x: 260, y: 520 },
    "civil-court": { x: 260, y: 595 },
  },
};

const LINE_ORDER_META: { index: number; lineId: LineId }[] = [
  { index: 0, lineId: "pink" },
  { index: 1, lineId: "purple" },
  { index: 2, lineId: "aqua" },
];

const PUNE_METRO_STATIONS: MapStationDef[][] = [
  // Line 3 Pink (Real corridor: Hinjawadi Ph 3 -> Shivajinagar -> Civil Court)
  [
    { id: "pink-hinjawadi-ph3", title: "Hinjawadi Ph 3", line: 0, lineId: "pink", dispatchId: "hinjawadi-phase-2" },
    { id: "pink-quadron", title: "Quadron", line: 0, lineId: "pink", dispatchId: "hinjawadi-phase-2" },
    { id: "hinjawadi-phase-2", title: "Hinjawadi Ph 2", line: 0, lineId: "pink", dispatchId: "hinjawadi-phase-2", isHub: true },
    { id: "pink-wipro-circle", title: "Wipro Circle", line: 0, lineId: "pink", dispatchId: "hinjawadi-phase-2" },
    { id: "wakad-chowk", title: "Wakad Chowk", line: 0, lineId: "pink", dispatchId: "wakad-chowk", isHub: true },
    { id: "balewadi", title: "Balewadi", line: 0, lineId: "pink", dispatchId: "balewadi", isHub: true },
    { id: "pink-balewadi-phata", title: "Balewadi Phata", line: 0, lineId: "pink", dispatchId: "balewadi" },
    { id: "pink-baner", title: "Baner", line: 0, lineId: "pink", dispatchId: "balewadi" },
    { id: "pink-sppu", title: "Savitribai Phule Univ", line: 0, lineId: "pink", dispatchId: "shivajinagar" },
    {
      id: "shivajinagar",
      title: "Shivajinagar",
      line: 0,
      lineId: "pink",
      dispatchId: "shivajinagar",
      isHub: true,
      interchangeLines: ["pink", "purple"],
      pinAt: "shivajinagar",
    },
    {
      id: "civil-court",
      title: "Civil Court",
      line: 0,
      lineId: "pink",
      dispatchId: "shivajinagar",
      interchangeLines: ["pink", "purple", "aqua"],
      pinAt: "civil-court",
    },
  ],
  // Line 1 Purple (PCMC -> Shivajinagar -> Civil Court -> Mandai -> Swargate)
  [
    { id: "purple-pcmc", title: "PCMC", line: 1, lineId: "purple", dispatchId: "shivajinagar" },
    { id: "purple-nashik-phata", title: "Nashik Phata", line: 1, lineId: "purple", dispatchId: "shivajinagar" },
    { id: "purple-dapodi", title: "Dapodi", line: 1, lineId: "purple", dispatchId: "shivajinagar" },
    { id: "purple-bopodi", title: "Bopodi", line: 1, lineId: "purple", dispatchId: "shivajinagar" },
    {
      id: "purple-shivajinagar",
      title: "Shivajinagar",
      line: 1,
      lineId: "purple",
      dispatchId: "shivajinagar",
      pinAt: "shivajinagar",
      isSecondaryInterchange: true,
    },
    {
      id: "purple-civil-court",
      title: "Civil Court",
      line: 1,
      lineId: "purple",
      dispatchId: "shivajinagar",
      pinAt: "civil-court",
      isSecondaryInterchange: true,
    },
    { id: "purple-mandai", title: "Mandai", line: 1, lineId: "purple", dispatchId: "swargate" },
    { id: "swargate", title: "Swargate", line: 1, lineId: "purple", dispatchId: "swargate", isHub: true },
  ],
  // Line 2 Aqua (Vanaz -> Civil Court -> Pune Station -> Kalyani Nagar -> Ramwadi)
  [
    { id: "vanaz", title: "Vanaz", line: 2, lineId: "aqua", dispatchId: "vanaz", isHub: true },
    { id: "aqua-ideal-colony", title: "Ideal Colony", line: 2, lineId: "aqua", dispatchId: "vanaz" },
    { id: "aqua-nal-stop", title: "Nal Stop", line: 2, lineId: "aqua", dispatchId: "vanaz" },
    { id: "aqua-deccan", title: "Deccan Gymkhana", line: 2, lineId: "aqua", dispatchId: "vanaz" },
    {
      id: "aqua-civil-court",
      title: "Civil Court",
      line: 2,
      lineId: "aqua",
      dispatchId: "pune-railway-station",
      pinAt: "civil-court",
      isSecondaryInterchange: true,
    },
    { id: "pune-railway-station", title: "Pune Station", line: 2, lineId: "aqua", dispatchId: "pune-railway-station", isHub: true },
    { id: "aqua-kalyani-nagar", title: "Kalyani Nagar", line: 2, lineId: "aqua", dispatchId: "ramwadi" },
    { id: "ramwadi", title: "Ramwadi", line: 2, lineId: "aqua", dispatchId: "ramwadi", isHub: true },
  ],
];

const SEVERITY_META: Record<
  SeverityLevel,
  { color: string; label: string; badgeBg: string; badgeText: string }
> = {
  high: {
    color: "#D93025",
    label: "High Surge",
    badgeBg: "bg-[#FCE8E6]",
    badgeText: "text-[#C5221F]",
  },
  moderate: {
    color: "#E37400",
    label: "Moderate",
    badgeBg: "bg-[#FEF7E0]",
    badgeText: "text-[#B06000]",
  },
  optimal: {
    color: "#1E8E3E",
    label: "Synced",
    badgeBg: "bg-[#E6F4EA]",
    badgeText: "text-[#137333]",
  },
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function distance(a: Pt, b: Pt) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function toPoints(flat: number[]): Pt[] {
  const points: Pt[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    points.push({ x: flat[i]!, y: flat[i + 1]! });
  }
  return points;
}

function buildRoute(points: Pt[], radius: number): Route {
  const pieces: Piece[] = [];
  const first = points[0] ?? { x: 0, y: 0 };
  let cursor = first;
  let d = `M${round(first.x)} ${round(first.y)}`;

  const line = (to: Pt) => {
    const len = distance(cursor, to);
    if (len > 0.01) {
      pieces.push({ a: cursor, b: to, len, arc: null });
      d += ` L${round(to.x)} ${round(to.y)}`;
    }
    cursor = to;
  };

  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const next = points[i + 1];
    const prev = points[i - 1]!;
    if (!next) {
      line(p);
      break;
    }
    const lenIn = distance(prev, p);
    const lenOut = distance(p, next);
    const u = { x: (p.x - prev.x) / lenIn, y: (p.y - prev.y) / lenIn };
    const v = { x: (next.x - p.x) / lenOut, y: (next.y - p.y) / lenOut };
    const turn = Math.acos(clamp(u.x * v.x + u.y * v.y, -1, 1));
    if (turn < 0.001) {
      line(p);
      continue;
    }
    const tanHalf = Math.tan(turn / 2);
    const cut = Math.min(radius * tanHalf, lenIn / 2, lenOut / 2);
    const r = cut / tanHalf;
    const s = { x: p.x - u.x * cut, y: p.y - u.y * cut };
    const e = { x: p.x + v.x * cut, y: p.y + v.y * cut };
    line(s);
    const side = u.x * v.y - u.y * v.x > 0 ? 1 : -1;
    const c = { x: s.x - u.y * side * r, y: s.y + u.x * side * r };
    pieces.push({
      a: s,
      b: e,
      len: r * turn,
      arc: { c, r, a0: Math.atan2(s.y - c.y, s.x - c.x), da: side * turn },
    });
    d += ` A${round(r)} ${round(r)} 0 0 ${side > 0 ? 1 : 0} ${round(e.x)} ${round(e.y)}`;
    cursor = e;
  }

  return { points, pieces, length: pieces.reduce((sum, piece) => sum + piece.len, 0), d };
}

function pointAt(route: Route, at: number) {
  let left = clamp(at, 0, route.length);
  const last = route.pieces[route.pieces.length - 1];
  for (const piece of route.pieces) {
    if (left <= piece.len || piece === last) {
      const k = piece.len ? clamp(left / piece.len, 0, 1) : 0;
      if (piece.arc) {
        const { c, r, a0, da } = piece.arc;
        const angle = a0 + da * k;
        return {
          x: c.x + r * Math.cos(angle),
          y: c.y + r * Math.sin(angle),
          angle: angle + (Math.sign(da) * Math.PI) / 2,
        };
      }
      return {
        x: piece.a.x + (piece.b.x - piece.a.x) * k,
        y: piece.a.y + (piece.b.y - piece.a.y) * k,
        angle: Math.atan2(piece.b.y - piece.a.y, piece.b.x - piece.a.x),
      };
    }
    left -= piece.len;
  }
  return { x: 0, y: 0, angle: 0 };
}

function along(route: Route, target: Pt) {
  let best = 0;
  let bestDist = Infinity;
  for (let at = 0; at <= route.length; at += 2) {
    const d = distance(pointAt(route, at), target);
    if (d < bestDist) {
      bestDist = d;
      best = at;
    }
  }
  return best;
}

function segmentDistance(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function snap(x: number, y: number) {
  const angle = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4);
  return {
    x: Math.round(Math.cos(angle) * 1000) / 1000,
    y: Math.round(Math.sin(angle) * 1000) / 1000,
  };
}

function computeAnchoredDistances(route: Route, stations: MapStationDef[], orientation: Orientation): number[] {
  const anchors = new Map<number, number>();
  stations.forEach((st, idx) => {
    if (st.pinAt) {
      anchors.set(idx, along(route, INTERCHANGE_PTS[orientation][st.pinAt]));
    }
  });
  anchors.set(0, 0);
  anchors.set(stations.length - 1, route.length);

  const sortedAnchorIdxs = Array.from(anchors.keys()).sort((a, b) => a - b);
  const distances = new Array<number>(stations.length).fill(0);

  for (let s = 0; s < sortedAnchorIdxs.length - 1; s++) {
    const i0 = sortedAnchorIdxs[s]!;
    const i1 = sortedAnchorIdxs[s + 1]!;
    const d0 = anchors.get(i0)!;
    const d1 = anchors.get(i1)!;
    const span = i1 - i0;
    for (let k = i0; k <= i1; k++) {
      distances[k] = d0 + ((d1 - d0) * (k - i0)) / span;
    }
  }
  return distances;
}

function buildGeometry(orientation: Orientation): Geometry {
  const view = VIEW[orientation];
  const tracks = orientation === "portrait" ? PORTRAIT_TRACKS : LANDSCAPE_TRACKS;
  const routes = PUNE_METRO_STATIONS.map((_, n) => buildRoute(toPoints(tracks[n] ?? []), CORNER));

  const placed: Pt[] = [];
  const byId: Record<string, StationGeo> = {};

  const lineGeos: LineGeo[] = PUNE_METRO_STATIONS.map((stations, n) => {
    const route = routes[n]!;
    const count = stations.length;
    const length = route.length;
    const distances = computeAnchoredDistances(route, stations, orientation);

    // Ensure non-pinned stations stay clear of already placed stations on other lines
    for (let k = 1; k < count - 1; k++) {
      const st = stations[k]!;
      if (st.pinAt) continue;
      const base = distances[k]!;
      const prevD = distances[k - 1]!;
      const nextD = distances[k + 1]!;
      const ok = (at: number) => {
        const p = pointAt(route, at);
        return (
          at - prevD >= MIN_STATION_GAP * 0.7 &&
          nextD - at >= MIN_STATION_GAP * 0.7 &&
          placed.every((other) => distance(other, p) >= CLEAR_OF_STATION)
        );
      };
      if (!ok(base)) {
        for (let step = 6; step <= 48; step += 6) {
          if (ok(base + step)) {
            distances[k] = base + step;
            break;
          }
          if (ok(base - step)) {
            distances[k] = base - step;
            break;
          }
        }
      }
    }

    const start = pointAt(route, 0);
    const end = pointAt(route, length);
    const outStart = snap(-Math.cos(start.angle), -Math.sin(start.angle));
    const outEnd = snap(Math.cos(end.angle), Math.sin(end.angle));

    const geos: StationGeo[] = stations.map((station, k) => {
      const at = distances[k] ?? 0;
      const p = pointAt(route, at);
      if (!station.isSecondaryInterchange) {
        placed.push(p);
      }
      const normal = snap(-Math.sin(p.angle), Math.cos(p.angle));
      const terminus = count > 1 && (k === 0 || k === count - 1) && !station.interchangeLines;
      const outward = k === 0 ? outStart : outEnd;
      const out = terminus && Math.abs(outward.y) > 0.7 ? outward : null;
      return {
        station,
        id: station.id,
        line: n,
        index: k,
        count,
        distance: at,
        t: length ? at / length : 0,
        x: p.x,
        y: p.y,
        nx: normal.x,
        ny: normal.y,
        side: (k % 2 === 0 ? 1 : -1) as Side,
        terminus,
        out,
      };
    });

    // Only place line roundels on outer non-interchange termini
    const roundels = [
      { x: start.x + outStart.x * 40, y: start.y + outStart.y * 40, skip: Boolean(stations[0]?.interchangeLines) || Math.abs(outStart.y) > 0.7 },
      { x: end.x + outEnd.x * 40, y: end.y + outEnd.y * 40, skip: Boolean(stations[count - 1]?.interchangeLines) || Math.abs(outEnd.y) > 0.7 },
    ]
      .filter((r) => !r.skip)
      .map(({ x, y }) => ({ x, y }));

    const meta = LINE_ORDER_META[n]!;
    const lineMeta = METRO_LINES[meta.lineId];

    return {
      index: n,
      lineId: meta.lineId,
      color: lineMeta.color,
      name: lineMeta.name,
      route,
      stations: geos,
      roundels,
    };
  });

  // Side-alternating label clearance check (skip secondary interchange duplicates)
  for (const line of lineGeos) {
    for (const st of line.stations) {
      if (!st.station.isSecondaryInterchange) {
        const clearance = (side: Side) => {
          const probe = { x: st.x + st.nx * side * 34, y: st.y + st.ny * side * 34 };
          let min = Infinity;
          for (const other of lineGeos) {
            if (other === line) continue;
            const pts = other.route.points;
            for (let i = 0; i + 1 < pts.length; i++) {
              min = Math.min(min, segmentDistance(probe, pts[i]!, pts[i + 1]!));
            }
          }
          const edge = Math.min(probe.x, view.w - probe.x, probe.y, view.h - probe.y);
          return Math.min(min, edge + 20);
        };
        const mine = clearance(st.side);
        if (mine < 30 && clearance((-st.side) as Side) > mine) {
          st.side = (-st.side) as Side;
        }
      }
      byId[st.id] = st;
    }
  }

  return { orientation, w: view.w, h: view.h, lines: lineGeos, byId };
}

function profile(length: number, speed: number, accel: number) {
  const tAcc = speed / accel;
  const dAcc = 0.5 * accel * tAcc * tAcc;
  if (length >= 2 * dAcc) {
    return { total: 2 * tAcc + (length - 2 * dAcc) / speed, tAcc, dAcc, peak: speed };
  }
  const peak = Math.sqrt(accel * length);
  return { total: (2 * peak) / accel, tAcc: peak / accel, dAcc: length / 2, peak };
}

function travelled(length: number, speed: number, accel: number, time: number) {
  const p = profile(length, speed, accel);
  if (time <= 0) return 0;
  if (time >= p.total) return length;
  if (time < p.tAcc) return 0.5 * accel * time * time;
  if (time > p.total - p.tAcc) {
    const r = p.total - time;
    return length - 0.5 * accel * r * r;
  }
  return p.dAcc + p.peak * (time - p.tAcc);
}

function accelFor(speed: number) {
  return Math.max(40, speed * 1.4);
}

function firstTrain(n: number, stops: number[], speed: number, still: boolean): Train | null {
  const count = stops.length;
  if (count === 0) return null;
  if (count === 1) return { at: 0, to: 0, dir: 1, moving: false, clock: 0, pos: stops[0]!, hold: false };
  const target = clamp(FIRST_STOP[n % FIRST_STOP.length]!, 1, count - 1);
  if (still || speed <= 0) {
    return { at: target, to: target, dir: 1, moving: false, clock: 0, pos: stops[target]!, hold: false };
  }
  const from = stops[target - 1]!;
  const length = stops[target]! - from;
  const accel = accelFor(speed);
  const clock = Math.max(0, profile(length, speed, accel).total - (FIRST_ARRIVAL[n % FIRST_ARRIVAL.length] ?? 1));
  return {
    at: target - 1,
    to: target,
    dir: 1,
    moving: true,
    clock,
    pos: from + travelled(length, speed, accel, clock),
    hold: false,
  };
}

function advance(
  train: Train,
  stops: number[],
  dt: number,
  speed: number,
  dwell: number,
  onArrive: (index: number) => void
) {
  if (train.hold || stops.length < 2) return;
  const accel = accelFor(speed);
  train.clock += dt;
  for (let guard = 0; guard < 4; guard++) {
    if (!train.moving) {
      if (train.clock < dwell) return;
      train.clock -= dwell;
      let next = train.at + train.dir;
      if (next < 0 || next >= stops.length) {
        train.dir = (-train.dir) as Side;
        next = train.at + train.dir;
      }
      train.to = next;
      train.moving = true;
    }
    const from = stops[train.at]!;
    const to = stops[train.to]!;
    const length = Math.abs(to - from);
    const total = profile(length, speed, accel).total;
    if (train.clock < total) {
      train.pos = from + Math.sign(to - from) * travelled(length, speed, accel, train.clock);
      return;
    }
    train.clock -= total;
    train.at = train.to;
    train.pos = to;
    train.moving = false;
    onArrive(train.at);
  }
}

function segmentCover(a: Pt, b: Pt, box: Box) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let t0 = 0;
  let t1 = 1;
  const edge = (p: number, q: number) => {
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (
    !edge(-dx, a.x - box.l) ||
    !edge(dx, box.r - a.x) ||
    !edge(-dy, a.y - box.t) ||
    !edge(dy, box.b - a.y)
  ) {
    return 0;
  }
  return Math.max(0, t1 - t0) * Math.hypot(dx, dy);
}

function polylineCover(points: Pt[], box: Box) {
  let sum = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    sum += segmentCover(points[i]!, points[i + 1]!, box);
  }
  return sum;
}

function place(
  anchor: Pt,
  w: number,
  h: number,
  gap: number,
  boxes: Box[],
  vertical: "above" | "below",
  horizontal: "right" | "left",
  avoid: Pt[] = []
) {
  const sides = [
    vertical,
    vertical === "above" ? "below" : "above",
    horizontal,
    horizontal === "right" ? "left" : "right",
  ] as const;

  for (const box of boxes) {
    let best: Spot | null = null;
    let bestCover = Infinity;
    for (const side of sides) {
      let spot: Spot | null = null;
      if (side === "above" || side === "below") {
        const x = clamp(anchor.x - w / 2, box.l, box.r - w);
        const y = side === "above" ? anchor.y - gap - h : anchor.y + gap;
        if (y >= box.t && y + h <= box.b && box.r - box.l >= w) {
          spot = { x, y, side };
        }
      } else {
        const y = clamp(anchor.y - h / 2, box.t, box.b - h);
        const x = side === "right" ? anchor.x + gap : anchor.x - gap - w;
        if (x >= box.l && x + w <= box.r && box.b - box.t >= h) {
          spot = { x, y, side };
        }
      }
      if (!spot) continue;
      const cover = polylineCover(avoid, {
        l: spot.x - 4,
        t: spot.y - 4,
        r: spot.x + w + 4,
        b: spot.y + h + 4,
      });
      if (cover < bestCover - 8) {
        best = spot;
        bestCover = cover;
      }
    }
    if (best) return best;
  }

  const outer = boxes[boxes.length - 1] ?? { l: 0, t: 0, r: w, b: h };
  return {
    x: clamp(anchor.x - w / 2, outer.l, outer.r - w),
    y: clamp(anchor.y - gap - h, outer.t, outer.b - h),
    side: "above" as const,
  };
}

function boundsFor(stage: HTMLElement): Box[] {
  const s = stage.getBoundingClientRect();
  const root = stage.closest("[data-slot=feeder-metro-map]")?.getBoundingClientRect() ?? s;
  const loose = {
    l: root.left - s.left + 8,
    t: root.top - s.top + 8,
    r: root.right - s.left - 8,
    b: root.bottom - s.top - 8,
  };
  const wrap = stage.parentElement?.getBoundingClientRect() ?? s;
  const tight = {
    l: Math.max(loose.l, -10),
    t: Math.max(loose.t, Math.min(-14, wrap.top - s.top)),
    r: Math.min(loose.r, s.width + 10),
    b: Math.min(loose.b, Math.max(s.height + 14, wrap.bottom - s.top)),
  };
  return [tight, loose];
}

function labelSpots(st: StationGeo, ink: number): LabelSpot[] {
  const offset = (st.station.interchangeLines ? 13 : 9) * ink + 8;
  if (st.station.interchangeLines) {
    return [
      { dx: -0.707, dy: 0.707, offset, chip: false },
      { dx: 0.707, dy: -0.707, offset, chip: false },
      { dx: -1, dy: 0, offset, chip: false },
      { dx: 1, dy: 0, offset, chip: false },
    ];
  }
  if (st.out) return [{ dx: st.out.x, dy: st.out.y, offset: offset + 2, chip: true }];
  return [
    { dx: st.nx * st.side, dy: st.ny * st.side, offset, chip: false },
    { dx: -st.nx * st.side, dy: -st.ny * st.side, offset, chip: false },
  ];
}

function overlaps(a: Box, b: Box) {
  return a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
}

function alignFor(dx: number, dy: number) {
  const ax = Math.abs(dx) < 0.3 ? -0.5 : dx > 0 ? 0 : -1;
  const ay = Math.abs(dy) < 0.3 ? -0.5 : dy > 0 ? 0 : -1;
  return { ax, ay };
}

export const MetroMap: React.FC<MetroMapProps> = ({
  stations,
  activeStationId,
  lineFilter,
  onSelectLine,
  onSelectStation,
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const trainRefs = React.useRef<(SVGGElement | null)[]>([]);
  const pulseRefs = React.useRef<Record<string, SVGCircleElement | null>>({});
  const labelRefs = React.useRef<Record<string, HTMLSpanElement | null>>({});
  const trains = React.useRef<(Train | null)[]>([]);

  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [reduced, setReduced] = React.useState(false);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [selectedMapNodeId, setSelectedMapNodeId] = React.useState<string | null>(null);
  const [labelLayout, setLabelLayout] = React.useState<LabelLayout>({});

  const stationById = React.useMemo(() => {
    const map: Record<string, StationState> = {};
    for (const s of stations) {
      map[s.id] = s;
    }
    return map;
  }, [stations]);

  const orientation: Orientation = size.w > 0 && size.w < PORTRAIT_BELOW ? "portrait" : "landscape";
  const view = VIEW[orientation];
  const scale = size.w ? size.w / view.w : 0.6;
  const ink = clamp(0.62 / scale, 1, 1.7);

  const geometry = React.useMemo(() => buildGeometry(orientation), [orientation]);

  const liveRef = React.useRef({ reduced, geometry });
  liveRef.current = { reduced, geometry };

  // Sync external activeStationId changes (e.g. clicking a recommendation card in the Action Rail)
  React.useEffect(() => {
    if (selectedMapNodeId) {
      const node = geometry.byId[selectedMapNodeId];
      if (node && node.station.dispatchId === activeStationId) {
        return;
      }
    }
    if (geometry.byId[activeStationId]) {
      setSelectedMapNodeId(activeStationId);
    }
  }, [activeStationId, geometry.byId, selectedMapNodeId]);

  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () =>
      setSize((old) =>
        old.w === stage.clientWidth && old.h === stage.clientHeight
          ? old
          : { w: stage.clientWidth, h: stage.clientHeight }
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const paintTrain = React.useCallback((n: number) => {
    const node = trainRefs.current[n];
    const train = trains.current[n];
    const line = liveRef.current.geometry.lines[n];
    if (!node || !train || !line) return;
    const p = pointAt(line.route, train.pos);
    node.setAttribute(
      "transform",
      `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${((p.angle * 180) / Math.PI).toFixed(2)})`
    );
  }, []);

  const arrive = React.useCallback((n: number, index: number) => {
    const st = liveRef.current.geometry.lines[n]?.stations[index];
    if (!st || liveRef.current.reduced) return;
    const pulseTargetId =
      st.station.pinAt === "shivajinagar"
        ? "shivajinagar"
        : st.station.pinAt === "civil-court"
        ? "civil-court"
        : st.id;
    const pulse = pulseRefs.current[pulseTargetId];
    pulse?.animate(
      [
        { transform: "scale(1)", opacity: 0.7 },
        { transform: "scale(2.8)", opacity: 0 },
      ],
      { duration: 900, easing: "cubic-bezier(.2,.7,.3,1)" }
    );
  }, []);

  React.useLayoutEffect(() => {
    trains.current = geometry.lines.map((line, n) =>
      firstTrain(
        n,
        line.stations.map((st) => st.distance),
        TRAIN_SPEED,
        liveRef.current.reduced
      )
    );
    geometry.lines.forEach((_, n) => paintTrain(n));
  }, [geometry, paintTrain]);

  React.useEffect(() => {
    const states = trains.current;
    if (reduced || TRAIN_SPEED <= 0) return;

    const stops = geometry.lines.map((line) => line.stations.map((st) => st.distance));
    let raf = 0;
    let last = 0;
    let visible = true;

    const frame = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      states.forEach((train, n) => {
        if (!train) return;
        advance(train, stops[n] ?? [], dt, TRAIN_SPEED, DWELL_MS / 1000, (index) =>
          arrive(n, index)
        );
        paintTrain(n);
      });
      if (visible && !document.hidden) {
        raf = requestAnimationFrame(frame);
      }
    };

    const start = () => {
      if (!raf && visible && !document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    const halt = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? halt() : start());
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
            if (visible) start();
            else halt();
          });

    if (observer && stageRef.current) observer.observe(stageRef.current);
    start();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      halt();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [geometry, reduced, paintTrain, arrive]);

  // Zero-overlap bounding-box label solver (excluding secondary interchange duplicates)
  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || !size.w || !size.h) return;
    let cancelled = false;

    const resolve = () => {
      if (cancelled) return;
      const kx = size.w / geometry.w;
      const ky = size.h / geometry.h;
      const dotR = Math.max(5, 9 * ink * kx) + 2;
      const half = (14 * ink * kx) / 2 + 1;
      const allStations = geometry.lines
        .flatMap((line) => line.stations)
        .filter((st) => !st.station.isSecondaryInterchange);

      const dots = allStations.map((st) => ({
        id: st.id,
        box: {
          l: st.x * kx - dotR,
          t: st.y * ky - dotR,
          r: st.x * kx + dotR,
          b: st.y * ky + dotR,
        },
      }));
      const paths = geometry.lines.map((line) =>
        line.route.points.map((point) => ({ x: point.x * kx, y: point.y * ky }))
      );

      const order = [...allStations].sort(
        (a, b) =>
          Number(Boolean(b.station.interchangeLines)) - Number(Boolean(a.station.interchangeLines)) ||
          Number(Boolean(b.station.isHub)) - Number(Boolean(a.station.isHub)) ||
          Number(b.terminus) - Number(a.terminus) ||
          a.line - b.line ||
          a.index - b.index
      );

      const placedBoxes: Box[] = [];
      const next: LabelLayout = {};

      for (const st of order) {
        const node = labelRefs.current[st.id];
        if (!node) continue;
        const w = node.offsetWidth;
        const h = node.offsetHeight;
        const spots = labelSpots(st, ink);

        const boxFor = (spot: LabelSpot, slide: number) => {
          const { ax, ay } = alignFor(spot.dx, spot.dy);
          const alongShift = slide * w * 0.38;
          const x0 = (st.x + spot.dx * spot.offset) * kx + ax * w - spot.dy * alongShift;
          const y = (st.y + spot.dy * spot.offset) * ky + ay * h + spot.dx * alongShift;
          const sx =
            ax === -0.5
              ? clamp(0, 4 - x0, size.w - 4 - (x0 + w)) - spot.dy * alongShift
              : -spot.dy * alongShift;
          const x = x0 + (sx + spot.dy * alongShift);
          return {
            box: { l: x - 2, t: y - 1, r: x + w + 2, b: y + h + 1 },
            sx,
            sy: spot.dx * alongShift,
          };
        };

        const tries = spots.flatMap((spot, i) =>
          spot.chip ? [{ i, slide: 0 }] : [0, 1, -1].map((slide) => ({ i, slide }))
        );
        tries.sort((a, b) => Math.abs(a.slide) - Math.abs(b.slide) || a.i - b.i);

        const free = (box: Box) =>
          box.l >= -12 &&
          box.r <= size.w + 12 &&
          box.t >= -26 &&
          box.b <= size.h + 26 &&
          !placedBoxes.some((other) => overlaps(box, other)) &&
          !dots.some((dot) => dot.id !== st.id && overlaps(box, dot.box)) &&
          paths.every(
            (path) =>
              polylineCover(path, {
                l: box.l - half,
                t: box.t - half,
                r: box.r + half,
                b: box.b + half,
              }) === 0
          );

        let pick: { i: number; box: Box; sx: number; sy: number } | null = null;
        for (const attempt of tries) {
          const spot = boxFor(spots[attempt.i]!, attempt.slide);
          if (free(spot.box)) {
            pick = { i: attempt.i, ...spot };
            break;
          }
        }
        if (!pick && (st.terminus || st.station.isHub || st.station.interchangeLines)) {
          pick = { i: 0, ...boxFor(spots[0]!, 0) };
        }
        if (pick) placedBoxes.push(pick.box);
        next[st.id] = pick
          ? { spot: pick.i, sx: Math.round(pick.sx), sy: Math.round(pick.sy) }
          : { spot: -1, sx: 0, sy: 0 };
      }

      setLabelLayout((old) => {
        const keys = Object.keys(next);
        const same =
          keys.length === Object.keys(old).length &&
          keys.every(
            (key) =>
              old[key]?.spot === next[key]?.spot &&
              old[key]?.sx === next[key]?.sx &&
              old[key]?.sy === next[key]?.sy
          );
        return same ? old : next;
      });
    };

    resolve();
    document.fonts?.ready.then(resolve).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [geometry, size.w, size.h, ink, stations, activeStationId]);

  const hoveredGeo = hoveredId ? geometry.byId[hoveredId] ?? null : null;

  // Dim other lines ONLY when a single-line filter pill is explicitly active
  const focusedLineId: LineId | null = lineFilter !== "all" ? lineFilter : null;

  const lineOrder = geometry.lines
    .map((line) => line.index)
    .sort((a, b) => Number(geometry.lines[a]?.lineId === focusedLineId) - Number(geometry.lines[b]?.lineId === focusedLineId));

  const kx = size.w ? size.w / geometry.w : 0;
  const ky = size.h ? size.h / geometry.h : 0;
  const labelSize = clamp(8.5 + 3.2 * scale, 10, 12.5);

  const interchangeGeos = React.useMemo(() => {
    return geometry.lines
      .flatMap((line) => line.stations)
      .filter((st) => Boolean(st.station.interchangeLines));
  }, [geometry]);

  return (
    <div
      data-slot="feeder-metro-map"
      className="relative w-full h-full min-h-[440px] lg:min-h-[calc(100vh-56px)] bg-[#F8F9FA] overflow-hidden flex flex-col justify-center select-none"
    >
      {/* Top-Left Line Filter Pills */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectLine("all")}
          className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${
            lineFilter === "all"
              ? "bg-[#202124] text-white border-[#202124] shadow-xs"
              : "bg-white text-[#5F6368] border-[#E0E3E7] hover:text-[#202124]"
          }`}
        >
          All Lines
        </button>
        {(["pink", "purple", "aqua"] as LineId[]).map((lid) => {
          const meta = METRO_LINES[lid];
          const selected = lineFilter === lid;
          return (
            <button
              key={lid}
              type="button"
              onClick={() => onSelectLine(lid)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${
                selected
                  ? "bg-white text-[#202124] border-[#1A73E8] shadow-xs"
                  : "bg-white/95 text-[#5F6368] border-[#E0E3E7] hover:text-[#202124]"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: meta.color }}
              />
              <span>{meta.name}</span>
            </button>
          );
        })}
      </div>

      {/* Responsive Octilinear Map Stage */}
      <div className="relative z-10 w-full px-3 sm:px-6 py-12">
        <div
          ref={stageRef}
          className="relative mx-auto w-full max-w-[1160px]"
          style={{ aspectRatio: `${view.w} / ${view.h}` }}
        >
          <svg
            aria-hidden="true"
            viewBox={`0 0 ${view.w} ${view.h}`}
            preserveAspectRatio="xMidYMid meet"
            className="absolute inset-0 size-full overflow-visible text-[#202124]"
          >
            <defs>
              <pattern id={`${uid}-grid`} width={40} height={40} patternUnits="userSpaceOnUse">
                <path d="M40 0H0V40" fill="none" stroke="currentColor" strokeWidth={1} />
              </pattern>
              <radialGradient id={`${uid}-fade`}>
                <stop offset="0.55" stopColor="currentColor" stopOpacity={1} />
                <stop offset="1" stopColor="currentColor" stopOpacity={0} />
              </radialGradient>
              <mask id={`${uid}-mask`} style={{ maskType: "alpha" }}>
                <rect width={view.w} height={view.h} fill={`url(#${uid}-fade)`} />
              </mask>
            </defs>

            {/* Subtle 40x40 radial-faded grid */}
            <rect
              width={view.w}
              height={view.h}
              fill={`url(#${uid}-grid)`}
              mask={`url(#${uid}-mask)`}
              opacity={0.07}
            />

            {/* Lines, Roundels, Regular Station Rings & Animated Trains */}
            {lineOrder.map((n) => {
              const line = geometry.lines[n]!;
              const dim = focusedLineId !== null && focusedLineId !== line.lineId;
              return (
                <g
                  key={n}
                  className={reduced ? undefined : "transition-opacity duration-200"}
                  style={{
                    color: line.color,
                    opacity: dim ? 0.25 : 1,
                  }}
                >
                  {/* Wide clickable track hit target */}
                  <path
                    d={line.route.d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={34 * ink}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectLine(line.lineId);
                    }}
                  />
                  <path
                    d={line.route.d}
                    fill="none"
                    stroke="#F8F9FA"
                    strokeWidth={22 * ink}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="pointer-events-none"
                  />
                  <path
                    d={line.route.d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={14 * ink}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectLine(line.lineId);
                    }}
                  />

                  {line.roundels.map((p, idx) => (
                    <g key={idx} transform={`translate(${round(p.x)} ${round(p.y)})`}>
                      <circle
                        r={15 * ink}
                        fill="#FFFFFF"
                        stroke="currentColor"
                        strokeWidth={3.2 * ink}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={14 * ink}
                        fontWeight={700}
                        fill="#202124"
                      >
                        {line.lineId === "pink" ? "3" : line.lineId === "purple" ? "1" : "2"}
                      </text>
                    </g>
                  ))}

                  {/* Non-interchange station nodes */}
                  {line.stations
                    .filter((st) => !st.station.interchangeLines && !st.station.isSecondaryInterchange)
                    .map((st) => {
                      const hubState = stationById[st.station.dispatchId];
                      const isHub = Boolean(st.station.isHub);
                      const sev: SeverityLevel =
                        isHub && hubState
                          ? hubState.feeder_bus.held_for_train
                            ? "optimal"
                            : hubState.surge_level
                          : "optimal";

                      const ringColor = isHub ? SEVERITY_META[sev].color : line.color;
                      const isSelected =
                        selectedMapNodeId === st.id ||
                        (!selectedMapNodeId && isHub && st.station.dispatchId === activeStationId);
                      const isHovered = hoveredId === st.id;
                      const on = isSelected || isHovered;
                      const isHighSurge = isHub && sev === "high";

                      return (
                        <g key={st.id} transform={`translate(${round(st.x)} ${round(st.y)})`}>
                          {isHighSurge && !reduced && !dim && (
                            <circle
                              r={13 * ink}
                              fill="#D93025"
                              opacity={0.28}
                              className="animate-ping"
                              style={{ transformBox: "fill-box", transformOrigin: "center" }}
                            />
                          )}

                          <circle
                            ref={(node) => {
                              pulseRefs.current[st.id] = node;
                            }}
                            r={9 * ink}
                            fill="none"
                            stroke={ringColor}
                            strokeWidth={3 * ink}
                            opacity={0}
                            style={{ transformBox: "fill-box", transformOrigin: "center" }}
                          />

                          <circle
                            r={(on ? 11.5 : isHub ? 9.5 : 8.5) * ink}
                            fill="#FFFFFF"
                            stroke={ringColor}
                            strokeWidth={(on ? 5 : isHub ? 3.5 : 2.5) * ink}
                          />
                        </g>
                      );
                    })}

                  {/* Sleek Rounded-Pill Train (40x15 with 3 window cutouts) */}
                  {line.stations.length > 0 && (
                    <g
                      ref={(node) => {
                        trainRefs.current[n] = node;
                      }}
                    >
                      <rect
                        x={-20 * ink}
                        y={-7.5 * ink}
                        width={40 * ink}
                        height={15 * ink}
                        rx={7.5 * ink}
                        fill={line.color}
                        stroke="#F8F9FA"
                        strokeWidth={3 * ink}
                        paintOrder="stroke"
                      />
                      {[-10, 0, 10].map((dx) => (
                        <rect
                          key={dx}
                          x={(dx - 3) * ink}
                          y={-2.6 * ink}
                          width={6 * ink}
                          height={5.2 * ink}
                          rx={1.6 * ink}
                          fill="#FFFFFF"
                        />
                      ))}
                    </g>
                  )}
                </g>
              );
            })}

            {/* Multi-Line Interchange Rings (Shivajinagar & Civil Court) rendered once on top */}
            {interchangeGeos.map((st) => {
              const linesAtStop = st.station.interchangeLines!;
              const dim = focusedLineId !== null && !linesAtStop.includes(focusedLineId);
              const isSelected =
                selectedMapNodeId === st.id ||
                (!selectedMapNodeId && st.station.dispatchId === activeStationId);
              const isHovered = hoveredId === st.id;
              const on = isSelected || isHovered;
              const rOuter = (on ? 13 : 11) * ink;
              const hubState = stationById[st.station.dispatchId];
              const sev: SeverityLevel =
                hubState?.feeder_bus.held_for_train ? "optimal" : hubState?.surge_level ?? "optimal";
              const count = linesAtStop.length;

              return (
                <g
                  key={`interchange-${st.id}`}
                  transform={`translate(${round(st.x)} ${round(st.y)})`}
                  className={reduced ? undefined : "transition-opacity duration-200"}
                  style={{ opacity: dim ? 0.25 : 1 }}
                >
                  <circle
                    ref={(node) => {
                      pulseRefs.current[st.id] = node;
                    }}
                    r={rOuter}
                    fill="none"
                    stroke={METRO_LINES[linesAtStop[0]!].color}
                    strokeWidth={3 * ink}
                    opacity={0}
                    style={{ transformBox: "fill-box", transformOrigin: "center" }}
                  />
                  {/* White backdrop */}
                  <circle r={rOuter + 2 * ink} fill="#FFFFFF" />
                  {/* Equal-arc multi-line interchange segments */}
                  {linesAtStop.map((lid, idx) => {
                    const a0 = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
                    const a1 = -Math.PI / 2 + ((idx + 1) * 2 * Math.PI) / count;
                    const x0 = Math.cos(a0) * rOuter;
                    const y0 = Math.sin(a0) * rOuter;
                    const x1 = Math.cos(a1) * rOuter;
                    const y1 = Math.sin(a1) * rOuter;
                    return (
                      <path
                        key={lid}
                        d={`M ${round(x0)} ${round(y0)} A ${round(rOuter)} ${round(rOuter)} 0 0 1 ${round(x1)} ${round(y1)}`}
                        fill="none"
                        stroke={METRO_LINES[lid].color}
                        strokeWidth={(on ? 5 : 4) * ink}
                        strokeLinecap="round"
                      />
                    );
                  })}
                  {/* Inner live status core */}
                  <circle
                    r={4.2 * ink}
                    fill={st.station.isHub ? SEVERITY_META[sev].color : "#FFFFFF"}
                    stroke="#FFFFFF"
                    strokeWidth={1.2 * ink}
                  />
                </g>
              );
            })}
          </svg>

          {/* HTML Overlay: Collision-Free Station Labels + Hit Targets (Single label for interchanges) */}
          {geometry.lines.map((line) => (
            <div key={line.index} className="pointer-events-none absolute inset-0">
              {line.stations
                .filter((st) => !st.station.isSecondaryInterchange)
                .map((st) => {
                  const layout = labelLayout[st.id];
                  const spots = labelSpots(st, ink);
                  const spot = spots[layout && layout.spot >= 0 ? layout.spot : 0] ?? spots[0]!;
                  const isHub = Boolean(st.station.isHub);
                  const hubState = stationById[st.station.dispatchId];
                  const sev: SeverityLevel =
                    isHub && hubState
                      ? hubState.feeder_bus.held_for_train
                        ? "optimal"
                        : hubState.surge_level
                      : "optimal";

                  const dim = st.station.interchangeLines
                    ? focusedLineId !== null && !st.station.interchangeLines.includes(focusedLineId)
                    : focusedLineId !== null && focusedLineId !== line.lineId;

                  const isSelected =
                    selectedMapNodeId === st.id ||
                    (!selectedMapNodeId && isHub && st.station.dispatchId === activeStationId);
                  const showSurgePill = isHub && hubState && (isSelected || sev === "high");
                  const hidden = layout?.spot === -1 && !isSelected && hoveredId !== st.id;
                  const { ax, ay } = alignFor(spot.dx, spot.dy);

                  return (
                    <React.Fragment key={st.id}>
                      <span
                        ref={(node) => {
                          labelRefs.current[st.id] = node;
                        }}
                        aria-hidden="true"
                        data-label={st.id}
                        className={`absolute flex flex-col w-max leading-tight ${
                          ax === -0.5
                            ? "items-center text-center"
                            : ax === 0
                            ? "items-start text-left"
                            : "items-end text-right"
                        } ${hidden ? "invisible" : ""}`}
                        style={{
                          left: `${((st.x + spot.dx * spot.offset) / view.w) * 100}%`,
                          top: `${((st.y + spot.dy * spot.offset) / view.h) * 100}%`,
                          transform: `translate(calc(${ax * 100}% + ${layout?.sx ?? 0}px), calc(${ay * 100}% + ${layout?.sy ?? 0}px))`,
                          fontSize: labelSize,
                          opacity: dim ? 0.25 : 1,
                          transition: reduced ? undefined : "opacity 200ms cubic-bezier(0.2, 0, 0, 1)",
                        }}
                      >
                        <span
                          className={`${
                            st.terminus || isSelected || isHub || st.station.interchangeLines
                              ? "font-semibold text-[#202124]"
                              : "font-medium text-[#5F6368]"
                          }`}
                        >
                          {spot.chip && (
                            <span
                              className="mr-1 inline-flex size-[1.45em] items-center justify-center rounded-full border-2 bg-white align-[-0.3em] text-[0.85em] font-bold text-[#202124]"
                              style={{ borderColor: line.color }}
                            >
                              {line.lineId === "pink" ? "3" : line.lineId === "purple" ? "1" : "2"}
                            </span>
                          )}
                          {st.station.title}
                        </span>

                        {showSurgePill && (
                          <span
                            className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white border text-[10px] font-semibold tabular-nums shadow-xs"
                            style={{
                              borderColor: `${SEVERITY_META[sev].color}66`,
                              color: SEVERITY_META[sev].color,
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: SEVERITY_META[sev].color }}
                            />
                            {hubState.baseline_exits} · {hubState.next_train_eta_min}m
                          </span>
                        )}
                      </span>

                      <button
                        type="button"
                        data-station={st.id}
                        aria-label={`${st.station.title}, ${line.name}`}
                        aria-current={isSelected ? "location" : undefined}
                        className="pointer-events-auto absolute size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#1A73E8]"
                        style={{
                          left: `${(st.x / view.w) * 100}%`,
                          top: `${(st.y / view.h) * 100}%`,
                          zIndex: isSelected || hoveredId === st.id ? 3 : 1,
                        }}
                        onPointerEnter={(e) => {
                          if (e.pointerType === "mouse") setHoveredId(st.id);
                        }}
                        onPointerLeave={(e) => {
                          if (e.pointerType === "mouse") {
                            setHoveredId((prev) => (prev === st.id ? null : prev));
                          }
                        }}
                        onFocus={() => setHoveredId(st.id)}
                        onBlur={() => setHoveredId((prev) => (prev === st.id ? null : prev))}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMapNodeId(st.id);
                          const targetLine: LineId =
                            st.station.interchangeLines &&
                            lineFilter !== "all" &&
                            st.station.interchangeLines.includes(lineFilter)
                              ? lineFilter
                              : st.station.interchangeLines?.[0] ?? st.station.lineId;
                          const targetDispatchId =
                            st.id === "civil-court" && targetLine === "aqua"
                              ? "pune-railway-station"
                              : st.station.dispatchId;
                          onSelectStation(targetDispatchId, targetLine);
                        }}
                      />
                    </React.Fragment>
                  );
                })}
            </div>
          ))}

          {/* Material 3 Hover Tooltip Card */}
          {size.w > 0 && hoveredGeo && (
            <HoverTooltipCard
              station={hoveredGeo}
              line={geometry.lines[hoveredGeo.line]!}
              hubState={stationById[hoveredGeo.station.dispatchId]}
              anchor={{ x: hoveredGeo.x * kx, y: hoveredGeo.y * ky }}
              ring={11.5 * ink * kx}
              center={{ x: size.w / 2, y: size.h / 2 }}
              avoid={(geometry.lines[hoveredGeo.line]?.route.points ?? []).map((p) => ({
                x: p.x * kx,
                y: p.y * ky,
              }))}
              stageRef={stageRef}
            />
          )}
        </div>
      </div>

      {/* Bottom-Left Status Legend */}
      <div className="absolute bottom-4 left-4 z-20 bg-white border border-[#E0E3E7] rounded-lg px-3.5 py-2 shadow-sm flex items-center gap-4">
        {(["high", "moderate", "optimal"] as SeverityLevel[]).map((lvl) => (
          <div key={lvl} className="flex items-center gap-1.5 text-[12px] font-medium text-[#5F6368]">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: SEVERITY_META[lvl].color }}
            />
            <span>{SEVERITY_META[lvl].label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface HoverTooltipCardProps {
  station: StationGeo;
  line: LineGeo;
  hubState?: StationState;
  anchor: Pt;
  ring: number;
  center: Pt;
  avoid: Pt[];
  stageRef: React.RefObject<HTMLDivElement | null>;
}

const HoverTooltipCard: React.FC<HoverTooltipCardProps> = ({
  station,
  line,
  hubState,
  anchor,
  ring,
  center,
  avoid,
  stageRef,
}) => {
  const outerRef = React.useRef<HTMLDivElement | null>(null);
  const bodyRef = React.useRef<HTMLDivElement | null>(null);
  const avoidRef = React.useRef(avoid);
  avoidRef.current = avoid;

  React.useLayoutEffect(() => {
    const node = outerRef.current;
    const body = bodyRef.current;
    const stage = stageRef.current;
    if (!node || !body || !stage) return;

    const w = body.offsetWidth;
    const h = body.offsetHeight;
    const spot = place(
      anchor,
      w,
      h,
      ring + 10,
      boundsFor(stage),
      anchor.y > center.y ? "above" : "below",
      anchor.x < center.x ? "right" : "left",
      avoidRef.current
    );

    node.style.left = `${spot.x}px`;
    node.style.top = `${spot.y}px`;
  }, [anchor.x, anchor.y, ring, center.x, center.y, stageRef, station.id]);

  const lineMeta = METRO_LINES[line.lineId];
  const sev: SeverityLevel =
    hubState?.feeder_bus.held_for_train ? "optimal" : hubState?.surge_level ?? "optimal";
  const sevMeta = SEVERITY_META[sev];
  const isInterchange = Boolean(station.station.interchangeLines);

  return (
    <div
      ref={outerRef}
      role="tooltip"
      className="pointer-events-none absolute left-0 top-0 z-30"
    >
      <div
        ref={bodyRef}
        className="bg-white rounded-xl border border-[#E0E3E7] shadow-md overflow-hidden"
        style={{ width: TOOLTIP_W }}
      >
        <div className="h-[3px] w-full" style={{ backgroundColor: lineMeta.color }} />
        <div className="p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-[14px] font-semibold text-[#202124] leading-snug">
              {station.station.title}
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${sevMeta.badgeBg} ${sevMeta.badgeText}`}
            >
              {sevMeta.label}
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
            {(station.station.interchangeLines ?? [line.lineId]).map((lid) => {
              const m = METRO_LINES[lid];
              return (
                <span
                  key={lid}
                  className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium ${m.pillBg} ${m.pillText}`}
                >
                  {m.name}
                </span>
              );
            })}
            {isInterchange && (
              <span className="px-2 py-0.5 rounded-full bg-[#F1F3F4] text-[10px] font-medium text-[#5F6368]">
                Interchange
              </span>
            )}
          </div>

          {hubState && (
            <div className="pt-2 border-t border-[#E0E3E7] grid grid-cols-2 gap-2 text-[12px]">
              <div>
                <p className="text-[11px] text-[#5F6368]">Next Train</p>
                <p className="font-semibold text-[#202124] tabular-nums">
                  {hubState.next_train_eta_min} min
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#5F6368]">Est. Exits</p>
                <p className="font-semibold text-[#202124] tabular-nums">
                  {hubState.baseline_exits}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
