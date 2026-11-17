export type SourceLabel =
  | "Property-provided"
  | "Resident-reported"
  | "Estimated"
  | "Not yet verified"
  | "Your observation";

export type Orientation = "north" | "east" | "south" | "west";

export type Unknown = "unknown";

export type FurnitureStatus = "Furnished" | "Unfurnished" | "Partially Furnished" | "Not Specified";

export interface CostProfile {
  /** null = not listed on the source */
  rent: number | null;
  leaseMonths: number | null;
  requiredFees: number | null;
  parking: number | Unknown;
  petRent: number | Unknown;
  utilities: number | null;
  insurance: number | null;
  /** eligible rent credits keyed by 1-indexed lease month */
  credits: { month: number; amount: number }[];
  deposit: { refundable: number | null; nonrefundable: number | null };
  referralBonus?: number | undefined;
}

export interface Poi {
  id: string;
  name: string;
  kind: "transit" | "grocery" | "convenience" | "school" | "construction";
  distanceMi: number;
  detail: string;
  source: SourceLabel;
  date: string;
  status?: string;
}

export interface Review {
  id: string;
  author: string;
  standing: "Current resident" | "Former resident";
  date: string;
  topic: string;
  text: string;
  source: SourceLabel;
}

export interface UnitPhoto {
  url: string;
  category: "exterior" | "interior" | "amenity" | "floor_plan" | "rendering" | "model_unit";
  caption: string;
  sourcePageUrl: string;
  /** must be a verified permission status before display */
  permission: "granted" | "unknown" | "denied";
}

export interface Unit {
  id: string;
  building: string;
  unit: string;
  neighborhood: string;
  beds: number;
  baths: number | null;
  sqft: number | null;
  floor: number | null;
  /** Explicit listing status only; omitted/null means not confirmed. Never infer from photos. */
  furnitureStatus?: FurnitureStatus | null;
  /** null = not measured or not listed */
  orientation: Orientation | null;
  obstructed: boolean | null;
  obstructionHeight: number | null;
  availability: string;
  offer: string | null;
  petPolicy: string | Unknown;
  parkingPolicy: string;
  amenities: string[];
  features: string[];
  /** null = no verified routing data (real listings) */
  commuteMin: number | null;
  /** neutral placeholder for real listings until permitted photos exist */
  photo: string;
  /** provenance: mock demo data or verified official listing data */
  dataSource?: "demo" | "official";
  /** official property website (real listings) */
  officialUrl?: string;
  /** stable building identifier shared by all units of one building (real listings) */
  buildingId?: string;
  /** verified street address of the building (real listings) */
  buildingAddress?: string;
  /** what the displayed rent represents (real listings) */
  priceBasis?: string;
  /** future permitted photo gallery; empty for now */
  photos?: UnitPhoto[];
  mapX: number;
  mapY: number;
  latitude?: number;
  longitude?: number;
  description?: string;
  cost: CostProfile;
  sunlightSummary: string;
  /** null = operator and ownership not verified for this listing */
  management: {
    owner: string;
    manager: string;
    scope: "Single-property operator" | "Multi-property operator";
    portfolio: number | Unknown;
    source: SourceLabel;
    date: string;
  } | null;
  building_info: {
    label: string;
    value: string;
    source: SourceLabel;
  }[];
  reviews: Review[];
  pois: Poi[];
  noiseNote: string | null;
  windows: { id: string; label: string; wall: Orientation; view: string }[];
}

export type SavedStatus =
  | "Considering"
  | "Tour planned"
  | "Toured"
  | "No longer interested";

export interface SavedUnit {
  unitId: string;
  status: SavedStatus;
  savedAt: string;
}

export interface Concern {
  id: string;
  unitId: string;
  topic: string;
  text: string;
  date: string;
  resolved: boolean;
  answer?: string | undefined;
  sourceRef?: string | undefined;
}

export interface Observation {
  id: string;
  unitId: string;
  date: string;
  time: string;
  weather: string;
  room: string;
  level: "Direct light" | "Indirect light" | "Little light";
  glare: boolean;
  obstructions: string;
  notes: string;
  photo?: string | undefined;
}

export type ChecklistStatus =
  | "To check"
  | "Confirmed"
  | "Concern"
  | "Still unanswered";

export interface ChecklistItem {
  id: string;
  topic: string;
  question: string;
  status: ChecklistStatus;
  answer: string;
  custom?: boolean | undefined;
  includeInCompare?: boolean | undefined;
}

export interface Tour {
  id: string;
  unitId: string;
  date: string;
  time: string;
  completed: boolean;
  rating: number | null;
  notes: string;
  checklist: ChecklistItem[];
}

export interface CostAssumptions {
  parkingOn: boolean;
  petOn: boolean;
  overrides: Partial<Record<"rent" | "requiredFees" | "utilities" | "insurance" | "parking" | "petRent", number>>;
  leaseMonths?: number | undefined;
}

export interface SunScenario {
  time: number;
  season: "winter" | "spring" | "summer" | "fall";
  orientation: Orientation;
  floor: number;
  obstructed: boolean;
  windowsOpenIds: string[];
  custom: boolean;
}

export interface Preferences {
  budget: number;
  moveIn: string;
  neighborhoods: string[];
  beds: number | null;
  baths: number | null;
  destination: string;
  commuteMode: "transit" | "drive" | "bike" | "walk";
  commuteMax: number;
  pets: boolean;
  parking: boolean;
  amenities: string[];
  priorities: string[];
}

export interface CommunityPost {
  id: string;
  scope: "building" | "neighborhood";
  buildingId: string;
  kind: "discussion" | "alert" | "marketplace";
  title: string;
  body: string;
  author: string;
  date: string;
  alertSource?: "Property-issued" | "Resident-reported" | undefined;
  alertActive?: boolean | undefined;
  price?: number | undefined;
  condition?: string | undefined;
  pickupArea?: string | undefined;
  sold?: boolean | undefined;
  photo?: string | undefined;
  reported?: boolean | undefined;
  mine?: boolean | undefined;
}

export interface FeedbackEntry {
  id: string;
  kind: string;
  description: string;
  reference: string;
  date: string;
}
