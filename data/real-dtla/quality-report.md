# DTLA dataset quality report (v0.3)

Collected: 2026-11-16. Data: `data/real-dtla/pilot-buildings.json` (schema `pilot-0.3`). Not integrated into LeaseLens. Mock listings unchanged.

## Headline

- **Target:** 20 verified DTLA buildings.
- **Qualifying:** 20. **Shortfall:** 0.
- **Excluded or pending:** 11 (listed below with reasons).
- **Verification standard:** unchanged from earlier versions. Address, official URL, and coordinates must come from the official source, and the price must be labeled by type. Availability dates are recorded where available but are not required.

| Status | Count | Meaning |
|---|---|---|
| `passes_unit_rows` | 9 | Multiple unit-level rows from the official static page |
| `passes_featured_unit` | 7 | One featured unit per building from the official search JSON, plus card-level starting prices where shown |
| `passes_featured_unit_stale_page_footer` | 1 | Circa LA. Unit price is current per the search JSON, but the floor-plan page footer is dated May 2025 |
| `passes_floor_plan_starting` | 3 | Labeled "Total Monthly Leasing Price … starting at" floor-plan prices from the official home page. No unit rows |

## Qualifying buildings

| # | Building | Address | ZIP | Neighborhood (source) | Price coverage | Unit-level data | Status |
|---|---|---|---|---|---|---|---|
| 1 | AVA Arts District | 1540 E. Industrial St | 90021 | Arts District | Floor-plan base-rent starts: studio $2,070, 1BR $2,690, 2BR $3,295. Six unit listings | 6 listings with sq ft and dates (18 available, subset captured) | Pass (direct address check) |
| 2 | AVA Little Tokyo | 236 S. Los Angeles St | 90012 | Little Tokyo | Starts: 1BR $2,580, 2BR $2,880, 3BR+ $3,817. Six unit listings | 6 listings with sq ft and dates | Pass (direct address check) |
| 3 | Hikari Apartments | 375 East 2nd St | 90012 | Little Tokyo | Starts: studio $2,007, 1BR $2,519, 2BR $3,106 | 5 unit tiles with sq ft, floor, date | Pass. Income-restriction program present; unit status unknown |
| 4 | Sakura Crossing | 235 South San Pedro St | 90012 | Little Tokyo | Starts: studio $1,077 (**income-restricted**), 1BR $2,283, 2BR $3,005 | 9 unit tiles; 2 restricted $1,077 studios | Pass. Restricted units flagged |
| 5 | Artisan on 2nd | 601 E. 2nd St | 90012 | Arts District | Starts: 1BR $2,527, 2BR $3,015. No studios listed | 6 unit tiles | Pass |
| 6 | Jia Apartments | 639 N. Broadway | 90012 | Chinatown | Starts: studio $1,796, 1BR $2,180, 2BR $3,309 | 8 unit tiles | Pass. DTLA by neighborhood (see notes) |
| 7 | Milano Lofts | 609 S. Grand Ave | 90017 | Financial District | Studio $1,780+ headline; unit tiles start at $1,985. 1BR and 2BR "Coming soon" | 4 unit tiles | Pass. Headline/tile conflict noted |
| 8 | Pegasus Apartments | 612 S. Flower St | 90017 | Financial District | Starts: studio $1,819, 1BR $1,955, 2BR $2,460 | 20 unit tiles | Pass |
| 9 | STOA Apartments | 222 S Main St | 90012 | Little Tokyo | Starts: studio $1,950, 1BR $2,555, 2BR $3,150 | 9 unit tiles | Pass |
| 10 | South Park by Windsor | 939 South Hill St | 90015 | South Park | Total Monthly Leasing Price starts: studio $1,896, 1BR $2,120, 2BR $2,983 | None in static HTML | Pass (floor-plan starts). Earlier $3,250 alt-text value superseded |
| 11 | Olympic by Windsor | 936 S. Olive St | 90015 | Downtown / South Park (page title) | Total Monthly Leasing Price starts: 1BR $2,165, 2BR $3,086 | None | Pass (floor-plan starts). Studio not listed |
| 12 | Renaissance Tower by Windsor | 501 W. Olympic Blvd | 90015 | Downtown / South Park area | Total Monthly Leasing Price starts: studio $1,968, 1BR $1,968, 2BR $2,425 | None (floor-plan page JavaScript-rendered) | Pass (floor-plan starts) |
| 13 | 717 Olympic (Greystar) | 717 W Olympic Blvd | 90015 | South Park (Greystar grouping) | Card: "12 month lease from $2,598"; "Base rent from $2,589". Featured 1BR total $3,645.98 | 1 featured unit | Pass (featured unit) |
| 14 | AMP Lofts (Greystar) | 695 S Santa Fe Ave | 90021 | Arts District (Greystar grouping) | Featured 1BR total $3,719.39 (base $3,675) | 1 featured unit | Pass (featured unit) |
| 15 | Aliso Apartments (Greystar) | 950 E 3rd St | 90013 | Little Tokyo / Arts District (Greystar grouping) | Featured 1BR total $3,135.18 (base $3,098) | 1 featured unit | Pass (featured unit) |
| 16 | Alloy (Greystar) | 525 S Santa Fe Ave | 90013 | Arts District (Greystar grouping) | Featured 1BR total $3,508.39 (base $3,500) | 1 featured unit | Pass (featured unit) |
| 17 | The Eden (Greystar) | 1340 S Hill St | 90015 | South Park (Greystar grouping) | Featured 1BR total $2,644.48 (base $2,633) | 1 featured unit | Pass (featured unit) |
| 18 | THEA at Metropolis (Greystar) | 1000 W 8th St | 90017 | Downtown / South Park (Greystar grouping) | Featured 3BR total $5,962.00 (base $5,948) | 1 featured unit | Pass (featured unit) |
| 19 | Garey Building (Greystar) | 905 E 2nd St | 90012 | Arts District | Featured 1BR total $2,586.48 (base $2,578) | 1 featured unit | Pass (featured unit). Upgraded from excluded |
| 20 | Circa LA Apartments (Greystar) | 1200 S Figueroa | 90015 | South Park | Featured 3BR total $14,776.58 (base $14,726). No 1BR/2BR prices | 1 featured unit | Pass, stale page footer (May 2025) |

Availability dates appear for buildings 1–9 only. Greystar's search JSON has no dates; Windsor's pages show none.

## Corrections to earlier versions

- **Milano Lofts (v0.2).** I had recorded 1BR $1,955+ and 2BR $2,460+. Those values came from the nearby-properties block, not from Milano's own page. Milano's own page shows both as "Coming soon". Removed.
- **Pegasus and STOA (v0.2).** Their starting prices were correct, but their unit rows came from a regex sweep. v0.3 uses the full unit tiles (20 and 9).
- **Hikari (v0.2).** A delegated read listed a $2,058 studio and $3,108 2BR. The current extraction shows 5 tiles, and the $2,058 studio is not among them. v0.3 uses the 5 tiles.
- **Sakura Crossing (v0.2).** The $1,077 studio was recorded as a general starting price. v0.3 flags both $1,077 units as income-restricted and states that the $1,994 studio is the lowest market-rate studio on the page.
- **Garey Building (v0.2 excluded).** Its page shows no prices, but the official Greystar search JSON gives a current 1BR unit. It now passes as a featured unit.
- **Circa LA (v0.2 held).** The search JSON gives a current 3BR unit price. The floor-plan page footer is still dated May 2025, so the record is flagged.
- **South Park by Windsor (v0.2 held).** Its home page has labeled starting prices. The earlier $3,250 alt-text value is superseded.
- **AVA Arts District address.** The 1580 conflict is resolved: the official HTML reads 1540 E. Industrial St. A second search result gave 668 S. Alameda for the same project name. It is not the official address and is not used.

## Price basis

- **Greystar** `ec_price` is the total monthly leasing price. In every record checked, `ec_price − required monthly fees = min_price (base rent)`. This is an internal consistency check of the official JSON, not confirmation from a separate source.
- **Windsor** labels its prices "Total Monthly Leasing Price … starting at", which includes base rent and mandatory monthly costs.
- **AvalonBay and Equity** unit tiles and cards show a rent. Equity's page does not state whether it is base rent or total. Recorded as `listed_rent_basis_not_stated_on_page`.
- **Floor-plan starts** are not prices for a specific unit. They are kept in `floor_plan_starting_from` and are not presented as available-unit prices.

## Income-restricted units

- **Sakura Crossing:** two studios at $1,077 (470 sq ft, available 11/21/2026 and 12/12/2026), marked "Income Restrictions Apply" in the delegated read. Flagged `income_restricted: true`. The page also has an "Income Restricted Apartment Homes Available" program block.
- **Hikari:** the same program block is present, but no unit is labeled. Restriction status is unknown. Do not treat its units as market-rate without checking.

## Excluded or pending (11)

| Name | Address | Status | Reason |
|---|---|---|---|
| Mozaic at Union Station | 888 N Alameda St, 90012 | Pending, excluded | Official page says "Downtown LA", but the address could not be confirmed inside the DTLA boundary. Planning sources place Union Station east of Alameda, in Central City North. The merged Downtown plan boundary map was not found. |
| Park East | 200 Mesnager St, 90012 | Excluded | Official page says "Lincoln Heights and Chinatown". Lincoln Heights is outside DTLA. |
| Be DTLA Apartments | 1120 W 6th St, 90017 | Excluded | Official page says "Westlake, CA". Westlake is excluded. |
| The Griffin on Spring | 755 S Spring St, 90014 (third-party) | Pending | Holland developer; no official leasing site found. |
| The Grace on Spring | 732 S Spring St, 90014 (Zillow) | Pending | No official leasing site found. |
| Park Fifth | No address on official page | Excluded | No address, prices, or availability. |
| Trademark | "Trademark on Hill Street" only | Excluded | No number or ZIP, prices, or availability. |
| South Park Lofts (Greystar URL) | — | Excluded | URL returns a generic search page. |
| La Plaza Village (Greystar p_15596) | — | Excluded | URL returns a generic search page. |
| Skye at Bunker Hill | 234 S Figueroa St (aggregator) | Pending | Official Essex domain returned HTTP 429. Not retried. |
| Other Greystar LA properties | Various | Excluded | Outside DTLA ZIPs (Koreatown, Hollywood, Mid-City, Westside, Sepulveda, Venice, NoHo, Mar Vista, Eastway, ARQ, Linea, Lilian, and others) |

## Judgment calls for you to confirm

1. **Jia Apartments (Chinatown).** Included because Chinatown is a recognized DTLA neighborhood. I did not check the planning boundary.
2. **AVA Arts District neighborhood.** One aggregator says Central City East. The official page says Arts District. ZIP is 90021. I did not check the planning boundary.
3. **Greystar "neighborhood" labels** come from Greystar's own search groupings, not a boundary check.
4. **Mozaic at Union Station** is excluded under your rule. If you decide the merged Downtown plan includes it, it becomes a 21st candidate.

## Missing fields (by type)

- **Square footage:** missing for all Greystar and Windsor buildings. Present for buildings 1–9 unit rows.
- **Pet policies:** missing for almost every building. Only "pet friendly" labels or fee lines appear. Windsor's $75 pet rent is the only pet fee found.
- **Parking policies:** missing for nearly every building. Only "garage" or "underground parking" appears in amenity lists.
- **Fees:** only South Park by Windsor and Circa LA have fee detail on the official page.
- **Year built:** missing for all 20.
- **Availability dates:** present for buildings 1–9. Not in the Greystar JSON; not shown for Windsor.
- **Unit-level listings for Windsor (3) and Greystar (8):** not available in static HTML. Greystar gives one featured unit each.

## Access and method

- Pages read: AvalonBay (AVA Arts District, AVA Little Tokyo); Equity Apartments (Hikari, Sakura Crossing, Artisan on 2nd, Jia, Milano Lofts, Pegasus, STOA); Windsor (South Park by Windsor, Olympic by Windsor, Renaissance Tower); Greystar (717 Olympic, AMP Lofts, Aliso, Alloy, The Eden, THEA at Metropolis, Garey, Circa LA; search pages for Little Tokyo Arts District, South Park, and Los Angeles).
- Direct HTTP requests and a delegated fetch. Claude in Chrome was not available in this session.
- robots.txt checked for avaloncommunities.com, equityapartments.com, windsorcommunities.com, and greystar.com. Disallowed paths (contact-us, online-application, roommate, API, and search) were not read.
- Essex returned HTTP 429 and was not retried.
- No CAPTCHA, login, or anti-bot bypass was attempted.
- JavaScript-rendered content (Greystar floor plans and prices, Windsor floor-plan pages) is not in static HTML and is not used.
- Some AvalonBay content came from a model summary of a truncated page section and is marked as summary-derived in the JSON.
