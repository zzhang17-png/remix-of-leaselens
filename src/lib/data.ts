import juniperPhoto from "@/assets/juniper.jpg";
import solanaPhoto from "@/assets/solana.jpg";
import olivePhoto from "@/assets/olive.jpg";
import { demoListings } from "./demo-listings";
import pilotDataset from "../../data/real-dtla/pilot-buildings.json";
import { realUnitsFromDataset, type PilotDataset } from "./real-data/adapter";
import type { CommunityPost, Preferences, Unit } from "./types";

/** Real-data mode is off unless VITE_REAL_DATA_ENABLED=true (e.g. `VITE_REAL_DATA_ENABLED=true bun run dev`). */
export const REAL_DATA_ENABLED = import.meta.env?.["VITE_REAL_DATA_ENABLED"] === "true";
/** Verified DTLA listings (unit-level, market-rate only). Built once from data/real-dtla. */
export const realUnits: Unit[] = realUnitsFromDataset(pilotDataset as unknown as PilotDataset);

export const DEMO_DESTINATION = "7th & Figueroa (demo workplace)";
export const DEMO_COMMUTE_MODE = "transit";

const mockUnits: Unit[] = [
  {
    id: "juniper-512",
    building: "Juniper House",
    unit: "512",
    neighborhood: "Historic Core",
    beds: 1,
    baths: 1,
    sqft: 720,
    floor: 5,
    orientation: "east",
    obstructed: false,
    obstructionHeight: 0,
    availability: "Available Oct 15",
    offer: null,
    petPolicy: "Cats and dogs under 40 lb, 2 max",
    parkingPolicy: "Assigned garage space, keyfob access",
    amenities: ["Package lockers", "Rooftop deck", "Gym", "Bike room", "In-unit laundry"],
    features: ["Corner windows", "In-unit laundry", "Quartz counters"],
    commuteMin: 15,
    photo: juniperPhoto,
    mapX: 33,
    mapY: 38,
    sunlightSummary: "Bright morning light, softer afternoons",
    noiseNote: null,
    cost: {
      rent: 2450,
      leaseMonths: 12,
      requiredFees: 55,
      parking: 180,
      petRent: 50,
      utilities: 140,
      insurance: 15,
      credits: [],
      deposit: { refundable: 700, nonrefundable: 325 },
    },
    management: {
      owner: "Juniper Core Holdings LLC",
      manager: "Bramble Residential",
      scope: "Multi-property operator",
      portfolio: 14,
      source: "Not yet verified",
      date: "2026-08-02",
    },
    building_info: [
      { label: "Amenity hours", value: "Gym and rooftop 6am–10pm", source: "Property-provided" },
      { label: "Packages", value: "Ground-floor lockers, 48-hour pickup window", source: "Property-provided" },
      { label: "Food delivery", value: "Couriers meet residents in the lobby", source: "Resident-reported" },
      { label: "Maintenance", value: "Online portal, 24-hour emergency line", source: "Property-provided" },
      { label: "Entry & security", value: "Fob entry, camera at both doors", source: "Property-provided" },
      { label: "Guest parking", value: "Two metered visitor stalls", source: "Resident-reported" },
      { label: "Leasing contact", value: "Leasing office, weekdays 9–6 (demo)", source: "Property-provided" },
    ],
    reviews: [
      {
        id: "jr1",
        author: "Resident in a 1-bed",
        standing: "Current resident",
        date: "2026-07-11",
        topic: "Packages",
        text: "Lockers have never been full for me. Deliveries are the easiest part of living here.",
        source: "Resident-reported",
      },
      {
        id: "jr2",
        author: "Moved out in spring",
        standing: "Former resident",
        date: "2026-03-28",
        topic: "Light",
        text: "Mornings were genuinely bright. By 3pm I was turning lamps on.",
        source: "Resident-reported",
      },
    ],
    pois: [
      { id: "jp1", name: "Historic Core Metro Portal", kind: "transit", distanceMi: 0.2, detail: "Two rail lines, demo schedule", source: "Estimated", date: "2026-08-01" },
      { id: "jp2", name: "Fifth Street Market", kind: "grocery", distanceMi: 0.3, detail: "Full grocery, open to 11pm", source: "Estimated", date: "2026-08-01" },
      { id: "jp3", name: "Corner Pantry", kind: "convenience", distanceMi: 0.1, detail: "24 hours", source: "Estimated", date: "2026-08-01" },
      { id: "jp4", name: "Lyric Elementary (demo)", kind: "school", distanceMi: 0.6, detail: "Public, K–5", source: "Estimated", date: "2026-08-01" },
    ],
    windows: [
      { id: "jw1", label: "Living room, east", wall: "east", view: "Open street corridor toward the rail portal" },
      { id: "jw2", label: "Bedroom, east", wall: "east", view: "Low rooflines and a courtyard tree" },
      { id: "jw3", label: "Kitchen, north", wall: "north", view: "Interior light well" },
    ],
  },
  {
    id: "solana-804",
    building: "Solana Court",
    unit: "804",
    neighborhood: "South Park",
    beds: 1,
    baths: 1,
    sqft: 850,
    floor: 8,
    orientation: "west",
    obstructed: false,
    obstructionHeight: 0,
    availability: "Available Nov 1",
    offer: "One-time $1,175 rent credit in month 2",
    petPolicy: "Cats only, 1 max",
    parkingPolicy: "Unassigned garage, first-come",
    amenities: ["Pool", "Coworking lounge", "Gym", "Courtyard grills"],
    features: ["Extra-wide living room", "Walk-in closet", "Balcony"],
    commuteMin: 25,
    photo: solanaPhoto,
    mapX: 62,
    mapY: 60,
    sunlightSummary: "Long afternoon and evening light",
    noiseNote: "Street noise reported on the west face, Fri–Sat nights",
    cost: {
      rent: 2350,
      leaseMonths: 12,
      requiredFees: 40,
      parking: 140,
      petRent: 40,
      utilities: 155,
      insurance: 15,
      credits: [{ month: 2, amount: 1175 }],
      deposit: { refundable: 600, nonrefundable: 250 },
      referralBonus: 300,
    },
    management: {
      owner: "Solana Court Partners",
      manager: "Solana Court Partners",
      scope: "Single-property operator",
      portfolio: 1,
      source: "Property-provided",
      date: "2026-07-19",
    },
    building_info: [
      { label: "Amenity hours", value: "Pool 8am–9pm, lounge 24 hours", source: "Property-provided" },
      { label: "Packages", value: "Handling process not yet described", source: "Not yet verified" },
      { label: "Food delivery", value: "Couriers use the garage door with a code", source: "Resident-reported" },
      { label: "Maintenance", value: "Phone and email requests", source: "Property-provided" },
      { label: "Entry & security", value: "Lobby attendant weekday evenings", source: "Resident-reported" },
      { label: "Guest parking", value: "Not confirmed", source: "Not yet verified" },
      { label: "Leasing contact", value: "On-site office, by appointment (demo)", source: "Property-provided" },
    ],
    reviews: [
      {
        id: "sr1",
        author: "Eighth-floor resident",
        standing: "Current resident",
        date: "2026-06-04",
        topic: "Noise",
        text: "Weekend nights on the west side get loud. Windows help, but you hear the street.",
        source: "Resident-reported",
      },
      {
        id: "sr2",
        author: "Former resident",
        standing: "Former resident",
        date: "2026-01-22",
        topic: "Space",
        text: "The living room fit a full sectional and a desk without feeling crowded.",
        source: "Resident-reported",
      },
    ],
    pois: [
      { id: "sp1", name: "South Park Transit Plaza", kind: "transit", distanceMi: 0.5, detail: "Bus hub, demo schedule", source: "Estimated", date: "2026-08-01" },
      { id: "sp2", name: "Olive Street Grocers", kind: "grocery", distanceMi: 0.4, detail: "Mid-size grocery", source: "Estimated", date: "2026-08-01" },
      { id: "sp3", name: "Flower St. Roadwork", kind: "construction", distanceMi: 0.15, detail: "Utility trenching, weekday daytime work", source: "Resident-reported", date: "2026-08-14", status: "Active through Dec (reported)" },
      { id: "sp4", name: "Grandview Middle (demo)", kind: "school", distanceMi: 0.8, detail: "Public, 6–8", source: "Estimated", date: "2026-08-01" },
    ],
    windows: [
      { id: "sw1", label: "Living room, west", wall: "west", view: "Open sky over low warehouses" },
      { id: "sw2", label: "Bedroom, west", wall: "west", view: "Street frontage, traffic below" },
      { id: "sw3", label: "Kitchen, south", wall: "south", view: "Courtyard and pool deck" },
    ],
  },
  {
    id: "olive-306",
    building: "Olive Yard",
    unit: "306",
    neighborhood: "Fashion District edge",
    beds: 1,
    baths: 1,
    sqft: 680,
    floor: 3,
    orientation: "south",
    obstructed: true,
    obstructionHeight: 40,
    availability: "Available Oct 1",
    offer: "$2,200 rent credit in months 1 and 2",
    petPolicy: "unknown",
    parkingPolicy: "Garage across the alley, waitlist",
    amenities: ["Courtyard", "Laundry room", "Storage cages"],
    features: ["High ceilings", "Original brick", "Deep closet"],
    commuteMin: 30,
    photo: olivePhoto,
    mapX: 46,
    mapY: 78,
    sunlightSummary: "South-facing but blocked by the building opposite",
    noiseNote: "Alley deliveries early mornings, resident-reported",
    cost: {
      rent: 2200,
      leaseMonths: 12,
      requiredFees: 70,
      parking: 160,
      petRent: "unknown",
      utilities: 130,
      insurance: 15,
      credits: [
        { month: 1, amount: 2200 },
        { month: 2, amount: 2200 },
      ],
      deposit: { refundable: 500, nonrefundable: 400 },
    },
    management: {
      owner: "Not yet verified",
      manager: "Yardline Property Group",
      scope: "Multi-property operator",
      portfolio: "unknown",
      source: "Not yet verified",
      date: "2026-08-09",
    },
    building_info: [
      { label: "Amenity hours", value: "Laundry room 6am–11pm", source: "Property-provided" },
      { label: "Packages", value: "Left at unit doors", source: "Resident-reported" },
      { label: "Food delivery", value: "Couriers buzz the unit", source: "Resident-reported" },
      { label: "Maintenance", value: "Elevator out of service since Aug 20 (reported)", source: "Resident-reported" },
      { label: "Entry & security", value: "Keypad at the alley door", source: "Property-provided" },
      { label: "Guest parking", value: "Street only", source: "Resident-reported" },
      { label: "Leasing contact", value: "Off-site manager, email only (demo)", source: "Property-provided" },
    ],
    reviews: [
      {
        id: "or1",
        author: "Third-floor resident",
        standing: "Current resident",
        date: "2026-08-21",
        topic: "Maintenance",
        text: "The elevator has been down for a while. Three flights with groceries most days.",
        source: "Resident-reported",
      },
      {
        id: "or2",
        author: "Resident since spring",
        standing: "Current resident",
        date: "2026-05-05",
        topic: "Light",
        text: "It faces south but the building across the yard takes most of it until midday.",
        source: "Resident-reported",
      },
    ],
    pois: [
      { id: "op1", name: "Ninth St. Station", kind: "transit", distanceMi: 0.7, detail: "One rail line, demo schedule", source: "Estimated", date: "2026-08-01" },
      { id: "op2", name: "Yard Market", kind: "grocery", distanceMi: 0.6, detail: "Small grocer, closes 9pm", source: "Estimated", date: "2026-08-01" },
      { id: "op3", name: "Alley Mart", kind: "convenience", distanceMi: 0.05, detail: "7am–midnight", source: "Estimated", date: "2026-08-01" },
      { id: "op4", name: "Olive Yard tower site", kind: "construction", distanceMi: 0.1, detail: "12-story build across the yard", source: "Resident-reported", date: "2026-08-18", status: "Framing, schedule not published" },
    ],
    windows: [
      { id: "ow1", label: "Living room, south", wall: "south", view: "Facing brick wall across the yard" },
      { id: "ow2", label: "Bedroom, south", wall: "south", view: "Partial sky above the opposite roofline" },
      { id: "ow3", label: "Kitchen, east", wall: "east", view: "Service alley" },
    ],
  },
  ...demoListings,
];

/** Active inventory: mock demo data by default, verified real data when REAL_DATA_ENABLED. */
export const units: Unit[] = REAL_DATA_ENABLED ? realUnits : mockUnits;

export function getUnit(id: string): Unit | undefined {
  return units.find((u) => u.id === id);
}

export const defaultPreferences: Preferences = {
  budget: 2800,
  moveIn: "2026-10-15",
  neighborhoods: [],
  beds: 1,
  baths: 1,
  destination: DEMO_DESTINATION,
  commuteMode: "transit",
  commuteMax: 30,
  pets: false,
  parking: false,
  amenities: [],
  priorities: ["cost", "light", "quiet"],
};

export const PRIORITY_OPTIONS = [
  "cost",
  "light",
  "quiet",
  "space",
  "commute",
  "walkability",
  "pets",
  "amenities",
];

export const AMENITY_OPTIONS = [
  "Package lockers",
  "Gym",
  "Pool",
  "In-unit laundry",
  "Rooftop deck",
  "Bike room",
  "Coworking lounge",
  "Courtyard",
  "Storage cages",
  "Laundry room",
  "Courtyard grills",
];

export const seedCommunity: CommunityPost[] = [
  {
    id: "c1",
    scope: "building",
    buildingId: "olive-306",
    kind: "alert",
    title: "Elevator out of service",
    body: "Reported down since Aug 20. No repair date posted in the lobby yet.",
    author: "Demo resident",
    date: "2026-08-21",
    alertSource: "Resident-reported",
    alertActive: true,
  },
  {
    id: "c2",
    scope: "building",
    buildingId: "juniper-512",
    kind: "alert",
    title: "Water shutoff, Thursday 9am–1pm",
    body: "Riser maintenance on floors 4–7. Notices posted at both elevators.",
    author: "Bramble Residential",
    date: "2026-09-08",
    alertSource: "Property-issued",
    alertActive: false,
  },
  {
    id: "c3",
    scope: "building",
    buildingId: "solana-804",
    kind: "discussion",
    title: "How loud is the west side on weekends, really?",
    body: "Considering 804. Anyone on that face willing to describe a normal Friday night?",
    author: "Demo neighbor",
    date: "2026-09-02",
  },
  {
    id: "c4",
    scope: "neighborhood",
    buildingId: "juniper-512",
    kind: "discussion",
    title: "Best grocery run on foot from the Historic Core",
    body: "Fifth Street Market is the reliable one. Corner Pantry for late nights.",
    author: "Demo neighbor",
    date: "2026-08-30",
  },
  {
    id: "c5",
    scope: "building",
    buildingId: "juniper-512",
    kind: "marketplace",
    title: "Standing desk, walnut top",
    body: "Electric height adjust, works perfectly. Pickup in the lobby.",
    author: "Demo resident",
    date: "2026-09-05",
    price: 140,
    condition: "Good",
    pickupArea: "Historic Core lobby",
    sold: false,
  },
  {
    id: "c8",
    scope: "building",
    buildingId: "juniper-512",
    kind: "discussion",
    title: "Morning light on the east side is the real thing",
    body: "If you work late mornings at home, the 5th floor east units are bright until about 11.",
    author: "Demo resident",
    date: "2026-09-12",
  },
  {
    id: "c9",
    scope: "neighborhood",
    buildingId: "juniper-512",
    kind: "alert",
    title: "Sidewalk closure on 5th",
    body: "Crews closed the north sidewalk for two blocks. Crossing is signed.",
    author: "Demo neighbor",
    date: "2026-09-09",
    alertSource: "Resident-reported",
    alertActive: true,
  },
  {
    id: "c10",
    scope: "neighborhood",
    buildingId: "olive-306",
    kind: "discussion",
    title: "Anywhere quiet to work nearby?",
    body: "The library branch on 8th has desks and is rarely full before noon.",
    author: "Demo neighbor",
    date: "2026-09-06",
  },
  {
    id: "c11",
    scope: "building",
    buildingId: "solana-804",
    kind: "marketplace",
    title: "Desk lamp and floor lamp",
    body: "Both warm-white, barely used.",
    author: "Demo resident",
    date: "2026-09-07",
    price: 35,
    condition: "Like new",
    pickupArea: "South Park lobby",
    sold: false,
  },
  {
    id: "c6",
    scope: "neighborhood",
    buildingId: "solana-804",
    kind: "marketplace",
    title: "Two dining chairs",
    body: "Light oak, one small scuff.",
    author: "Demo neighbor",
    date: "2026-09-01",
    price: 60,
    condition: "Fair",
    pickupArea: "South Park",
    sold: true,
  },
  {
    id: "c7",
    scope: "neighborhood",
    buildingId: "olive-306",
    kind: "alert",
    title: "Night work at the tower site",
    body: "Crews were on site past 9pm twice this week.",
    author: "Demo neighbor",
    date: "2026-09-10",
    alertSource: "Resident-reported",
    alertActive: true,
  },
];

export const CHECKLIST_TOPICS = [
  "light",
  "noise",
  "views",
  "measurements",
  "maintenance",
  "packages",
  "parking",
  "pets",
  "fees & concessions",
];

export function generateChecklist(unitId: string): {
  topic: string;
  question: string;
}[] {
  const unit = getUnit(unitId);
  if (!unit) return [];
  const items: { topic: string; question: string }[] = [
    { topic: "light", question: "Which rooms still get direct light in the late afternoon?" },
    { topic: "views", question: "What is actually visible from each window?" },
    { topic: "measurements", question: "Measure the living room wall for a sofa." },
    { topic: "fees & concessions", question: "Confirm every required monthly fee in writing." },
  ];
  if (unit.petPolicy === "unknown")
    items.push({ topic: "pets", question: "What is the pet policy and is there pet rent?" });
  if (unit.noiseNote)
    items.push({ topic: "noise", question: "How loud is it on a weekend night?" });
  const packages = unit.building_info.find((b) => b.label === "Packages");
  if (packages?.source === "Not yet verified")
    items.push({ topic: "packages", question: "How are packages received and stored?" });
  if (unit.parkingPolicy.toLowerCase().includes("waitlist"))
    items.push({ topic: "parking", question: "How long is the parking waitlist right now?" });
  if (unit.building_info.some((b) => b.value.toLowerCase().includes("out of service")))
    items.push({ topic: "maintenance", question: "When will the elevator be repaired?" });
  return items;
}
