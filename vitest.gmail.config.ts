// Server action tests bypass TanStack's RPC rewrite and stub the provider.
export default {
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: { include: ['src/lib/gmail-send*.test.ts'], environment: 'node' },
};