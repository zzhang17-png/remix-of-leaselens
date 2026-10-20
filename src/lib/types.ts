export type SourceLabel =
  | "Property-provided"
  | "Resident-reported"
  | "Estimated"
  | "Not yet verified"
  | "Your observation";

export type Orientation = "north" | "east" | "south" | "west";

export type Unknown = "unknown";

export interface CostProfile {
  rent: number;
  leaseMonths: number;
  requiredFees: number;
  parking: number | Unknown;
  petRent: number | Unknown;
  utilities: number;
  insurance: number;
  /** eligible rent credits keyed by 1-indexed lease month */
  credits: { month: number; amount: number }[];
  deposit: { refundable: number; nonrefundable: number };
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

export interface Unit {
  id: string;
  building: string;
  unit: string;
  neighborhood: string;
  beds: number;
  baths: number;
  sqft: number;
  floor: number;
  orientation: Orientation;
  obstructed: boolean;
  obstructionHeight: number;
  availability: string;
  offer: string | null;
  petPolicy: string | Unknown;
  parkingPolicy: string;
  amenities: string[];
  features: string[];
  commuteMin: number;
  photo: string;
  mapX: number;
  mapY: number;
  latitude?: number;
  longitude?: number;
  description?: string;
  cost: CostProfile;
  sunlightSummary: string;
  management: {
    owner: string;
    manager: string;
    scope: "Single-property operator" | "Multi-property operator";
    portfolio: number | Unknown;
    source: SourceLabel;
    date: string;
  };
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
