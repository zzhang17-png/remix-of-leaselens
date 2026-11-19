import type { ChecklistItem, Unit } from "./types";
import { addVisit, logActivity, type MockState } from "./mock-tools";

export const SAMPLE_TOUR_TIMES = ["10:00", "13:00", "16:00"] as const;

export interface TourContact {
  name: string;
  email: string;
  phone: string;
}

export interface TourBookingDetails extends TourContact {
  id: string;
  unitId: string;
  date: string;
  time: string;
}

export interface TourBookingInput extends TourBookingDetails {
  checklist: ChecklistItem[];
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function sampleTourAvailability(from = new Date()) {
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const availability: { date: string; times: string[] }[] = [];
  while (availability.length < 3) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() === 0) continue;
    availability.push({ date: dateKey(cursor), times: [...SAMPLE_TOUR_TIMES] });
  }
  return availability;
}

export function formatTourDate(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function formatTourTime(time: string) {
  const [hourText, minute = "00"] = time.split(":");
  const hour = Number(hourText);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return time;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${suffix}`;
}

export function validTourContact(contact: TourContact) {
  return contact.name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim());
}

export function tourThreadId(bookingId: string) {
  return `tour-confirmation-${bookingId}`;
}

export function confirmTourBooking(
  state: MockState,
  unit: Unit,
  input: TourBookingInput,
): MockState {
  if (state.visits.some((visit) => visit.id === input.id)) return state;

  const date = formatTourDate(input.date);
  const time = formatTourTime(input.time);
  const threadId = tourThreadId(input.id);
  const body = [
    "SIMULATED TOUR CONFIRMATION — DEMO ONLY",
    "",
    `Your demo tour of ${unit.building}, Unit ${unit.unit} is confirmed inside LeaseLens.`,
    "",
    `Property: ${unit.building}, Unit ${unit.unit}`,
    `Address: ${unit.buildingAddress ?? unit.neighborhood}`,
    `Date: ${date}`,
    `Time: ${time}`,
    `Name: ${input.name.trim()}`,
    `Email: ${input.email.trim()}`,
    `Phone: ${input.phone.trim() || "Not provided"}`,
    "",
    "This is a simulated booking confirmation delivered only inside LeaseLens. No message was sent to the property and no external appointment was created.",
  ].join("\n");

  const withVisit = addVisit(state, {
    id: input.id,
    unitId: unit.id,
    date: input.date,
    time: input.time,
    endTime: "",
    notes: "Simulated demo booking; no external property appointment was created.",
    status: "Planned",
    title: "Apartment Tour",
    type: "Personal Apartment Tour",
    checklist: input.checklist,
  });

  return logActivity(
    {
      ...withVisit,
      threads: [
        ...withVisit.threads.filter((thread) => thread.id !== threadId),
        {
          id: threadId,
          unitId: unit.id,
          subject: `Tour confirmed — ${unit.building} ${unit.unit}`,
          messages: [
            {
              id: `${input.id}-confirmation`,
              direction: "incoming",
              body,
              created: new Date().toISOString(),
            },
          ],
        },
      ],
    },
    unit.id,
    `Demo tour confirmed · ${input.date} at ${input.time}`,
    input.id,
  );
}
