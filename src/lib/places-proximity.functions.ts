import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { ProximityResolution } from './search-proximity';
import { placesProximityInputSchema } from './places-proximity';

export const resolveApartmentProximity = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => placesProximityInputSchema.parse(input))
  .handler(async ({ data }): Promise<ProximityResolution> => {
    setResponseHeader('Cache-Control', 'private, no-store');
    const key = process.env['LOVABLE_API_KEY'];
    const connection = process.env['GOOGLE_MAPS_API_KEY'];
    const { lookupPlacesProximity } = await import('./places-proximity-gateway.server');
    return lookupPlacesProximity(data, key, connection);
  });
