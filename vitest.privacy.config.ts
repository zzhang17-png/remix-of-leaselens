export default {
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: { include: ['src/lib/privacy*.test.ts', 'src/lib/furniture-status.test.ts'], environment: 'node', env: { VITE_REAL_DATA_ENABLED: 'false' } },
};