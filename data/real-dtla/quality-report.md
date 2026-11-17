# DTLA dataset quality report (v0.4, final verification)

Collected: 2026-11-16. Data files: `pilot-buildings.json` (schema `pilot-0.3`, updated with validation and image coverage), `image-metadata.json` (metadata only). Not integrated into LeaseLens. Mock listings unchanged.

## Headline

- **Qualifying: 19 of target 20. Shortfall: 1.**
- **Change from v0.3:** Jia Apartments (Chinatown) moved to pending. Its address is on N. Broadway, and one source places Chinatown's north edge at North Broadway. The boundary could not be confirmed, so it is not counted.
- **Pending or excluded: 12** (listed below).

## Part 1: Image research

**Policy:** metadata only. No image was downloaded, copied, hotlinked, or embedded. Reuse permission is `unknown` for every image, so none may appear in LeaseLens until the operator grants permission or the image is licensed. Categories come from alt text and are not visually verified.

Records: **512** across all 19 qualifying buildings. Stored in `image-metadata.json`, with building ID, image URL, category, caption (alt text), source page, floor-plan association, permission, and handling.

| Building | Exterior/cover | Interior | Amenity | Floor plan | Rendering | Unlabeled |
|---|---|---|---|---|---|---|
| AVA Arts District | 2 | 0 | 1 | 5 | 1 | 80 |
| AVA Little Tokyo | 0 | 0 | 1 | 4 | 0 | 12 |
| Hikari | 1 | 10 | 0 | 0 | 0 | 5 |
| Sakura Crossing | 2 | 10 | 0 | 0 | 0 | 4 |
| Artisan on 2nd | 1 | 12 | 0 | 0 | 0 | 4 |
| Milano Lofts | 2 | 11 | 0 | 0 | 0 | 4 |
| Pegasus | 3 | 10 | 0 | 0 | 0 | 4 |
| STOA | 2 | 10 | 0 | 49 | 0 | 4 |
| South Park by Windsor | 2 | 0 | 0 | 0 | 0 | 0 (+1 og cover) |
| Olympic by Windsor | 0 | 1 | 0 | 0 | 0 | 0 (+1 og cover) |
| Renaissance Tower | 0 | 0 | 0 | 1 | 0 | 0 (+1 og cover) |
| 717 Olympic | 0 | 34 | 0 | 0 | 0 | 0 (+1 og cover) |
| AMP Lofts | 3 | 23 | 0 | 0 | 0 | 0 (+1 og cover) |
| Aliso | 1 | 28 | 0 | 0 | 0 | 1 (+1 og cover) |
| Alloy | 0 | 0 | 0 | 0 | 27 | 0 (+1 og cover) |
| The Eden | 0 | 1 | 0 | 0 | 29 | 0 (+1 og cover) |
| THEA at Metropolis | 0 | 30 | 0 | 0 | 0 | 0 (+1 og cover) |
| Garey Building | 0 | 31 | 0 | 0 | 0 | 0 (+1 og cover) |
| Circa LA | 0 | 22 | 0 | 0 | 0 | 0 (+1 og cover) |

**Coverage observations**
- **Usable for the LeaseLens card (exterior or cover):** 17 buildings have an exterior or og cover. Little Tokyo AVA has none.
- **Exterior or cover that is a rendering, not a photo:** Alloy and The Eden. Their covers are artist renderings.
- **Floor plans:** STOA has 49 plan images. File names give a plan code and size (for example `S3-631sf` = plan S3, 631 sq ft), which is a filename-only association, not verified against the page. AVA Arts has 5, and the filename suggests a 415–421 sq ft studio, Finish II, which is an inference. Renaissance Tower has 1.
- **Windsor cover images** are community photos, and their sources do not say which property they show. Treat as unverified.
- **Unlabeled photos:** AVA Arts has 80 dated photos with no category. They need visual review before use.
- **Generic images excluded:** loading icons, award badges, and lifestyle stock-style photos of people were dropped.

## Part 2: Final validation

### DTLA boundary

| Building group | Result | Basis |
|---|---|---|
| Arts District: AVA Arts, Artisan, Garey, AMP, Alloy, Aliso | Accepted | Sources agree the Arts District lies between Alameda St and the LA River. You named it as acceptable. Addresses are on E./S. Santa Fe, E. 2nd, E. 3rd, and E. Industrial. |
| Little Tokyo, Financial District, South Park, Downtown | Accepted by neighborhood name | Neighborhood recognized as DTLA. Planning-polygon check was not done. |
| Jia Apartments (Chinatown) | **Pending** | Address on N. Broadway; one source places the north edge at N. Broadway. Not confirmed. |
| Mozaic at Union Station | **Excluded** | Sources place Union Station east of Alameda, in Central City North, and the Downtown Neighborhood Council excludes it. |

**Consistency note.** The Arts District also lies east of Alameda, the same side as Union Station. I include the Arts District because you named it. I exclude Union Station because the sources place it outside downtown and no address-level boundary confirms otherwise. If you want the two treated the same way, tell me, and I will apply one rule to both.

### Address and coordinate agreement

- **Greystar (8 buildings):** coordinates from the property page match the search-JSON coordinates exactly for all 8.
- **Equity, AvalonBay, Windsor (11 buildings):** coordinates come from each page's structured data. No second source was available, so the check is a bounding-box test only. All 19 fall inside lat 34.03–34.07 and lon −118.27 to −118.23.
- **No geocoder was used**, so address-to-coordinate distance was not measured.

### Stale or uncertain prices

| Building | Issue |
|---|---|
| **Circa LA** | Floor-plan page footer dated May 25, 2025. Search-JSON 3BR price is newer but undated. Only a 3BR price is available; no 1BR or 2BR. |
| **South Park by Windsor** | Fee footnote dated Nov 17, 2026, one day after collection. Verify before use. |
| **Milano Lofts** | Headline studio $1,780 conflicts with unit tiles starting at $1,985. Both recorded. 1BR and 2BR "Coming soon". |
| **Hikari** | Earlier delegated read showed a $2,058 studio not present in the current extraction. Current extraction used. |
| **Sakura Crossing** | Studio starting price is income-restricted. Not a market price. |
| **AVA Arts and AVA Little Tokyo** | Unit prices are base rent for new move-ins per the page, from a delegated read; a truncated section was summarized. |
| **All Equity and AvalonBay rents** | Pages carry no as-of date. Recorded as collected 2026-11-16. |

### Separation of price types

- **Unit-level rents** are in `unit_listings`: Equity tiles, AvalonBay cards, and Greystar's featured unit.
- **Floor-plan starting prices** are in `floor_plan_starting_from`. They are not prices for a specific unit.
- **Marketing prices** are labeled separately: "from" card prices (717 Olympic), struck-through specials (AVA Arts "$2,220 struck to $2,070"), and "up to 1 month free" (Hikari).
- **Windsor** prices are "Total Monthly Leasing Price … starting at". Greystar unit `ec_price` is also a total monthly leasing price, consistent with base plus required fees on each record checked.

### Income-restricted units

- **Sakura Crossing:** two studios at $1,077 flagged `income_restricted: true`. Restriction basis: "Income Restrictions Apply" in the delegated read. The page also has an "Income Restricted Apartment Homes Available" program block. Verify per unit.
- **Hikari:** the same program block appears, but no unit is labeled. Restriction status is unknown. Units must not be presented as market-rate without confirmation.
- Eligibility requirements (income limits, household size) are not on the pages I read and are not recorded.

### Missing fields (19 qualifying buildings)

| Field | Present | Missing |
|---|---|---|
| Unit-level rows | 16 | Three Windsor buildings (floor-plan starts only) |
| Floor-plan starting price | 12 | Seven Greystar featured-unit buildings |
| Square footage | 9 | Windsor (3), Greystar (7) |
| Availability dates or status | 8 | Windsor (3), Greystar (7), 717 Olympic |
| Amenities | 6 | Milano, Pegasus, STOA, Windsor (3), Greystar (7) |
| Pet policy | **0** | All 19 |
| Parking policy | **1** | 18 |
| Fees | 9 | Equity (7), Windsor Olympic and Renaissance |

Greystar "fees" are only the required monthly fee on the featured unit, not a full schedule.

## Pending and excluded (12)

| Name | Status | Reason |
|---|---|---|
| Jia Apartments | Pending (boundary) | 639 N. Broadway; Chinatown north edge unconfirmed. Unit data kept in record. |
| Mozaic at Union Station | Pending/excluded | Union Station, not confirmed inside DTLA. |
| Park East | Excluded | Official page: "Lincoln Heights and Chinatown". Lincoln Heights is outside DTLA. |
| Be DTLA | Excluded | Official page: "Westlake". Excluded by rule. |
| The Griffin on Spring | Pending | Holland; no official leasing site found. |
| The Grace on Spring | Pending | No official leasing site found. |
| Park Fifth | Excluded | No address on official page. |
| Trademark | Excluded | No number or ZIP. |
| South Park Lofts URL | Excluded | Generic search page. |
| La Plaza Village URL | Excluded | Generic search page. |
| Skye at Bunker Hill | Pending | Essex returned HTTP 429. |
| Other Greystar LA properties | Excluded | Outside DTLA ZIPs. |

## Integration plan (not yet implemented)

### Current photo handling in LeaseLens

- `Unit.photo` is a required `string` (`src/lib/types.ts:66`).
- Demo photos are bundled imports (`src/lib/data.ts` imports `juniper.jpg`, `solana.jpg`, `olive.jpg`; `demo-listings.ts` imports four `demo-*.jpg`).
- Three render sites read `unit.photo` directly with no fallback:
  - `src/components/UnitCard.tsx:44` (card; has a hardcoded "Demo Data" badge)
  - `src/routes/unit.$unitId.tsx:82` (detail header)
  - `src/routes/compare.tsx:291` (comparison column; labeled "Demo Data")

### Schema mapping (real record → `Unit`)

| `Unit` field | Real source | Handling for unknown |
|---|---|---|
| `id` | `building_id` plus listing ref or plan | Stable, prefixed `dtla-` |
| `building`, `neighborhood` | `name`, `neighborhood.value` | Required |
| `unit` | `listing_ref` if present, else plan label | Show "Floor plan" when no unit number |
| `beds`, `baths`, `sqft` | Unit row, or floor-plan type | `number \| null`. Null means "not listed". |
| `floor`, `orientation`, `obstructed`, `obstructionHeight` | Mostly unknown | Make optional. Sunlight simulator shows "not measured". |
| `availability` | `availability.value` or dates | Use "Not listed" when absent |
| `offer` | Special text (Hikari, AVA struck price) | `null` when none |
| `petPolicy`, `parkingPolicy` | Mostly missing | Existing `"unknown"` literal |
| `amenities`, `features` | Amenity list | Empty array when absent. Do not fill from demo text. |
| `commuteMin` | No routing data | Make optional. Search must not invent minutes (AGENTS.md). |
| `photo` | Image metadata only | Make optional; see photo plan below |
| `mapX`, `mapY` | Derived from `latitude`/`longitude` within the LA bounding box | Required by the map; computed in the adapter |
| `latitude`, `longitude` | Official coordinates | Direct |
| `cost` | Rent, required fees, deposits (mostly unknown) | Nullable fields. `computeCost` must mark totals incomplete. |
| `management`, `building_info`, `reviews`, `pois`, `windows` | Not collected | Empty or "not collected", with source labels |
| `description` | None written | Omit. Do not invent. |

Two type changes are needed before integration: `Unit` fields become nullable or optional, and `computeCost` must mark totals as incomplete when any component is unknown. This matches your decision (a).

### Photo handling without fake or unauthorized images

1. Make `photo` optional. Keep the existing bundled demo images for mock data only.
2. For real buildings, render a neutral placeholder: a gray panel with the text "Photo not yet licensed." It must not show stock or another building's image.
3. Separate real and mock rendering. Remove or condition the "Demo Data" badges on `UnitCard` and `compare` so real records do not carry the label.
4. Only add an image once permission is confirmed. Store the approved file in the repo's assets, with a recorded source and license in the data. Do not hotlink operator CDNs in production.
5. Where a floor plan is approved, show it as a plan association only, not as a unit photo.

### Switch from mock to real data

1. Add a `REAL_DATA_ENABLED` flag, defaulting to mock.
2. Write `src/lib/real-data/adapter.ts` that maps the JSON to `Unit[]`. Keep the existing `units` export shape so existing imports still work.
3. Update the ~60 test references to mock IDs, or point tests at a fixture file that keeps the mock IDs.
4. Update `seedCommunity` building IDs to real IDs (behind the same flag).
5. Verify Discover, map, detail, Compare, Saved, and AI search in the browser, plus `bun test` and the type checker.
6. Only after review: decide whether to retire the mock data. Do not delete it in this change.

## Open issues

1. **Jia boundary:** confirm Chinatown's DTLA status. If confirmed, it becomes the 20th building.
2. **Arts District vs Union Station:** one consistent rule for east-of-Alameda areas.
3. **Pet and parking policies:** missing for almost all 19. Needs operator contact or a leasing check.
4. **Greystar floor plans and prices:** JavaScript-rendered. A browser-based read would add floor-plan starts and square footage.
5. **Windsor floor-plan pages:** same JavaScript issue.
6. **Circa LA:** verify current 1BR and 2BR prices and the page date.
7. **Image permissions:** all unknown. Request permission from each operator, or license.
8. **Availability freshness:** every snapshot changes daily. Needs a refresh rule before display.

## Access and method

- Pages read: AvalonBay, Equity Apartments, Windsor, Greystar (property pages and search pages), Bozzuto (for exclusions).
- Direct HTTP requests and a delegated fetch. Claude in Chrome was not available in this session.
- robots.txt checked for avaloncommunities.com, equityapartments.com, windsorcommunities.com, greystar.com.
- Essex returned HTTP 429 and was not retried.
- No CAPTCHA, login, or anti-bot bypass was attempted.
- No images were downloaded.
