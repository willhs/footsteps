const nextJest = require('next/jest');

const createJestConfig = nextJest({
  dir: './',
});

const customJestConfig = {
  testEnvironment: 'jsdom',
  // Jest runs each file in a VM sandbox where every bare global is a slow lookup. Handing `Math` to each module as an argument
  // makes it a local: the same object, so spies still work, and maths-heavy suites (names, correctWorld) run several times faster.
  sandboxInjectedGlobals: ['Math'],
  // `@/…` as tsconfig.json has it. next/jest rewrites it in imports only, so `jest.mock('@/…')` could not find the module
  // (lib/jestAlias.test.ts).
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js', '@testing-library/jest-dom'],
  // Prevent Playwright e2e tests from being picked up by Jest
  testPathIgnorePatterns: ['/node_modules/', '/e2e/'],
};

// pixelmatch (used by scripts/visual-lib.mjs, pinned in lib/visualRegression.test.ts) and three.js's add-ons (the 3D
// person's tests, overlays/avatarScene.test.ts) ship ES modules only: let Jest transform them.
// next/jest keeps its own list of packages it still transforms (geist), so that list is widened after it is built.
module.exports = async () => {
  const config = await createJestConfig(customJestConfig)();
  config.transformIgnorePatterns = config.transformIgnorePatterns.map((p) => p.replace('(geist)', '(geist|pixelmatch|three)'));
  return config;
};
