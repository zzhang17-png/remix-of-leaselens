import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { units } from "@/lib/data";
import { useStore } from "@/lib/store";
import { Button, Field, Input, Pill, Select, Textarea, Toggle } from "@/components/ui";
import { Dialog } from "@/components/Shell";
import { money } from "@/lib/cost";

export const Route = createFileRoute("/community")({
  head: () => ({
    meta: [
      { title: "Community — Lease Lens" },
      {
        name: "description",
        content:
          "Building and neighborhood discussion, alerts and a resident marketplace in the Lease Lens demo.",
      },
      { property: "og:title", content: "Community — Lease Lens" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Discussion, alerts and marketplace posts from demo residents and neighbors.",
      },
    ],
  }),
  component: Community,
});

const TABS = ["discussion", "alerts", "marketplace"] as const;

function Community() {
  const { state, addPost, updatePost } = useStore();
  const [scope, setScope] = useState<"building" | "neighborhood">("building");
  const [buildingId, setBuildingId] = useState(units[0]!.id);
  const [tab, setTab] = useState<(typeof TABS)[number]>("discussion");
  const [residentMode, setResidentMode] = useState(false);
  const [composing, setComposing] = useState(false);
  const [filter, setFilter] = useState("all");

  const kind = tab === "alerts" ? "alert" : tab === "marketplace" ? "marketplace" : "discussion";
  const building = units.find((u) => u.id === buildingId)!;

  const posts = state.community
    .filter((p) => p.kind === kind && p.scope === scope && p.buildingId === buildingId)
    .filter((p) => {
      if (filter === "all") return true;
      if (filter === "active") return p.alertActive;
      if (filter === "resolved") return !p.alertActive;
      if (filter === "available") return !p.sold;
      if (filter === "sold") return p.sold;
      return true;
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">Community</h1>
          <p className="text-sm text-muted-foreground">
            Everything here is fictional and stored on this device only.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setComposing(true)}
          disabled={scope === "building" && !residentMode}
        >
          New post
        </Button>
      </div>

      <div className="surface flex flex-wrap items-center gap-3 p-3">
        <div className="flex gap-1">
          {(["building", "neighborhood"] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={scope === s ? "secondary" : "outline"}
              onClick={() => setScope(s)}
            >
              {s === "building" ? "Building" : "Neighborhood"}
            </Button>
          ))}
        </div>
        <Select value={buildingId} onChange={(e) => setBuildingId(e.target.value)} className="w-56">
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {scope === "building" ? u.building : u.neighborhood}
            </option>
          ))}
        </Select>
        {scope === "building" ? (
          <Toggle
            label="Demo Resident Mode (posting only, not real verification)"
            checked={residentMode}
            onChange={setResidentMode}
          />
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? "secondary" : "outline"}
            onClick={() => {
              setTab(t);
              setFilter("all");
            }}
          >
            {t[0]!.toUpperCase() + t.slice(1)}
          </Button>
        ))}
        {tab === "alerts" ? (
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-40">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="resolved">Resolved</option>
          </Select>
        ) : null}
        {tab === "marketplace" ? (
          <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-40">
            <option value="all">All</option>
            <option value="available">Available</option>
            <option value="sold">Sold</option>
          </Select>
        ) : null}
      </div>

      {posts.length === 0 ? (
        <div className="surface p-8 text-center text-sm text-muted-foreground">
          Nothing posted here yet in this demo.
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {posts.map((p) => (
            <li key={p.id} className="surface p-4 text-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <p className="min-w-0 font-semibold">{p.title}</p>
                {p.kind === "alert" ? (
                  <Pill tone={p.alertSource === "Property-issued" ? "sage" : "muted"}>
                    {p.alertSource}
                  </Pill>
                ) : null}
                {p.kind === "marketplace" ? (
                  <span className="font-semibold tnum">{money(p.price ?? 0)}</span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {p.author} · {p.date}
                {p.kind === "alert" ? ` · ${p.alertActive ? "Active" : "Resolved"}` : ""}
                {p.kind === "marketplace" ? ` · ${p.condition} · pickup in ${p.pickupArea}` : ""}
              </p>
              <p className="mt-2">{p.body}</p>
              {p.photo ? (
                <img src={p.photo} alt="" className="mt-2 max-h-44 rounded-lg object-cover" />
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                {p.kind === "marketplace" && p.mine ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updatePost(p.id, { sold: !p.sold })}
                  >
                    {p.sold ? "Mark available" : "Mark sold"}
                  </Button>
                ) : null}
                {p.kind === "marketplace" && p.sold ? <Pill tone="muted">Sold</Pill> : null}
                <Button
                  size="sm"
                  variant={p.reported ? "secondary" : "ghost"}
                  onClick={() => updatePost(p.id, { reported: !p.reported })}
                >
                  {p.reported ? "Reported in this demo" : "Report"}
                </Button>
              </div>
              {p.reported ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Saved locally. Nothing was sent to a moderator.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Unit numbers, private contact details and exact pickup addresses are never shown.
      </p>

      {composing ? (
        <ComposeDialog
          kind={kind}
          scope={scope}
          buildingLabel={scope === "building" ? building.building : building.neighborhood}
          onClose={() => setComposing(false)}
          onSubmit={(post) => {
            addPost({ ...post, scope, buildingId, kind, author: "You (demo)" });
            setComposing(false);
          }}
        />
      ) : null}
    </div>
  );
}

function ComposeDialog({
  kind,
  scope,
  buildingLabel,
  onClose,
  onSubmit,
}: {
  kind: "discussion" | "alert" | "marketplace";
  scope: "building" | "neighborhood";
  buildingLabel: string;
  onClose: () => void;
  onSubmit: (p: {
    title: string;
    body: string;
    price?: number;
    condition?: string;
    pickupArea?: string;
    alertSource?: "Resident-reported";
    alertActive?: boolean;
    sold?: boolean;
    photo?: string | undefined;
  }) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState("Good");
  const [pickupArea, setPickupArea] = useState(buildingLabel);
  const [photo, setPhoto] = useState<string | undefined>();

  return (
    <Dialog title={`New ${kind} post — ${scope}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Title">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Details">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
        {kind === "marketplace" ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Price">
                <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
              </Field>
              <Field label="Condition">
                <Select value={condition} onChange={(e) => setCondition(e.target.value)}>
                  <option>Like new</option>
                  <option>Good</option>
                  <option>Fair</option>
                </Select>
              </Field>
            </div>
            <Field label="General pickup area" hint="Exact addresses are not shown.">
              <Input value={pickupArea} onChange={(e) => setPickupArea(e.target.value)} />
            </Field>
            <Field label="Photo">
              <input
                type="file"
                accept="image/*"
                className="text-sm"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setPhoto(String(r.result));
                  r.readAsDataURL(f);
                }}
              />
            </Field>
          </>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!title.trim()}
            onClick={() =>
              onSubmit({
                title: title.trim(),
                body: body.trim(),
                ...(kind === "marketplace"
                  ? { price: Number(price) || 0, condition, pickupArea, sold: false, photo }
                  : {}),
                ...(kind === "alert"
                  ? { alertSource: "Resident-reported" as const, alertActive: true }
                  : {}),
              })
            }
          >
            Post
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
