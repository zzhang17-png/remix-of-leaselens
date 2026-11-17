/**
 * Pure adapter: verified DTLA dataset (data/real-dtla/pilot-buildings.json) -> LeaseLens Unit[].
 *
 * Rules (see data/real-dtla/quality-report.md):
 * - Only unit-level listings become searchable units. Floor-plan starting prices are never a unit price.
 * - Income-restricted units are excluded from market-rate results.
 * - Buildings with an unresolved income-restriction program contribute no units until unit status is verified.
 * - Missing facts stay null (or "unknown" / "Not listed on official page"). Nothing is estimated or filled.
 * - No commute time, review, POI, or sunlight value is generated.
 */
import type { CostProfile, Orientation, SourceLabel, Unit } from "../types";
import { coverImageFor } from "./cover-images";

export interface PilotUnitListing {
  listing_ref?: string;
  unit_id?: string;
  beds: number;
  baths: number | null;
  sqft?: number | null;
  floor?: string | null;
  lease_months?: number | null;
  lease_months_min?: string | null;
  base_rent?: number;
  price?: number;
  total_monthly_price?: number;
  required_monthly_fees?: number | null;
  price_type?: string;
  income_restricted?: boolean;
  available?: string | null;
  struck_price?: number;
}

export interface PilotBuilding {
  building_id: string;
  name: string;
  status: string;
  official_website: string;
  address: { street: string; city: string; state: string; zip: string; verification: string };
  neighborhood: { value: string; verification?: string };
  coordinates: { latitude: number; longitude: number; verification?: string };
  floor_plan_starting_from?: { type: string; price?: number; price_type?: string }[];
  unit_listings?: PilotUnitListing[];
  income_restricted_units?: string[];
  income_restriction_program_text?: string;
  amenities?: string[] | null;
  parking_policy?: { value?: string | null };
  pet_policy?: { value?: string | null };
  fees?: { value?: unknown };
  availability?: { value?: string | null };
  special?: string;
  collected_at: string;
  sources?: string[];
}

export interface PilotDataset {
  buildings: PilotBuilding[];
}

/** Bounding box used to place real buildings on the existing stylized map (percent coordinates). */
export const DTLA_MAP_BOUNDS = { minLat: 34.03, maxLat: 34.07, minLng: -118.27, maxLng: -118.225 } as const;

export function toMapPercent(latitude: number, longitude: number): { mapX: number; mapY: number } {
  const { minLat, maxLat, minLng, maxLng } = DTLA_MAP_BOUNDS;
  const x = ((longitude - minLng) / (maxLng - minLng)) * 100;
  const y = ((maxLat - latitude) / (maxLat - minLat)) * 100;
  return { mapX: Math.round(clamp(x) * 10) / 10, mapY: Math.round(clamp(y) * 10) / 10 };
}

function clamp(n: number): number {
  return Math.min(100, Math.max(0, n));
}

const NOT_LISTED = "Not listed on official page";
const PHOTO_PLACEHOLDER = "/apartments/placeholder.svg";

function listedAvailability(listing: PilotUnitListing, building: PilotBuilding): string {
  if (listing.available) return `Available ${listing.available}`;
  const overall = building.availability?.value;
  return overall ? `Listed: ${overall}` : "Availability date not listed";
}

function rentBasis(listing: PilotUnitListing): string {
  if (listing.price_type === "unit_total_monthly_leasing_price") {
    return "Total monthly leasing price (base rent plus required monthly fees), official search data";
  }
  if (listing.price_type === "unit_listing_base_rent") {
    return "Base rent for new move-ins; excludes fees and charges (official page note)";
  }
  return "Listed rent; basis not stated on the official page";
}

/**
 * Current offered rent for a unit listing.
 *
 * AvalonBay cards show the original price struck through and the current price in bold. The official
 * stylesheet confirms it: `.unit-pricing .starting-price` is `text-decoration: line-through`, and
 * `.unit-pricing .unit-price` is the bold current price. In the pilot dataset (see
 * data/real-dtla/pilot-buildings.json), `base_rent` holds the struck-through ORIGINAL ($2,220) and
 * `struck_price` holds the CURRENT offered rent ($2,070). The field names are misleading; the mapping
 * here follows the page, not the names.
 */
export function currentOfferedRent(listing: PilotUnitListing): number | null {
  if (listing.struck_price !== undefined && listing.base_rent !== undefined) return listing.struck_price;
  return listing.base_rent ?? listing.price ?? null;
}

/** Listed special shown on the official card: current rent with the original price struck through. */
function specialOffer(listing: PilotUnitListing): string | null {
  if (listing.struck_price === undefined || listing.base_rent === undefined) return null;
  const fmt = (n: number) => `$${n.toLocaleString("en-US")}`;
  return `Listed special: ${fmt(listing.struck_price)}/mo base rent (originally ${fmt(listing.base_rent)}), ${listing.lease_months ?? "unknown"}-month lease`;
}

function unitCost(listing: PilotUnitListing): CostProfile {
  const greystar = listing.price_type === "unit_total_monthly_leasing_price";
  const rent = greystar ? (listing.base_rent ?? null) : currentOfferedRent(listing);
  return {
    rent,
    leaseMonths: listing.lease_months ?? (listing.lease_months_min ? Number(listing.lease_months_min) : null),
    requiredFees: greystar ? (listing.required_monthly_fees ?? null) : null,
    parking: "unknown",
    petRent: "unknown",
    utilities: null,
    insurance: null,
    credits: [],
    deposit: { refundable: null, nonrefundable: null },
  };
}

function buildingInfo(building: PilotBuilding): Unit["building_info"] {
  const info: Unit["building_info"] = [];
  const add = (label: string, value: string, source: SourceLabel) => info.push({ label, value, source });
  add("Official website", building.official_website, "Property-provided");
  add("Address", `${building.address.street}, ${building.address.city}, ${building.address.state} ${building.address.zip}`, "Property-provided");
  const starts = (building.floor_plan_starting_from ?? []).filter(f => typeof f.price === "number");
  if (starts.length) {
    add(
      "Floor-plan starting prices (not unit prices)",
      starts.map(f => `${f.type} from $${(f.price ?? 0).toLocaleString("en-US")}`).join("; "),
      "Property-provided",
    );
  }
  add("Fees", building.fees?.value ? "Listed on official page (see property site)" : NOT_LISTED, building.fees?.value ? "Property-provided" : "Not yet verified");
  if (building.income_restriction_program_text) {
    add("Income-restricted program", "Program listed on the official page. Restricted units are not shown in market-rate search.", "Property-provided");
  }
  return info;
}

/** Convert one verified building into searchable Unit records (unit-level, market-rate only). */
export function unitsFromBuilding(building: PilotBuilding): Unit[] {
  if (building.income_restriction_program_text) return []; // unit status unresolved
  const listings = (building.unit_listings ?? []).filter(l => !l.income_restricted);
  const amenities = building.amenities ?? [];
  const parking = building.parking_policy?.value ?? NOT_LISTED;
  const pet = building.pet_policy?.value ?? "unknown"; // existing "unknown" literal drives pet-eligibility logic
  const { mapX, mapY } = toMapPercent(building.coordinates.latitude, building.coordinates.longitude);
  return listings.map((listing, index): Unit => {
    const ref = listing.listing_ref ?? listing.unit_id;
    const floorLabel = listing.floor ? `Floor ${listing.floor}` : null;
    const unitLabel = ref ?? floorLabel ?? `Listed unit ${index + 1}`;
    return {
      id: `${building.building_id}-${(ref ?? `${index + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      building: building.name,
      unit: unitLabel,
      neighborhood: building.neighborhood.value,
      beds: listing.beds,
      baths: listing.baths,
      sqft: listing.sqft ?? null,
      floor: listing.floor ? Number(listing.floor) || null : null,
      orientation: null,
      obstructed: null,
      obstructionHeight: null,
      availability: listedAvailability(listing, building),
      offer: building.special ?? specialOffer(listing),
      petPolicy: pet,
      parkingPolicy: parking,
      amenities,
      features: [],
      commuteMin: null,
      photo: coverImageFor(building.building_id)?.src ?? PHOTO_PLACEHOLDER,
      mapX,
      mapY,
      latitude: building.coordinates.latitude,
      longitude: building.coordinates.longitude,
      cost: unitCost(listing),
      sunlightSummary: "Not measured for this listing",
      noiseNote: null,
      management: null,
      building_info: buildingInfo(building),
      reviews: [],
      pois: [],
      windows: [],
      dataSource: "official",
      officialUrl: building.official_website,
      buildingId: building.building_id,
      buildingAddress: `${building.address.street}, ${building.address.city}, ${building.address.state} ${building.address.zip}`,
      priceBasis: rentBasis(listing),
      photos: [],
    };
  });
}

/** All real units across verified buildings. */
export function realUnitsFromDataset(dataset: PilotDataset): Unit[] {
  return dataset.buildings.flatMap(unitsFromBuilding);
}
