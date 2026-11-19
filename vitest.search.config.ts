export default {
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: { include: ['src/lib/**/*.test.ts'], environment: 'node', env: { VITE_REAL_DATA_ENABLED: 'false' } },
};