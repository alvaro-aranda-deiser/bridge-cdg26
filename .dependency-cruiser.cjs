/**
 * Hexagonal architecture rules for Bridge (see docs/ARCHITECTURE.md).
 *
 *   controllers  ->  services  <-  infrastructure
 *
 * `src/container.ts` and `src/index.ts` are the composition root and are the only
 * files allowed to see every layer.
 */
module.exports = {
  forbidden: [
    {
      name: 'services-must-not-depend-on-outer-layers',
      comment: 'The business layer only knows its own ports. Never controllers or infrastructure.',
      severity: 'error',
      from: { path: '^src/services' },
      to: { path: '^src/(controllers|infrastructure)' },
    },
    {
      name: 'services-must-not-import-forge',
      comment: 'No @forge/* in the business layer: keeps it testable without the platform.',
      severity: 'error',
      from: { path: '^src/services' },
      to: { path: 'node_modules/@forge/' },
    },
    {
      name: 'controllers-must-not-depend-on-infrastructure',
      comment: 'Controllers call services. Infrastructure is wired in the container.',
      severity: 'error',
      from: { path: '^src/controllers' },
      to: { path: '^src/infrastructure' },
    },
    {
      name: 'infrastructure-must-not-depend-on-controllers',
      severity: 'error',
      from: { path: '^src/infrastructure' },
      to: { path: '^src/controllers' },
    },
    {
      name: 'infrastructure-may-only-use-ports-and-domain',
      comment: 'Adapters implement ports; they must not call use cases.',
      severity: 'error',
      from: { path: '^src/infrastructure' },
      to: { path: '^src/services/[^/]+\\.service\\.ts$' },
    },
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.test\\.ts$' },
  },
};
