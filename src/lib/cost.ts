import type { CostAssumptions, CostProfile } from "./types";

export const defaultAssumptions: CostAssumptions = {
  parkingOn: false,
  petOn: false,
  overrides: {},
};

export interface CostBreakdown {
  rent: number;
  requiredFees: number;
  parking: number;
  petRent: number;
  utilities: number;
  insurance: number;
  monthlyTotal: number;
  leaseMonths: number;
  leaseAverage: number;
  timeline: { month: number; credit: number; payment: number }[];
  afterCredits: number;
  moveInRefundable: number;
  moveInNonRefundable: number;
  moveInTotal: number;
  unknowns: string[];
  incomplete: boolean;
  totalCredits: number;
  edited: boolean;
}

function num(value: number | "unknown"): number | null {
  return value === "unknown" ? null : value;
}

export function computeCost(
  profile: CostProfile,
  a: CostAssumptions = defaultAssumptions,
): CostBreakdown {
  const o = a.overrides ?? {};
  const unknowns: string[] = [];

  // Null means "not listed on the source". Each unknown component is recorded in
  // `unknowns` and makes the breakdown incomplete; it is never treated as a verified zero.
  const rentBase = o.rent ?? profile.rent;
  const feesBase = o.requiredFees ?? profile.requiredFees;
  const utilitiesBase = o.utilities ?? profile.utilities;
  const insuranceBase = o.insurance ?? profile.insurance;

  if (rentBase === null) unknowns.push("Base rent");
  if (feesBase === null) unknowns.push("Required monthly fees");
  if (utilitiesBase === null) unknowns.push("Utilities");
  if (insuranceBase === null) unknowns.push("Insurance");

  const rent = rentBase ?? 0;
  const requiredFees = feesBase ?? 0;
  const utilities = utilitiesBase ?? 0;
  const insurance = insuranceBase ?? 0;

  const parkingBase = o.parking ?? num(profile.parking);
  const petBase = o.petRent ?? num(profile.petRent);

  if (a.parkingOn && parkingBase === null) unknowns.push("Parking rent");
  if (a.petOn && petBase === null) unknowns.push("Pet rent");

  const parking = a.parkingOn ? (parkingBase ?? 0) : 0;
  const petRent = a.petOn ? (petBase ?? 0) : 0;

  const monthlyTotal = rent + requiredFees + parking + petRent + utilities + insurance;
  const leaseMonthsBase = a.leaseMonths ?? profile.leaseMonths;
  if (leaseMonthsBase === null) unknowns.push("Lease term");
  const leaseMonths = leaseMonthsBase ?? 0;

  const timeline = Array.from({ length: leaseMonths }, (_, i) => {
    const month = i + 1;
    const credit = profile.credits
      .filter((c) => c.month === month)
      // credits apply only to eligible charges (rent)
      .reduce((sum, c) => sum + Math.min(c.amount, rent), 0);
    return { month, credit, payment: Math.max(0, monthlyTotal - credit) };
  });

  const totalCredits = timeline.reduce((s, t) => s + t.credit, 0);
  const leaseAverage = leaseMonths > 0 ? (monthlyTotal * leaseMonths - totalCredits) / leaseMonths : monthlyTotal;

  if (profile.deposit.refundable === null) unknowns.push("Refundable deposit");
  if (profile.deposit.nonrefundable === null) unknowns.push("Non-refundable deposit");
  const moveInRefundable = profile.deposit.refundable ?? 0;
  const moveInNonRefundable = profile.deposit.nonrefundable ?? 0;

  return {
    rent,
    requiredFees,
    parking,
    petRent,
    utilities,
    insurance,
    monthlyTotal,
    leaseMonths,
    leaseAverage,
    timeline,
    afterCredits: monthlyTotal,
    moveInRefundable,
    moveInNonRefundable,
    moveInTotal: moveInRefundable + moveInNonRefundable,
    unknowns,
    incomplete: unknowns.length > 0,
    totalCredits,
    edited: Object.keys(o).length > 0 || a.leaseMonths !== undefined,
  };
}

export function money(n: number, cents = false): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
}

/** Like money(), but an unknown (null) amount reads "Not listed" instead of a number. */
export function moneyOrNA(n: number | null | undefined, cents = false): string {
  return n === null || n === undefined ? "Not listed" : money(n, cents);
}

/** Minimum of the known values only; null when none are known. */
export function minKnown(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? Math.min(...known) : null;
}
