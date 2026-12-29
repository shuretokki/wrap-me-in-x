module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphan-source",
      severity: "error",
      module: {
        path: "^src/",
        pathNot: String.raw`^src/(?:index\.ts|.*\.d\.ts|(?:(?:studio|product|service)/)?routes/(?:.*/)?\+[^/]*\.(?:ts|js|svelte)|(?:service/)?hooks[^/]*\.(?:ts|js)|service-worker\.(?:ts|js)|params/.*|(?:cleaner|forwarder)/(?:index|cloudflare\.config|vite\.config)\.ts)$`,
        numberOfDependentsLessThan: 1,
      },
      from: { path: "^(?:src|test)/" },
    },
    {
      name: "no-source-to-test",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^test/" },
    },
    {
      name: "no-shared-to-template",
      severity: "error",
      from: { path: "^src/(?:lib|boundary)/" },
      to: { path: "^src/(?:templates|routes)/" },
    },
    {
      name: "no-template-to-route",
      severity: "error",
      from: { path: "^src/templates/" },
      to: { path: "^src/routes/" },
    },
    {
      name: "no-template-to-template",
      severity: "error",
      from: { path: "^src/templates/([^/]+)/" },
      to: {
        path: "^src/templates/",
        pathNot: "^src/templates/$1/",
      },
    },
    {
      name: "no-unexported-package-subpaths",
      severity: "error",
      from: {},
      to: {
        path: "^[A-Za-z0-9@_-][^:]*?/",
        couldNotResolve: true,
      },
    },
  ],
  options: {
    exclude: { path: String.raw`\.stories\.svelte$|/\.cloudflare/` },
    doNotFollow: { path: "(?:^|/)node_modules/" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: [
        "types",
        "bun",
        "browser",
        "import",
        "require",
        "default",
      ],
    },
  },
};
