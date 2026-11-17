export type GoogleStatus = {
  connected: boolean;
  email: string | null;
  checkedAt: string | null;
  error: string | null;
};
export type GoogleIntegrationsStatus = { gmail: GoogleStatus; calendar: GoogleStatus };

const DEMO_EMAIL = 'leaselens.demo@gmail.com';
const CHECKS = {
  gmail: { path: 'google_mail/gmail/v1/users/me/profile?fields=emailAddress', field: 'emailAddress' },
  calendar: { path: 'google_calendar/calendar/v3/calendars/primary?fields=id', field: 'id' },
} as const;

function safeError(body: string, secrets: string[]) {
  let message = 'Authorization check failed.';
  try {
    const data = JSON.parse(body);
    const reason = data?.error?.message ?? data?.message ?? data?.error;
    if (typeof reason === 'string') message = reason;
  } catch { /* Never display unstructured responses that may contain credentials. */ }
  for (const secret of secrets) if (secret) message = message.split(secret).join('[redacted]');
  return message.replace(/std_[a-zA-Z0-9_-]+|Bearer\s+\S+|eyJ[a-zA-Z0-9_.-]+/g, '[redacted]').slice(0, 400);
}

// Only identity metadata is requested, never mailbox contents or event lists.
export async function checkGoogleIdentity(
  service: keyof typeof CHECKS,
  gatewayKey: string | undefined,
  connectionKey: string | undefined,
  request: typeof fetch = fetch,
): Promise<GoogleStatus> {
  const unavailable = (error: string): GoogleStatus => ({ connected: false, email: null, checkedAt: null, error });
  if (!gatewayKey || !connectionKey) return unavailable('The named demo connection is unavailable in this project. Check its link and sharing permissions in Lovable Connectors.');
  try {
    const response = await request(`https://connector-gateway.lovable.dev/${CHECKS[service].path}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': connectionKey },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const reason = safeError(await response.text(), [gatewayKey, connectionKey]);
      console.error(`Google ${service} status check [${response.status}]: ${reason}`);
      return unavailable(`Google returned ${response.status}: ${reason} Check authorization for the named demo connection in Lovable Connectors.`);
    }
    const data = await response.json();
    if (data[CHECKS[service].field] !== DEMO_EMAIL) return unavailable('The connected account does not match the dedicated LeaseLens demo account. Check the named connection in Lovable Connectors.');
    return { connected: true, email: DEMO_EMAIL, checkedAt: new Date().toISOString(), error: null };
  } catch {
    return unavailable('The Google connection check could not complete (network failure or timeout). Try checking again.');
  }
}