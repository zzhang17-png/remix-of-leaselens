import { units, REAL_DATA_ENABLED } from '@/lib/data';
import { REAL_PRICE_LIMITS } from '@/lib/discover-filter';
import type { DiscoverState } from '@/lib/discover-state';
import { LOCATION_OPTIONS, DTLA_LOCATION } from '@/lib/locations';
import { amenityOptions } from '@/lib/discover-amenities';
import { AmenityChecklist } from './AmenityChecklist';
import { Button, Field, Input, Select } from './ui';

export function ApartmentFilters({ value, onChange, budgetConfirmed = true, onBudgetConfirm }: { value: DiscoverState; onChange: (patch: Partial<DiscoverState>) => void; budgetConfirmed?: boolean; onBudgetConfirm?: () => void }) {
  const { location, maxPrice, priceBasis, beds, baths, minSize, pets, parking, amenities, moveIn, sort } = value;
  const setMaxPrice = (maxPrice: DiscoverState['maxPrice']) => onChange({ maxPrice });
  const setPriceBasis = (priceBasis: DiscoverState['priceBasis']) => onChange({ priceBasis });
  const setMoveIn = (moveIn: DiscoverState['moveIn']) => onChange({ moveIn });
  const setBeds = (beds: DiscoverState['beds']) => onChange({ beds });
  const setBaths = (baths: DiscoverState['baths']) => onChange({ baths });
  const setMinSize = (minSize: DiscoverState['minSize']) => onChange({ minSize });
  const setAmenities = (amenities: DiscoverState['amenities']) => onChange({ amenities });
  const setPets = (pets: DiscoverState['pets']) => onChange({ pets });
  const setParking = (parking: DiscoverState['parking']) => onChange({ parking });
  const setSort = (sort: DiscoverState['sort']) => onChange({ sort });
  return <section aria-label="Apartment filters" className="space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          {REAL_DATA_ENABLED && <Field label="Neighborhood"><Select aria-label="Neighborhood" value={location} onChange={e => onChange({ location: e.target.value })}><option value="">Any neighborhood</option>{location && !LOCATION_OPTIONS.some(area => area !== DTLA_LOCATION && area === location) && <option value={location}>{location}</option>}{LOCATION_OPTIONS.filter(area => area !== DTLA_LOCATION).map(area => <option key={area} value={area}>{area}</option>)}</Select></Field>}
          {REAL_DATA_ENABLED ? (
            <Field
              label={`Max ${priceBasis === "rent" ? "base rent" : "monthly total"}`}
              hint={maxPrice === null ? "No maximum" : `Up to $${maxPrice.toLocaleString("en-US")}`}
            >
              <Select
                aria-label="Maximum budget"
                value={maxPrice === null ? "none" : String(maxPrice)}
                onChange={(e) => setMaxPrice(e.target.value === "none" ? null : Number(e.target.value))}
              >
                <option value="none">No maximum</option>
                {[...new Set([...REAL_PRICE_LIMITS, maxPrice])].sort((a,b) => (a ?? 0) - (b ?? 0)).flatMap((v) => (v === null ? [] : [v])).map((v) => (
                  <option key={v} value={v}>
                    Up to ${v.toLocaleString("en-US")}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field
              label={`Max ${priceBasis === "rent" ? "base rent" : "monthly total"}`}
              hint={`$${maxPrice ?? 4000}`}
            >
              <input
                type="range"
                min={1800}
                max={4000}
                step={50}
                value={maxPrice ?? 4000}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </Field>
          )}
          <Field label="Price basis" hint="Totals exclude concessions">
            <Select
              aria-label="Budget type"
              value={budgetConfirmed ? priceBasis : 'unconfirmed'}
              onChange={(e) => { if (e.target.value === 'unconfirmed') return; onBudgetConfirm?.(); setPriceBasis(e.target.value as 'rent' | 'total'); }}
            >
              {!budgetConfirmed && <option value="unconfirmed">Choose what your budget includes</option>}<option value="total">Estimated total monthly cost</option>
              <option value="rent">Base rent only</option>
            </Select>
          </Field>
          <Field label="Move in by">
            <Input type="date" value={moveIn} onChange={(e) => setMoveIn(e.target.value)} />
          </Field>
          <Field label="Bedrooms">
            <Select aria-label="Bedrooms" value={beds} onChange={(e) => setBeds(e.target.value)}>
              <option value="any">Any</option>
              <option value="0">Studio</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5+">5+</option>
            </Select>
          </Field>
          <Field label="Bathrooms">
            <Select aria-label="Bathrooms" value={baths} onChange={(e) => setBaths(e.target.value)}>
              <option value="any">Any</option>
              {[1, 1.5, 2, 2.5, 3, 4].map(value => <option key={value} value={String(value)}>{value}+</option>)}
            </Select>
          </Field>
          <Field label="Minimum size (sq ft)">
            <Input
              aria-label="Minimum size (sq ft)"
              type="number"
              min={0}
              step={1}
              placeholder="No minimum"
              value={minSize || ''}
              onChange={(e) => setMinSize(Number(e.target.value))}
            />
          </Field>
          <AmenityChecklist options={amenityOptions(units)} selected={amenities} onChange={setAmenities}/>
          <Field label="Pets">
            <Select aria-label="Pets" value={pets} onChange={(e) => setPets(e.target.value)}>
              <option value="any">No preference</option>
              <option value="cats">Cats allowed</option>
              <option value="dogs">Dogs allowed</option>
              <option value="both">Cats and dogs allowed</option><option value="pet-friendly">Pet-friendly</option>
              <option value="none">No pets allowed</option>
            </Select>
            <span className="mt-1 block text-xs text-muted-foreground">Species permissions are not verified in current listings.</span>
          </Field>
          <Field label="Parking">
            <Select aria-label="Parking" value={parking} onChange={(e) => setParking(e.target.value)}>
              <option value="any">No preference</option>
              <option value="required">Parking available</option>
              <option value="included">Included parking</option>
              <option value="assigned">Assigned parking</option>
              <option value="garage">Covered or garage parking</option>
              <option value="ev">EV charging</option>
            </Select>
            <span className="mt-1 block text-xs text-muted-foreground">Unlisted details are unknown. Garage or EV access does not confirm an included or assigned space.</span>
          </Field>
          <Field label="Sort by">
            <Select value={sort} onChange={(e) => setSort(e.target.value as DiscoverState['sort'])}>
              <option value="relevance">Preference relevance</option>
              <option value="cost">Lease-average cost</option>
              <option value="size">Size</option>
            </Select>
          </Field>
        </div>
    {maxPrice !== null && budgetConfirmed && priceBasis === 'total' && <p className="text-xs text-muted-foreground">Includes listed recurring fees and utility/insurance estimates. Missing costs remain unconfirmed; totals may increase.</p>}
    <Button size="sm" variant="ghost" onClick={() => onChange({ location: '', maxPrice: null, beds: 'any', baths: 'any', minSize: 0, pets: 'any', parking: 'any', amenities: [], moveIn: '' })}>Reset filters</Button>
  </section>;
}
