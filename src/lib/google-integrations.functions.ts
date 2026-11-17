import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getGoogleIntegrationStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { checkGoogleIdentity } = await import('./google-integration-status');
    const key = process.env['LOVABLE_API_KEY'];
    // These exact keys belong only to the two named, linked demo connections.
    const [gmail, calendar] = await Promise.all([
      checkGoogleIdentity('gmail', key, process.env['GOOGLE_MAIL_API_KEY']),
      checkGoogleIdentity('calendar', key, process.env['GOOGLE_CALENDAR_API_KEY']),
    ]);
    return { gmail, calendar };
  });