import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Mail, Pencil, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRenter } from "@/components/RenterProvider";
import { Button, Field, Input, Pill } from "@/components/ui";
import { getUnit } from "@/lib/data";
import { TourQuestions } from "@/components/TourQuestions";
import { useStore } from "@/lib/store";
import {
  formatTourDate,
  formatTourTime,
  sampleTourAvailability,
  tourThreadId,
  validTourContact,
  type TourContact,
} from "@/lib/tour-booking";

export const Route = createFileRoute("/tour-assistant")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { unitId: string; date: string; time: string } => ({
    unitId: typeof search["unitId"] === "string" ? search["unitId"] : "",
    date: typeof search["date"] === "string" ? search["date"] : "",
    time: typeof search["time"] === "string" ? search["time"] : "",
  }),
  beforeLoad: ({ search }) => {
    if (!getUnit(search.unitId)) throw notFound();
  },
  head: () => {
    const title = "AI Tour Assistant — Lease Lens";
    const description =
      "Review a simulated apartment tour, edit contact details and receive a demo confirmation in LeaseLens Mail.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: TourAssistantPage,
});

function TourAssistantPage() {
  const search = Route.useSearch();
  const unit = getUnit(search.unitId);
  const renter = useRenter();
  const { confirmTour } = useStore();
  const availability = useMemo(() => sampleTourAvailability(), []);
  const [date, setDate] = useState(search.date);
  const [time, setTime] = useState(search.time);
  const [contact, setContact] = useState<TourContact>({ name: "", email: "", phone: "" });
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [confirmedId, setConfirmedId] = useState<string | null>(null);
  const bookingId = useRef(crypto.randomUUID());
  const locking = useRef(false);

  useEffect(() => {
    if (!renter.authReady) return;
    setContact({
      name: renter.user ? renter.name : "",
      email: renter.user?.email ?? "",
      phone: "",
    });
  }, [renter.authReady, renter.user, renter.name]);

  const selectedTimes = availability.find((option) => option.date === date)?.times ?? [time];
  const contactReady = validTourContact(contact);

  if (!unit) return null;

  const confirm = () => {
    if (locking.current || confirmedId) return;
    if (!contactReady) {
      setError("Choose Edit details and add your name and a valid email address.");
      return;
    }
    if (!date || !time) {
      setError("Choose a sample date and time before confirming.");
      return;
    }
    locking.current = true;
    const id = confirmTour({ id: bookingId.current, unitId: unit.id, date, time, ...contact });
    if (!id) {
      setError("This apartment is unavailable. Return to Discover and choose another listing.");
      locking.current = false;
      return;
    }
    setError("");
    setConfirmedId(id);
  };

  if (confirmedId) {
    return (
      <div className="mx-auto max-w-2xl py-4 sm:py-10">
        <section
          className="surface space-y-6 p-5 text-center sm:p-8"
          aria-labelledby="tour-confirmed-heading"
        >
          <div className="flex justify-center">
            <Pill tone="sage">Demo booking</Pill>
          </div>
          <CheckCircle2 className="mx-auto size-14 text-primary" aria-hidden="true" />
          <div>
            <h1 id="tour-confirmed-heading" className="text-3xl font-semibold">
              Tour confirmed
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your simulated tour details are confirmed inside LeaseLens.
            </p>
          </div>
          <dl className="space-y-3 rounded-xl bg-secondary/50 p-4 text-left text-sm">
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Property</dt>
              <dd className="mt-1 font-medium">
                {unit.building} · Unit {unit.unit}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Date</dt>
              <dd className="mt-1">{formatTourDate(date)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Time</dt>
              <dd className="mt-1">{formatTourTime(time)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Contact</dt>
              <dd className="mt-1 break-words">
                {contact.name} · {contact.email}
                {contact.phone ? ` · ${contact.phone}` : ""}
              </dd>
            </div>
          </dl>
          <p className="text-sm">
            A confirmation message is now in your LeaseLens Inbox. This demo did not contact the
            property or create an external appointment.
          </p>
          <TourQuestions unitId={unit.id} />
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/demo-mail"
              search={{ unitId: unit.id, threadId: tourThreadId(confirmedId) }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground"
            >
              <Mail className="size-4" />
              Open inbox
            </Link>
            <Link
              to="/unit/$unitId"
              params={{ unitId: unit.id }}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-input bg-card px-5 text-sm font-medium"
            >
              Back to apartment
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-2 sm:py-6">
      <Link
        to="/unit/$unitId"
        params={{ unitId: unit.id }}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to apartment
      </Link>
      <header className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <Sparkles className="size-5" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold">AI Tour Assistant</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review your simulated tour before confirming.
          </p>
        </div>
      </header>

      <section className="surface space-y-5 p-5" aria-label="Tour details">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
          <div>
            <h2 className="font-semibold">
              {unit.building} · Unit {unit.unit}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {unit.buildingAddress ?? unit.neighborhood}
            </p>
          </div>
          <Pill tone="muted">Sample availability</Pill>
        </div>

        {editing ? (
          <div className="space-y-4" aria-label="Edit tour details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tour date">
                <select
                  aria-label="Tour date"
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm"
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setTime(
                      availability.find((option) => option.date === event.target.value)?.times[0] ??
                        "",
                    );
                  }}
                >
                  {availability.map((option) => (
                    <option key={option.date} value={option.date}>
                      {formatTourDate(option.date)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Tour time">
                <select
                  aria-label="Tour time"
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                >
                  {selectedTimes.map((option) => (
                    <option key={option} value={option}>
                      {formatTourTime(option)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Full name">
              <Input
                autoComplete="name"
                maxLength={80}
                value={contact.name}
                onChange={(event) =>
                  setContact((value) => ({ ...value, name: event.target.value }))
                }
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                autoComplete="email"
                maxLength={254}
                value={contact.email}
                onChange={(event) =>
                  setContact((value) => ({ ...value, email: event.target.value }))
                }
              />
            </Field>
            <Field label="Phone (optional)">
              <Input
                type="tel"
                autoComplete="tel"
                maxLength={30}
                value={contact.phone}
                onChange={(event) =>
                  setContact((value) => ({ ...value, phone: event.target.value }))
                }
              />
            </Field>
          </div>
        ) : (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Date</dt>
              <dd className="mt-1 font-medium">{formatTourDate(date)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-muted-foreground">Time</dt>
              <dd className="mt-1 font-medium">{formatTourTime(time)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase text-muted-foreground">Contact details</dt>
              <dd className="mt-1 break-words">
                {contact.name || "Name not provided"}
                <br />
                {contact.email || "Email not provided"}
                {contact.phone ? (
                  <>
                    <br />
                    {contact.phone}
                  </>
                ) : null}
              </dd>
            </div>
          </dl>
        )}

        <TourQuestions unitId={unit.id} />
        {!renter.authReady ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading your contact details…
          </p>
        ) : null}
        {!contactReady && renter.authReady && !editing ? (
          <p className="text-sm text-concern">
            Add your name and a valid email with Edit details before confirming.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-concern">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => {
              setEditing((value) => !value);
              setError("");
            }}
          >
            <Pencil className="size-4" />
            {editing ? "Done editing" : "Edit details"}
          </Button>
          <Button
            className="min-h-11"
            disabled={!renter.authReady || !contactReady}
            onClick={confirm}
          >
            <CheckCircle2 className="size-4" />
            Confirm tour
          </Button>
        </div>
      </section>
      <p className="text-center text-xs text-muted-foreground">
        Demo booking · Confirmation is delivered only inside LeaseLens.
      </p>
    </div>
  );
}
