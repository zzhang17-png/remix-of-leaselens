import { useRef, useState } from "react";
import type { Unit } from "@/lib/types";
import { Button, Disclaimer, Field, Input, Pill, Select } from "./ui";

interface Item {
  id: string;
  name: string;
  w: number; // feet
  h: number;
  x: number; // feet from plan origin
  y: number;
  rot: 0 | 90;
}

const PRESETS = [
  { name: "Queen bed", w: 5, h: 6.7 },
  { name: "Sofa", w: 6.5, h: 3 },
  { name: "Desk", w: 4, h: 2 },
  { name: "Dining table", w: 5, h: 3 },
  { name: "Dresser", w: 4, h: 1.6 },
];

// sample plan in feet
const PLAN_W = 26;
const PLAN_H = 20;
const DOOR = { x: 18, y: 19, w: 3, h: 1 };
const SCALE = 26; // px per foot at base width

export function LayoutSection({ unit }: { unit: Unit }) {
  const [items, setItems] = useState<Item[]>([]);
  const [mode, setMode] = useState<"sample" | "upload">("sample");
  const [upload, setUpload] = useState<string | null>(null);
  const [calibrated, setCalibrated] = useState(false);
  const [knownLength, setKnownLength] = useState("12");
  const [preset, setPreset] = useState("Queen bed");
  const [customW, setCustomW] = useState("");
  const [customH, setCustomH] = useState("");
  const windows = (Array.isArray(unit.windows) ? unit.windows : []).filter(
    (window) => window && typeof window.id === "string" &&
      ["north", "east", "south", "west"].includes(window.wall),
  );
  const [activeWindow, setActiveWindow] = useState(windows[0]?.id ?? "");
  const [dragId, setDragId] = useState<string | null>(null);
  const planRef = useRef<HTMLDivElement>(null);

  const win = windows.find((w) => w.id === activeWindow) ?? windows[0];

  const add = () => {
    const p = PRESETS.find((x) => x.name === preset);
    if (!p) return;
    const w = customW ? Number(customW) : p.w;
    const h = customH ? Number(customH) : p.h;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
    setItems((s) => [
      ...s,
      { id: Math.random().toString(36).slice(2, 8), name: p.name, w, h, x: 2, y: 2, rot: 0 },
    ]);
  };

  const dims = (i: Item) => (i.rot === 90 ? { w: i.h, h: i.w } : { w: i.w, h: i.h });

  const overlaps = (i: Item) =>
    items.some((o) => {
      if (o.id === i.id) return false;
      const a = dims(i);
      const b = dims(o);
      return i.x < o.x + b.w && i.x + a.w > o.x && i.y < o.y + b.h && i.y + a.h > o.y;
    });

  const blocksDoor = (i: Item) => {
    const a = dims(i);
    return (
      i.x < DOOR.x + DOOR.w + 1 &&
      i.x + a.w > DOOR.x - 1 &&
      i.y < DOOR.y + DOOR.h &&
      i.y + a.h > DOOR.y - 3
    );
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragId || !planRef.current) return;
    const rect = planRef.current.getBoundingClientRect();
    const fx = ((e.clientX - rect.left) / rect.width) * PLAN_W;
    const fy = ((e.clientY - rect.top) / rect.height) * PLAN_H;
    setItems((s) =>
      s.map((i) => {
        if (i.id !== dragId) return i;
        const a = dims(i);
        return {
          ...i,
          x: Math.max(0, Math.min(PLAN_W - a.w, fx - a.w / 2)),
          y: Math.max(0, Math.min(PLAN_H - a.h, fy - a.h / 2)),
        };
      }),
    );
  };

  return (
    <section className="space-y-5">
      <div className="surface p-4">
        <h3 className="font-semibold">Dimensioned plan</h3>
        <p className="text-sm text-muted-foreground">
          {unit.sqft == null ? "Square footage not specified" : `${unit.sqft} sq ft`} · approximately {PLAN_W} ft × {PLAN_H} ft overall (illustrative demo plan).
        </p>
        <svg viewBox="0 0 320 240" className="mt-3 w-full max-w-xl" role="img" aria-label="Dimensioned floor plan">
          <rect x="30" y="25" width="260" height="180" fill="var(--color-card)" stroke="var(--color-foreground)" strokeWidth="5" />
          <line x1="200" y1="25" x2="200" y2="140" stroke="var(--color-border)" strokeWidth="4" />
          <line x1="200" y1="140" x2="290" y2="140" stroke="var(--color-border)" strokeWidth="4" />
          <text x="70" y="120" fontSize="11" fill="var(--color-muted-foreground)">Living · 14 × 16 ft</text>
          <text x="210" y="80" fontSize="11" fill="var(--color-muted-foreground)">Bed · 11 × 12</text>
          <text x="212" y="180" fontSize="11" fill="var(--color-muted-foreground)">Kitchen</text>
          <line x1="30" y1="216" x2="290" y2="216" stroke="var(--color-muted-foreground)" strokeWidth="1" />
          <text x="150" y="230" fontSize="10" textAnchor="middle" fill="var(--color-muted-foreground)">26 ft</text>
          <line x1="18" y1="25" x2="18" y2="205" stroke="var(--color-muted-foreground)" strokeWidth="1" />
          <text x="14" y="120" fontSize="10" textAnchor="middle" fill="var(--color-muted-foreground)" transform="rotate(-90 14 120)">20 ft</text>
        </svg>
      </div>

      <div className="surface p-4">
        <h3 className="font-semibold">Illustrated room walkthrough</h3>
        <p className="text-sm text-muted-foreground">
          Click a room. These are drawn illustrations for the demo, not a scanned 3D tour.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {["Living", "Bedroom", "Kitchen"].map((room, idx) => (
            <RoomIllustration key={room} room={room} tone={idx} />
          ))}
        </div>
      </div>

      <div className="surface p-4">
        <h3 className="font-semibold">Window preview</h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {windows.map((w) => (
            <Button
              key={w.id}
              size="sm"
              variant={w.id === activeWindow ? "secondary" : "outline"}
              onClick={() => setActiveWindow(w.id)}
            >
              {w.label || "Window"}
            </Button>
          ))}
        </div>
        {win ? <>
        <div className="mt-3 overflow-hidden rounded-xl border border-border">
          <WindowView unit={unit} wall={win.wall} />
        </div>
        <p className="mt-2 text-sm">{win.view || "Window view information is not available for this unit."}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Pill tone="muted">Illustration</Pill>
          <Pill tone="muted">Not a photo or street imagery</Pill>
        </div>
        <div className="mt-2">
          <Disclaimer>
            Illustrative surroundings preview—not the actual view from this unit.
          </Disclaimer>
        </div>
        </> : <p className="mt-2 text-sm text-muted-foreground">Window information is not available for this unit.</p>}
      </div>

      <div className="surface p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold">Furniture fit</h3>
            <p className="text-sm text-muted-foreground">
              Approximate placement only. No automatic wall detection, no guaranteed fit.
            </p>
          </div>
          <Select value={mode} onChange={(e) => setMode(e.target.value as "sample" | "upload")} className="w-40">
            <option value="sample">Sample plan</option>
            <option value="upload">Upload a plan</option>
          </Select>
        </div>

        {mode === "upload" ? (
          <div className="mt-3 space-y-3 rounded-xl border border-border p-3">
            <Field label="Plan image">
              <input
                type="file"
                accept="image/*"
                className="text-sm"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => {
                    setUpload(String(r.result));
                    setCalibrated(false);
                  };
                  r.readAsDataURL(f);
                }}
              />
            </Field>
            <Field label="Known length in the image (feet)" hint="Calibration is required before placing furniture.">
              <Input value={knownLength} onChange={(e) => setKnownLength(e.target.value)} />
            </Field>
            <Button
              size="sm"
              disabled={!upload || !knownLength}
              onClick={() => setCalibrated(true)}
              variant={calibrated ? "secondary" : "primary"}
            >
              {calibrated ? "Calibrated" : "Calibrate"}
            </Button>
            {upload && !calibrated ? (
              <p className="text-sm text-concern">
                Uploaded plan is not calibrated yet, so furniture placement is disabled.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Furniture">
            <Select value={preset} onChange={(e) => setPreset(e.target.value)} className="w-44">
              {PRESETS.map((p) => (
                <option key={p.name}>{p.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Custom W (ft)">
            <Input className="w-24" value={customW} onChange={(e) => setCustomW(e.target.value)} placeholder="auto" />
          </Field>
          <Field label="Custom D (ft)">
            <Input className="w-24" value={customH} onChange={(e) => setCustomH(e.target.value)} placeholder="auto" />
          </Field>
          <Button size="sm" disabled={mode === "upload" && !calibrated} onClick={add}>
            Add to plan
          </Button>
          <Button size="sm" variant="outline" onClick={() => setItems([])}>
            Clear
          </Button>
        </div>

        <div
          ref={planRef}
          onPointerMove={onPointerMove}
          onPointerUp={() => setDragId(null)}
          onPointerLeave={() => setDragId(null)}
          className="relative mt-3 w-full touch-none overflow-hidden rounded-xl border-4 border-foreground bg-card"
          style={{ aspectRatio: `${PLAN_W} / ${PLAN_H}` }}
        >
          {mode === "upload" && upload ? (
            <img src={upload} alt="Uploaded plan" className="absolute inset-0 h-full w-full object-contain opacity-70" />
          ) : (
            <>
              <div className="absolute top-0 right-0 h-[58%] w-[31%] border-l-4 border-b-4 border-border" />
              <div
                className="absolute bg-secondary"
                style={{
                  left: `${(DOOR.x / PLAN_W) * 100}%`,
                  top: `${(DOOR.y / PLAN_H) * 100}%`,
                  width: `${(DOOR.w / PLAN_W) * 100}%`,
                  height: `${(DOOR.h / PLAN_H) * 100}%`,
                }}
                title="Entry door swing"
              />
            </>
          )}

          {items.map((i) => {
            const d = dims(i);
            const bad = mode === "sample" && (overlaps(i) || blocksDoor(i));
            return (
              <div
                key={i.id}
                onPointerDown={(e) => {
                  (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                  setDragId(i.id);
                }}
                className={`absolute grid cursor-grab place-items-center rounded-md border-2 text-[10px] font-medium select-none ${
                  bad ? "border-concern bg-concern/20 text-concern" : "border-primary bg-primary/15 text-primary"
                }`}
                style={{
                  left: `${(i.x / PLAN_W) * 100}%`,
                  top: `${(i.y / PLAN_H) * 100}%`,
                  width: `${(d.w / PLAN_W) * 100}%`,
                  height: `${(d.h / PLAN_H) * 100}%`,
                }}
              >
                <span className="pointer-events-none px-1 text-center">
                  {i.name}
                  <br />
                  {i.w}×{i.h} ft
                </span>
                <span className="absolute -top-2 -right-2 flex gap-1">
                  <button
                    aria-label={`Rotate ${i.name}`}
                    onClick={() =>
                      setItems((s) =>
                        s.map((x) => (x.id === i.id ? { ...x, rot: x.rot === 0 ? 90 : 0 } : x)),
                      )
                    }
                    className="grid h-5 w-5 place-items-center rounded-full border border-border bg-card text-[10px]"
                  >
                    ⟳
                  </button>
                  <button
                    aria-label={`Remove ${i.name}`}
                    onClick={() => setItems((s) => s.filter((x) => x.id !== i.id))}
                    className="grid h-5 w-5 place-items-center rounded-full border border-border bg-card text-[10px]"
                  >
                    ✕
                  </button>
                </span>
              </div>
            );
          })}
        </div>

        {mode === "sample" && items.some((i) => overlaps(i) || blocksDoor(i)) ? (
          <p className="mt-2 text-sm text-concern">
            Some pieces overlap or sit in the entry-door swing. Clearances here are approximate.
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            Drag pieces to place them. Aim for about 3 ft of walking clearance.
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground tnum">Scale: 1 ft ≈ {SCALE}px at full width.</p>
      </div>
    </section>
  );
}

function RoomIllustration({ room, tone }: { room: string; tone: number }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      onClick={() => setOpen((v) => !v)}
      className="overflow-hidden rounded-xl border border-border text-left"
      aria-expanded={open}
    >
      <svg viewBox="0 0 200 120" className="w-full bg-muted">
        <rect width="200" height="120" fill={tone === 1 ? "var(--color-secondary)" : "var(--color-muted)"} />
        <rect x="20" y="20" width="160" height="70" fill="var(--color-card)" stroke="var(--color-border)" strokeWidth="2" />
        <rect x="70" y="28" width="60" height="34" fill="var(--color-sun)" opacity="0.5" />
        <rect x="30" y="70" width="50" height="16" rx="3" fill="var(--color-primary)" opacity="0.35" />
        <rect x="120" y="66" width="46" height="22" rx="3" fill="var(--color-primary)" opacity="0.25" />
      </svg>
      <div className="p-2">
        <p className="text-sm font-medium">{room}</p>
        <p className="text-xs text-muted-foreground">
          {open ? "Illustrated demo view — furniture shown is not included." : "Tap to expand"}
        </p>
      </div>
    </button>
  );
}

function WindowView({ unit, wall }: { unit: Unit; wall: string }) {
  const high = unit.floor !== null && unit.floor >= 6;
  const blocked = unit.obstructed && wall === unit.orientation;
  return (
    <svg viewBox="0 0 400 200" className="w-full" role="img" aria-label="Illustrative window view">
      <rect width="400" height="200" fill={high ? "var(--color-sun)" : "var(--color-secondary)"} opacity="0.25" />
      {blocked ? (
        <rect x="40" y="10" width="320" height="180" fill="var(--color-muted-foreground)" opacity="0.55" />
      ) : (
        <>
          <rect x="30" y="110" width="70" height="90" fill="var(--color-muted-foreground)" opacity="0.35" />
          <rect x="120" y="80" width="90" height="120" fill="var(--color-muted-foreground)" opacity="0.28" />
          <rect x="230" y="130" width="60" height="70" fill="var(--color-muted-foreground)" opacity="0.4" />
          <rect x="310" y="100" width="70" height="100" fill="var(--color-muted-foreground)" opacity="0.3" />
        </>
      )}
      <rect x="0" y="0" width="400" height="200" fill="none" stroke="var(--color-foreground)" strokeWidth="14" />
      <line x1="200" y1="0" x2="200" y2="200" stroke="var(--color-foreground)" strokeWidth="8" />
      <text x="16" y="192" fontSize="11" fill="var(--color-foreground)">
        Floor {unit.floor} · {wall} facing{blocked ? " · view largely blocked" : ""}
      </text>
    </svg>
  );
}
