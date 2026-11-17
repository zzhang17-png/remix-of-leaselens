// Server action tests bypass TanStack's RPC rewrite and stub the provider.
export default {
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: { include: ['src/lib/gmail-send*.test.ts', 'src/lib/gmail-replies*.test.ts', 'src/lib/gmail-analysis*.test.ts', 'src/lib/calendar-tour*.test.ts', 'src/lib/mock-tools.test.ts'], environment: 'node', env: { VITE_REAL_DATA_ENABLED: 'false' } },
};