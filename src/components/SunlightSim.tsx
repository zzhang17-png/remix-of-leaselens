import { useMemo, useState } from "react";
import {
  ILLUSTRATIVE_NOTICE,
  illustrativeScenario,
  illustrativeUnit,
  type IllustrativeAssumptions,
} from "@/lib/sun-illustrative";
import { useStore } from "@/lib/store";
import {
  SUN_DISCLAIMER,
  computeSun,
  describeSun,
  formatTime,
  missingSunlightFacts,
  scenarioFromUnit,
  seasonInfo,
} from "@/lib/sun";
import type { Orientation, SunScenario, Unit } from "@/lib/types";
import { Button, Disclaimer, Field, Input, Pill, Select, Textarea, Toggle } from "./ui";
import { Dialog } from "./Shell";
import { cn } from "@/lib/utils";

const PRESETS = [
  { label: "Morning", time: 8 },
  { label: "Noon", time: 12 },
  { label: "Afternoon", time: 15.5 },
  { label: "Evening", time: 19 },
];

const ORIENTATIONS: Orientation[] = ["north", "east", "south", "west"];

/** window geometry on the plan, by wall */
const windowGeom: Record<Orientation, { x1: number; y1: number; x2: number; y2: number }> = {
  north: { x1: 70, y1: 20, x2: 150, y2: 20 },
  east: { x1: 380, y1: 70, x2: 380, y2: 150 },
  south: { x1: 130, y1: 280, x2: 230, y2: 280 },
  west: { x1: 20, y1: 110, x2: 20, y2: 200 },
};

function lightPolygon(wall: Orientation, drift: number, depth: number): string {
  const g = windowGeom[wall];
  const reach = 60 + depth * 190;
  const shift = drift * 110;
  if (wall === "north")
    return `${g.x1},${g.y1} ${g.x2},${g.y2} ${g.x2 + shift + 30},${g.y1 + reach} ${g.x1 + shift - 30},${g.y1 + reach}`;
  if (wall === "south")
    return `${g.x1},${g.y1} ${g.x2},${g.y2} ${g.x2 + shift + 30},${g.y1 - reach} ${g.x1 + shift - 30},${g.y1 - reach}`;
  if (wall === "east")
    return `${g.x1},${g.y1} ${g.x2},${g.y2} ${g.x1 - reach},${g.y2 + shift + 30} ${g.x1 - reach},${g.y1 + shift - 30}`;
  return `${g.x1},${g.y1} ${g.x2},${g.y2} ${g.x1 + reach},${g.y2 + shift + 30} ${g.x1 + reach},${g.y1 + shift - 30}`;
}

export function SunlightSim({ unit }: { unit: Unit }) {
  const { setScenario } = useStore();
  const listingBase = scenarioFromUnit(unit);
  const [assumptions, setAssumptions] = useState<IllustrativeAssumptions | null>(null);

  // Verified listing facts: the simulation runs on them, exactly as before.
  if (listingBase) return <SunlightSimulation unit={unit} base={listingBase} />;

  if (!assumptions) {
    return (
      <SunlightUnavailable
        unit={unit}
        onRun={(a) => {
          const scenario = illustrativeScenario(unit, a);
          if (scenario) setScenario(unit.id, scenario);
          setAssumptions(a);
        }}
      />
    );
  }

  const ill = illustrativeUnit(unit, assumptions);
  const base = scenarioFromUnit(ill);
  if (!base) return <SunlightUnavailable unit={unit} onRun={setAssumptions} />;
  return (
    <div className="space-y-4">
      <IllustrativeNotice unit={unit} a={assumptions} onChange={() => setAssumptions(null)} />
      <SunlightSimulation
        key={`${assumptions.orientation}-${assumptions.obstructed}-${assumptions.assumedFloor ?? "listing"}`}
        unit={ill}
        base={base}
        illustrative
      />
    </div>
  );
}

function SunlightUnavailable({
  unit,
  onRun,
}: {
  unit: Unit;
  onRun: (a: IllustrativeAssumptions) => void;
}) {
  const missing = missingSunlightFacts(unit);
  return (
    <section className="surface p-4 text-sm text-muted-foreground" aria-label="Sunlight not measured">
      <h3 className="font-semibold text-foreground">Sunlight simulation unavailable</h3>
      <p className="mt-1">
        This simulation needs listing facts that the official site does not publish for this unit. No light estimate is shown
        and nothing has been assumed.
      </p>
      {missing.length ? (
        <>
          <p className="mt-3 font-medium text-foreground">Missing from the official listing:</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </>
      ) : null}
      <IllustrativeForm unit={unit} onRun={onRun} />
    </section>
  );
}

function IllustrativeForm({ unit, onRun }: { unit: Unit; onRun: (a: IllustrativeAssumptions) => void }) {
  const [wall, setWall] = useState<Orientation | "">("");
  const [obstruction, setObstruction] = useState<"" | "none" | "blocked">("");
  const [floorText, setFloorText] = useState("");
  const needsFloor = unit.floor === null;
  const floorNumber = Number(floorText);
  const floorOk = !needsFloor || (Number.isInteger(floorNumber) && floorNumber >= 1 && floorNumber <= 80);
  const ready = wall !== "" && obstruction !== "" && floorOk;

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-border p-3 text-foreground">
      <p className="font-semibold">Try an Illustrative Simulation</p>
      <p className="text-xs text-muted-foreground">
        Your answers are assumptions for this illustration only. They are not added to the listing and are not verified facts.
      </p>
      {needsFloor ? (
        <Field label="Floor (your assumption)">
          <Input
            type="number"
            min={1}
            max={80}
            value={floorText}
            onChange={(e) => setFloorText(e.target.value)}
            aria-label="Assumed floor"
          />
        </Field>
      ) : (
        <p className="text-sm">Floor {unit.floor} <span className="text-muted-foreground">(from listing)</span></p>
      )}
      <Field label="Which way do the main windows face? (assumed)">
        <Select value={wall} onChange={(e) => setWall(e.target.value as Orientation | "")}>
          <option value="">Choose a direction</option>
          <option value="north">North</option>
          <option value="east">East</option>
          <option value="south">South</option>
          <option value="west">West</option>
        </Select>
      </Field>
      <Field label="Does a nearby building block low sun? (assumed)">
        <Select value={obstruction} onChange={(e) => setObstruction(e.target.value as "" | "none" | "blocked")}>
          <option value="">Choose one</option>
          <option value="none">No</option>
          <option value="blocked">Yes</option>
        </Select>
      </Field>
      <Button
        size="sm"
        disabled={!ready}
        onClick={() =>
          onRun({
            orientation: wall as Orientation,
            obstructed: obstruction === "blocked",
            assumedFloor: needsFloor ? floorNumber : null,
          })
        }
      >
        Try an Illustrative Simulation
      </Button>
    </div>
  );
}

function IllustrativeNotice({
  unit,
  a,
  onChange,
}: {
  unit: Unit;
  a: IllustrativeAssumptions;
  onChange: () => void;
}) {
  return (
    <section role="note" aria-label="Illustrative simulation notice" className="rounded-xl bg-muted p-4 text-sm">
      <p className="font-semibold text-foreground">{ILLUSTRATIVE_NOTICE}</p>
      <p className="mt-2 text-muted-foreground">Inputs used (only the floor can come from the listing):</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        <li>
          Floor {unit.floor !== null ? `${unit.floor} (from listing)` : `${a.assumedFloor} (assumed by you)`}
        </li>
        <li>Windows face {a.orientation} (assumed by you)</li>
        <li>Nearby building blocks low sun: {a.obstructed ? "yes" : "no"} (assumed by you)</li>
        <li>Window layout: one main window (assumed)</li>
      </ul>
      <Button variant="outline" size="sm" className="mt-3" onClick={onChange}>
        Change assumptions
      </Button>
    </section>
  );
}

function SunlightSimulation({
  unit,
  base,
  illustrative = false,
}: {
  unit: Unit;
  base: SunScenario;
  illustrative?: boolean;
}) {
  const { state, setScenario, useScenarioInCompare, addObservation, removeObservation, addConcern } =
    useStore();
  const scenario = state.sunScenarios[unit.id] ?? base;
  const [editing, setEditing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [concernOpen, setConcernOpen] = useState(false);

  const observations = state.observations.filter((o) => o.unitId === unit.id);

  const set = (patch: Partial<SunScenario>) => {
    const next = { ...scenario, ...patch };
    next.custom =
      next.season !== base.season ||
      next.orientation !== base.orientation ||
      next.floor !== base.floor ||
      next.obstructed !== base.obstructed ||
      next.windowsOpenIds.length !== base.windowsOpenIds.length;
    setScenario(unit.id, next);
  };

  const season = seasonInfo[scenario.season];
  const activeWindows = unit.windows.filter((w) => scenario.windowsOpenIds.includes(w.id));

  const lights = activeWindows.map((w) => {
    const wall: Orientation = w.wall === unit.orientation ? scenario.orientation : w.wall;
    const sun = computeSun(scenario, wall);
    return { window: w, wall, sun };
  });

  const best = lights.reduce<(typeof lights)[number] | null>(
    (acc, l) => (!acc || l.sun.intensity > acc.sun.intensity ? l : acc),
    null,
  );

  return (
    <section className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="surface overflow-hidden">
          <div className="relative bg-muted">
            <svg viewBox="0 0 400 300" className="w-full" role="img" aria-label="Floor plan with estimated sunlight">
              <defs>
                <clipPath id="interior">
                  <rect x="20" y="20" width="360" height="260" />
                </clipPath>
                <radialGradient id="sunGrad">
                  <stop offset="0%" stopColor="var(--color-sun)" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="var(--color-sun)" stopOpacity="0.25" />
                </radialGradient>
              </defs>

              <rect x="20" y="20" width="360" height="260" fill="var(--color-card)" />

              <g clipPath="url(#interior)">
                {lights.map(({ window: w, wall, sun }) =>
                  sun.intensity > 0.02 ? (
                    <polygon
                      key={w.id}
                      points={lightPolygon(wall, sun.drift, sun.depth)}
                      fill="url(#sunGrad)"
                      opacity={Math.min(0.95, 0.25 + sun.intensity * 0.75)}
                      style={{ transition: "all 220ms ease" }}
                    />
                  ) : null,
                )}
              </g>

              {/* interior walls */}
              <line x1="240" y1="20" x2="240" y2="165" stroke="var(--color-border)" strokeWidth="6" />
              <line x1="240" y1="205" x2="240" y2="280" stroke="var(--color-border)" strokeWidth="6" />
              <line x1="240" y1="205" x2="380" y2="205" stroke="var(--color-border)" strokeWidth="6" />

              {/* exterior walls */}
              <rect
                x="20"
                y="20"
                width="360"
                height="260"
                fill="none"
                stroke="var(--color-foreground)"
                strokeWidth="7"
              />

              {/* windows */}
              {(["north", "east", "south", "west"] as Orientation[]).map((wall) => {
                const active = lights.some((l) => l.wall === wall);
                const g = windowGeom[wall];
                return (
                  <line
                    key={wall}
                    x1={g.x1}
                    y1={g.y1}
                    x2={g.x2}
                    y2={g.y2}
                    stroke={active ? "var(--color-sun)" : "var(--color-muted-foreground)"}
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                );
              })}

              {/* door */}
              <path d="M300 280 a28 28 0 0 0 -28 -28" fill="none" stroke="var(--color-muted-foreground)" strokeWidth="2" />
              <line x1="272" y1="280" x2="300" y2="280" stroke="var(--color-card)" strokeWidth="7" />

              <text x="60" y="120" fontSize="13" fill="var(--color-muted-foreground)">Living</text>
              <text x="278" y="80" fontSize="13" fill="var(--color-muted-foreground)">Bedroom</text>
              <text x="276" y="245" fontSize="13" fill="var(--color-muted-foreground)">Kitchen</text>
              <text x="44" y="272" fontSize="10" fill="var(--color-muted-foreground)">Door</text>

              {/* compass */}
              <g transform="translate(355,45)">
                <circle r="16" fill="var(--color-card)" stroke="var(--color-border)" />
                <path d="M0 -11 L4 2 L0 -1 L-4 2 Z" fill="var(--color-foreground)" />
                <text y="14" fontSize="8" textAnchor="middle" fill="var(--color-muted-foreground)">N</text>
              </g>

              {scenario.obstructed ? (
                <g>
                  <rect x="130" y="286" width="150" height="12" fill="var(--color-muted-foreground)" opacity="0.5" />
                  <text x="132" y="296" fontSize="9" fill="var(--color-card)">
                    Nearby building
                  </text>
                </g>
              ) : null}
            </svg>
          </div>
          <div className="space-y-2 border-t border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone="sun">{formatTime(scenario.time)}</Pill>
              <Pill tone="muted">{season.label}</Pill>
              <Pill tone="muted">Floor {scenario.floor}</Pill>
              <Pill tone="muted">{scenario.orientation} facing</Pill>
              {illustrative ? (
                <Pill tone="concern">Illustrative · assumed inputs</Pill>
              ) : scenario.custom ? (
                <Pill tone="concern">Custom scenario</Pill>
              ) : (
                <Pill tone="sage">Listing defaults</Pill>
              )}
            </div>
            <p className="text-sm">
              {best ? describeSun(best.sun) : "No windows selected"}
              {best && best.sun.intensity > 0.05 ? ` — strongest at ${best.window.label}` : ""}
            </p>
            <Disclaimer>{SUN_DISCLAIMER}</Disclaimer>
          </div>
        </div>

        <div className="surface space-y-4 p-4">
          <div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <label htmlFor="time" className="text-sm font-medium">
                Time of day
              </label>
              <span className="text-sm text-muted-foreground tnum">{formatTime(scenario.time)}</span>
            </div>
            <input
              id="time"
              type="range"
              min={5}
              max={21}
              step={0.25}
              value={scenario.time}
              onChange={(e) => set({ time: Number(e.target.value) })}
              className="mt-2 w-full accent-[var(--color-primary)]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  size="sm"
                  variant={Math.abs(scenario.time - p.time) < 0.3 ? "secondary" : "outline"}
                  onClick={() => set({ time: p.time })}
                >
                  {p.label}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground tnum">
              Scenario sunrise {formatTime(season.sunrise)} · sunset {formatTime(season.sunset)}
            </p>
          </div>

          <Field label="Season">
            <Select
              value={scenario.season}
              onChange={(e) => set({ season: e.target.value as SunScenario["season"] })}
            >
              {Object.entries(seasonInfo).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </Field>

          <div className="space-y-2">
            <p className="text-sm font-medium">Windows</p>
            {unit.windows.map((w) => (
              <Toggle
                key={w.id}
                label={w.label}
                checked={scenario.windowsOpenIds.includes(w.id)}
                onChange={(v) =>
                  set({
                    windowsOpenIds: v
                      ? [...scenario.windowsOpenIds, w.id]
                      : scenario.windowsOpenIds.filter((x) => x !== w.id),
                  })
                }
              />
            ))}
          </div>

          <div className="rounded-xl border border-border p-3">
            <button
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editing}
              className="flex w-full items-center justify-between text-sm font-medium"
            >
              Edit Assumptions
              <span className="text-muted-foreground">{editing ? "−" : "+"}</span>
            </button>
            {editing ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs text-muted-foreground">
                  {illustrative
                    ? "These are your assumptions for this illustration. Changing them does not change the listing."
                    : <>Hypothetical changes. The listing says floor {unit.floor}, {unit.orientation}{" "}
                      facing{unit.obstructed ? ", with a nearby building opposite" : ", no recorded obstruction"}.</>}
                </p>
                <Field label="Orientation">
                  <Select
                    value={scenario.orientation}
                    onChange={(e) => set({ orientation: e.target.value as Orientation })}
                  >
                    {ORIENTATIONS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={`Floor (${scenario.floor})`}>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={scenario.floor}
                    onChange={(e) => set({ floor: Number(e.target.value) })}
                    className="w-full accent-[var(--color-primary)]"
                  />
                </Field>
                <Toggle
                  label="Nearby building obstruction"
                  checked={scenario.obstructed}
                  onChange={(v) => set({ obstructed: v })}
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setScenario(unit.id, base)}>
              {illustrative ? "Reset to my assumptions" : "Reset to listing"}
            </Button>
            {illustrative ? null : (
              <Button
                size="sm"
                variant="secondary"
                disabled={!scenario.custom}
                onClick={() => useScenarioInCompare(unit.id)}
              >
                Use This Scenario in Compare
              </Button>
            )}
            <Button size="sm" variant="danger" onClick={() => setConcernOpen(true)}>
              Save a Concern
            </Button>
          </div>

          <div className="rounded-xl bg-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Assumptions and missing inputs</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>Simplified deterministic sun path for Downtown Los Angeles latitude.</li>
              <li>Window sizes are illustrative; glass type and shading are unknown.</li>
              <li>
                {unit.obstructed
                  ? "Opposite building height is estimated, not surveyed."
                  : "No obstruction survey has been done for this unit."}
              </li>
              <li>Interior partitions and reflected light are not modeled.</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="surface p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold">Actual light observations</h3>
            <p className="text-sm text-muted-foreground">
              Simulated conditions and what you saw on a visit are kept separate. One visit does not
              establish year-round light.
            </p>
          </div>
          <Button size="sm" onClick={() => setRecording(true)}>
            Record Actual Light
          </Button>
        </div>

        {observations.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No observations recorded for this unit yet.</p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {observations.map((o) => (
              <li key={o.id} className="rounded-xl border border-border p-3 text-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <p className="min-w-0 font-medium">
                    {o.date} · {o.time}
                  </p>
                  <Pill tone="sun">Your observation</Pill>
                </div>
                <p className="mt-1 text-muted-foreground">
                  {o.room} · {o.level} · {o.weather}
                  {o.glare ? " · glare" : ""}
                </p>
                {o.obstructions ? <p className="mt-1">Obstructions: {o.obstructions}</p> : null}
                {o.notes ? <p className="mt-1">{o.notes}</p> : null}
                {o.photo ? (
                  <img src={o.photo} alt="Observation" className="mt-2 max-h-40 rounded-lg object-cover" />
                ) : null}
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="danger" onClick={() => removeObservation(o.id)}>
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {recording ? (
        <RecordLightDialog
          unit={unit}
          onClose={() => setRecording(false)}
          onSave={(o) => {
            addObservation({ ...o, unitId: unit.id });
            setRecording(false);
          }}
        />
      ) : null}

      {concernOpen ? (
        <ConcernDialog
          title="Save a light concern"
          onClose={() => setConcernOpen(false)}
          onSave={(text) => {
            addConcern({
              unitId: unit.id,
              topic: "light",
              text,
              resolved: false,
              sourceRef: "Sunlight section",
            });
            setConcernOpen(false);
          }}
        />
      ) : null}
    </section>
  );
}

export function ConcernDialog({
  title,
  onClose,
  onSave,
}: {
  title: string;
  onClose: () => void;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <Dialog title={title} onClose={onClose}>
      <Field label="What do you want to confirm?">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={!text.trim()} onClick={() => onSave(text.trim())}>
          Save concern
        </Button>
      </div>
    </Dialog>
  );
}

function RecordLightDialog({
  unit,
  onClose,
  onSave,
}: {
  unit: Unit;
  onClose: () => void;
  onSave: (o: {
    date: string;
    time: string;
    weather: string;
    room: string;
    level: "Direct light" | "Indirect light" | "Little light";
    glare: boolean;
    obstructions: string;
    notes: string;
    photo?: string | undefined;
  }) => void;
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("14:00");
  const [weather, setWeather] = useState("Clear");
  const [room, setRoom] = useState(unit.windows[0]?.label ?? "Living room");
  const [level, setLevel] = useState<"Direct light" | "Indirect light" | "Little light">(
    "Direct light",
  );
  const [glare, setGlare] = useState(false);
  const [obstructions, setObstructions] = useState("");
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState<string | undefined>();

  return (
    <Dialog title={`Record actual light — ${unit.building} ${unit.unit}`} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Time">
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Weather">
            <Select value={weather} onChange={(e) => setWeather(e.target.value)}>
              <option>Clear</option>
              <option>Partly cloudy</option>
              <option>Overcast</option>
              <option>Hazy</option>
            </Select>
          </Field>
          <Field label="Room or window">
            <Select value={room} onChange={(e) => setRoom(e.target.value)}>
              {unit.windows.map((w) => (
                <option key={w.id}>{w.label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Light level">
          <Select
            value={level}
            onChange={(e) => setLevel(e.target.value as typeof level)}
          >
            <option>Direct light</option>
            <option>Indirect light</option>
            <option>Little light</option>
          </Select>
        </Field>
        <Toggle label="Noticeable glare" checked={glare} onChange={setGlare} />
        <Field label="Obstructions seen">
          <Input value={obstructions} onChange={(e) => setObstructions(e.target.value)} />
        </Field>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Field label="Photo" hint="Stored in this browser only; large photos may not fit.">
          <input
            type="file"
            accept="image/*"
            className="text-sm"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setPhoto(String(reader.result));
              reader.readAsDataURL(file);
            }}
          />
        </Field>
        {photo ? <img src={photo} alt="Preview" className={cn("max-h-40 rounded-lg")} /> : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() =>
              onSave({ date, time, weather, room, level, glare, obstructions, notes, photo })
            }
          >
            Save observation
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
