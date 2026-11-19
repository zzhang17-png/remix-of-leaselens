import { createFileRoute, Link } from "@tanstack/react-router";
import { SafeImage } from "@/components/SafeImage";
import { Heart, Mail } from "lucide-react";
import { units, REAL_DATA_ENABLED } from "@/lib/data";
import { groupUnitsByBuilding } from "@/lib/real-data/grouping";
import { moneyOrNA } from "@/lib/cost";
import { useStore } from "@/lib/store";
import { Button, Pill, SourceTag } from "@/components/ui";
import type { Unit } from "@/lib/types";
import { coverImageFor } from "@/lib/real-data/cover-images";
import { furnitureStatus } from '@/lib/furniture-status';

export const Route = createFileRoute("/apartments/$buildingId")({
  head: ({ params }) => {
    const building = units.find((unit) => unit.buildingId === params.buildingId)?.building ?? "Building not found";
    const title = `${building} — Lease Lens`;
    const description = `View ${building} building details and listed apartments on Lease Lens.`;
    return { meta: [
      { title }, { name: "description", content: description },
      { property: "og:title", content: title }, { property: "og:description", content: description },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: BuildingPage,
});

const notListed = (value: unknown) => (value === null || value === undefined || value === "" ? "Not listed" : String(value));

function sortRent(a: Unit, b: Unit) {
  return (a.cost.rent ?? Infinity) - (b.cost.rent ?? Infinity);
}

function BuildingPage() {
  const { buildingId } = Route.useParams();
  const { state, toggleSave, isSaved, toggleCompare, isBuildingSaved, toggleSavedBuilding } = useStore();

  // Building pages exist only in real-data mode. Mock units have no buildingId.
  const group = REAL_DATA_ENABLED
    ? groupUnitsByBuilding(units.filter((u) => u.buildingId === buildingId))[0]
    : undefined;

  if (!group) {
    return (
      <div className="surface p-8 text-center">
        <h1 className="text-xl font-semibold">Building not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">This building is not in the current listings.</p>
        <Link to="/" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
          Back to Discover
        </Link>
      </div>
    );
  }

  const rep = group.representative;
  const cover = coverImageFor(group.buildingId);
  const saved = isBuildingSaved(group.buildingId);
  const unitsSorted = [...group.units].sort(sortRent);

  return (
    <div className="space-y-6">
      <header className="surface overflow-hidden">
        <div className="relative">
        <SafeImage
          src={group.photo}
          alt={cover?.alt ?? `${group.building} · photo not available`}
          width={1280}
          height={864}
          className="aspect-[16/7] w-full object-cover"
        />
        {cover?.kind === "rendering" ? (
          <span className="absolute right-3 top-3 rounded-full bg-concern/95 px-2 py-1 text-[10px] font-medium text-concern-foreground">
            Rendering, not a photo
          </span>
        ) : null}
        </div>
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold">{group.building}</h1>
            <p className="text-sm text-muted-foreground">{group.neighborhood}</p>
            <p className="text-sm">{notListed(group.address)}</p>
            {group.officialUrl ? (
              <a className="inline-block text-sm font-medium underline" href={group.officialUrl} target="_blank" rel="noopener noreferrer">
                Official property website
              </a>
            ) : null}
            <div className="pt-3"><Link to="/demo-mail" search={{ unitId: rep.id }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"><Mail className="size-4 shrink-0"/>Contact property with LeaseLens Mail</Link><p className="mt-1 text-xs text-muted-foreground">Inquiry for listed unit {rep.unit} · Review before sending</p></div>
          </div>
          <div className="space-y-2 text-right">
            <p className="text-xs text-muted-foreground">From</p>
            <p className="text-xl font-semibold tnum">{moneyOrNA(group.fromRent)}</p>
            <p className="text-xs text-muted-foreground">lowest listed base rent</p>
            <Button size="sm" variant="outline" aria-pressed={saved} onClick={() => toggleSavedBuilding(group.buildingId)}>
              <Heart className="size-4" />
              {saved ? "Saved" : "Save building"}
            </Button>
          </div>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface p-4" aria-label="Building information">
          <h2 className="font-semibold">Building information</h2>
          <dl className="mt-2 space-y-2 text-sm">
            {rep.building_info.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3 border-b border-border pb-2 last:border-0">
                <div className="min-w-0">
                  <dt className="text-xs uppercase text-muted-foreground">{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
                <SourceTag source={row.source} />
              </div>
            ))}
          </dl>
        </section>
        <section className="surface p-4" aria-label="Verified amenities">
          <h2 className="font-semibold">Verified amenities</h2>
          {rep.amenities.length ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {rep.amenities.map((a) => (
                <li key={a}>
                  <Pill tone="muted">{a}</Pill>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Amenities are not listed on the official page.</p>
          )}
          <div className="mt-4 space-y-2 text-sm">
            <p>
              <span className="font-medium">Parking:</span> {notListed(rep.parkingPolicy)}
            </p>
            <p>
              <span className="font-medium">Pets:</span> {rep.petPolicy === "unknown" ? "Not listed on official page" : notListed(rep.petPolicy)}
            </p>
          </div>
        </section>
      </div>

      <section className="space-y-3" aria-label="Available Units">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">Available Units</h2>
          <p className="text-sm text-muted-foreground">
            {group.units.length} {group.units.length === 1 ? "unit" : "units"} listed on the official site. Market-rate only; income-restricted units are not shown.
          </p>
        </div>
        <div className="surface divide-y divide-border">
          {unitsSorted.map((u) => {
            const inCompare = state.compare.includes(u.id);
            return (
              <details key={u.id} className="group p-4" id={u.id}>
                <summary className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{u.unit}</span>
                    <span className="block text-muted-foreground">
                      {u.beds === 0 ? "Studio" : `${u.beds} bed`} · {notListed(u.baths === null ? null : `${u.baths} bath`)} · {notListed(u.sqft === null ? null : `${u.sqft} sq ft`)}
                    </span>
                    <span className="block text-xs text-muted-foreground">{u.availability}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold tnum">{moneyOrNA(u.cost.rent)}</span>
                    <span className="block text-xs text-muted-foreground">base rent</span>
                  </span>
                </summary>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs uppercase text-muted-foreground">Furniture status</dt><dd>{furnitureStatus(u)}</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Price basis</dt><dd>{notListed(u.priceBasis)}</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Floor</dt><dd>{notListed(u.floor)}</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Lease term</dt><dd>{u.cost.leaseMonths === null ? "Not listed" : `${u.cost.leaseMonths} months`}</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Required monthly fees</dt><dd>{moneyOrNA(u.cost.requiredFees)}</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Utilities</dt><dd>Not listed</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Insurance</dt><dd>Not listed</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Special offer</dt><dd>{notListed(u.offer)}</dd></div>
                  <div><dt className="text-xs uppercase text-muted-foreground">Sunlight</dt><dd>{u.sunlightSummary}</dd></div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/demo-mail" search={{ unitId: u.id }} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"><Mail className="size-4 shrink-0"/>Contact property with LeaseLens Mail</Link>
                  <Button size="sm" variant="outline" aria-pressed={isSaved(u.id)} onClick={() => toggleSave(u.id)}>
                    <Heart className="size-4" />
                    {isSaved(u.id) ? "Saved unit" : "Save unit"}
                  </Button>
                  <Button size="sm" variant="outline" aria-pressed={inCompare} onClick={() => toggleCompare(u.id)}>
                    {inCompare ? "In compare" : "Add to compare"}
                  </Button>
                  <Link
                    to="/unit/$unitId"
                    params={{ unitId: u.id }}
                    search={{ section: "sunlight" }}
                    className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-sm font-medium"
                  >
                    Sunlight simulation
                  </Link>
                  <Link
                    to="/unit/$unitId"
                    params={{ unitId: u.id }}
                    className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
                  >
                    Unit details and cost breakdown
                  </Link>
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}
