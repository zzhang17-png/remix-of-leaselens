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

  const rent = o.rent ?? profile.rent;
  const requiredFees = o.requiredFees ?? profile.requiredFees;
  const utilities = o.utilities ?? profile.utilities;
  const insurance = o.insurance ?? profile.insurance;

  const parkingBase = o.parking ?? num(profile.parking);
  const petBase = o.petRent ?? num(profile.petRent);

  if (a.parkingOn && parkingBase === null) unknowns.push("Parking rent");
  if (a.petOn && petBase === null) unknowns.push("Pet rent");

  const parking = a.parkingOn ? (parkingBase ?? 0) : 0;
  const petRent = a.petOn ? (petBase ?? 0) : 0;

  const monthlyTotal = rent + requiredFees + parking + petRent + utilities + insurance;
  const leaseMonths = a.leaseMonths ?? profile.leaseMonths;

  const timeline = Array.from({ length: leaseMonths }, (_, i) => {
    const month = i + 1;
    const credit = profile.credits
      .filter((c) => c.month === month)
      // credits apply only to eligible charges (rent)
      .reduce((sum, c) => sum + Math.min(c.amount, rent), 0);
    return { month, credit, payment: Math.max(0, monthlyTotal - credit) };
  });

  const totalCredits = timeline.reduce((s, t) => s + t.credit, 0);
  const leaseAverage = (monthlyTotal * leaseMonths - totalCredits) / leaseMonths;

  const moveInRefundable = profile.deposit.refundable;
  const moveInNonRefundable = profile.deposit.nonrefundable;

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
