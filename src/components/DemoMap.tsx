import { useState } from "react";
import { units } from "@/lib/data";
import type { Poi, Unit } from "@/lib/types";
import { Link } from "@tanstack/react-router";
import { Button, Pill } from "./ui";
import { cn } from "@/lib/utils";

const LAYERS = [
  { key: "transit", label: "Transit" },
  { key: "grocery", label: "Groceries" },
  { key: "convenience", label: "Convenience" },
  { key: "school", label: "Schools" },
  { key: "construction", label: "Construction" },
] as const;

type LayerKey = (typeof LAYERS)[number]["key"];

const poiPositions: Record<string, { x: number; y: number }> = {
  jp1: { x: 27, y: 30 }, jp2: { x: 39, y: 31 }, jp3: { x: 30, y: 45 }, jp4: { x: 22, y: 50 },
  sp1: { x: 70, y: 55 }, sp2: { x: 56, y: 53 }, sp3: { x: 66, y: 66 }, sp4: { x: 75, y: 68 },
  op1: { x: 52, y: 86 }, op2: { x: 40, y: 84 }, op3: { x: 49, y: 72 }, op4: { x: 41, y: 71 },
};

const poiColor: Record<LayerKey, string> = {
  transit: "var(--color-primary)",
  grocery: "var(--color-sun-foreground)",
  convenience: "var(--color-muted-foreground)",
  school: "var(--color-primary)",
  construction: "var(--color-concern)",
};

export function DemoMap({
  visible,
  selectedId,
  onSelect,
}: {
  visible: Unit[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [layers, setLayers] = useState<LayerKey[]>(["transit", "grocery"]);
  const [openPoi, setOpenPoi] = useState<Poi | null>(null);

  const pois = units
    .flatMap((u) => u.pois)
    .filter((p) => layers.includes(p.kind) && poiPositions[p.id]);

  return (
    <div className="surface overflow-hidden">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border p-3">
        {LAYERS.map((l) => {
          const on = layers.includes(l.key);
          return (
            <button
              key={l.key}
              aria-pressed={on}
              onClick={() =>
                setLayers((s) => (on ? s.filter((k) => k !== l.key) : [...s, l.key]))
              }
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                on
                  ? "border-transparent bg-secondary text-secondary-foreground"
                  : "border-border bg-card text-muted-foreground",
              )}
            >
              {l.label}
            </button>
          );
        })}
      </div>

      <div className="relative aspect-[4/5] w-full bg-muted sm:aspect-[4/3]">
        <svg viewBox="0 0 100 100" className="h-full w-full" role="img" aria-label="Illustrative demo map of Downtown Los Angeles">
          <rect width="100" height="100" fill="var(--color-secondary)" opacity="0.35" />
          {[18, 34, 50, 66, 82].map((y) => (
            <line key={`h${y}`} x1="0" y1={y} x2="100" y2={y} stroke="var(--color-border)" strokeWidth="2.2" />
          ))}
          {[20, 40, 60, 80].map((x) => (
            <line key={`v${x}`} x1={x} y1="0" x2={x} y2="100" stroke="var(--color-border)" strokeWidth="2.2" />
          ))}
          <path d="M0 96 L100 70" stroke="var(--color-border)" strokeWidth="4" />
          <text x="3" y="7" fontSize="3" fill="var(--color-muted-foreground)">
            Illustrative map — approximate demo locations
          </text>
        </svg>

        {pois.map((p) => {
          const pos = poiPositions[p.id];
          if (!pos) return null;
          return (
            <button
              key={p.id}
              onClick={() => setOpenPoi(openPoi?.id === p.id ? null : p)}
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, backgroundColor: poiColor[p.kind] }}
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card"
              aria-label={`${p.name}, ${p.kind}`}
            />
          );
        })}

        {visible.map((u, index) => {
          const active = u.id === selectedId;
          return (
            <Button
              key={u.id}
              onClick={() => onSelect(u.id)}
              title={u.building}
              aria-label={`Select ${u.building}`}
              style={{ left: `${u.mapX}%`, top: `${u.mapY}%` }}
              className={cn(
                "absolute size-9 min-h-9 -translate-x-1/2 -translate-y-1/2 rounded-full border p-0 text-xs font-semibold transition-all",
                active
                  ? "z-10 scale-105 border-transparent bg-primary text-primary-foreground shadow-[var(--shadow-float)]"
                  : "border-border bg-card text-foreground shadow-[var(--shadow-card)]",
              )}
            >
              {index + 1}
            </Button>
          );
        })}

        {selectedId && visible.some(u => u.id === selectedId) && !openPoi && <div className="absolute inset-x-3 bottom-3 rounded-lg border border-border bg-card p-3">{visible.filter(u => u.id === selectedId).map(u => <Link key={u.id} to="/unit/$unitId" params={{unitId: u.id}} className="block text-sm font-semibold text-primary">{u.building} · View Details →<span className="mt-1 block text-xs font-normal text-muted-foreground">{u.neighborhood} · Approximate demo location</span></Link>)}</div>}
        {openPoi ? (
          <div className="absolute inset-x-3 bottom-3 rounded-xl border border-border bg-card p-3 text-sm shadow-[var(--shadow-float)]">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <p className="min-w-0 font-medium">{openPoi.name}</p>
              <button onClick={() => setOpenPoi(null)} aria-label="Close" className="text-muted-foreground">
                ✕
              </button>
            </div>
            <p className="mt-1 text-muted-foreground">
              About {openPoi.distanceMi} mi · {openPoi.detail}
            </p>
            {openPoi.status ? (
              <p className="mt-1 text-concern">Status: {openPoi.status}</p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Pill tone="muted">{openPoi.source}</Pill>
              <span className="text-xs text-muted-foreground">as of {openPoi.date}</span>
            </div>
          </div>
        ) : null}
      </div>
      <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
        Neighborhood details are shown per place and date. No single safety score is provided.
      </p>
    </div>
  );
}
