import esbuild from 'esbuild'
import fs from 'node:fs'

const appDir = process.cwd()
const packageDir = appDir

const packageJsonPath = `${packageDir}/package.json`
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))

const outPackageDir = `${packageDir}/dist`
const outDir = `${outPackageDir}/dist/src`

function createExternalPackages() {
  const externalPackagesBeforeResolution = [
    // '@azure/functions-opentelemetry-instrumentation',
    // '@azure/monitor-opentelemetry-exporter',
    // '@opentelemetry/instrumentation-dns',
    // '@opentelemetry/core',
    // '@opentelemetry/api',
    // '@opentelemetry/resource-detector-azure',
    // '@opentelemetry/resources',
    // '@opentelemetry/instrumentation',
    // '@opentelemetry/instrumentation-undici',
    // '@opentelemetry/instrumentation-runtime-node',
    // '@opentelemetry/instrumentation-net',
    // '@opentelemetry/instrumentation-http',
    // '@opentelemetry/instrumentation-fs',
    // '@opentelemetry/sdk-logs',
    // '@opentelemetry/sdk-trace-node',
    // '@opentelemetry/sdk-metrics',
    // why are they missing?
    // 'semver',
    // 'shimmer',
    // My believe is that we have to use external for this to work - we will review later why
    'import-in-the-middle',
    '@azure/functions',
    // '@pnpm/node-path-for-esm',
    // 'source-map-support', // because we can't use NODE_OPTIONS
    //'@azure/keyvault-secrets',
    // "@azure/core-auth",
    // "@azure/core-client",
    // "@azure/core-rest-pipeline",
  ]

  const resolvedPackages = new Set()

  const resolvePackage = pkg => {
    const path = `node_modules/${pkg}/package.json`
    const packageJson = JSON.parse(fs.readFileSync(path, 'utf8'))
    resolvedPackages.add(pkg)
    if (packageJson.dependencies) {
      console.log(`Externalizing package ${pkg} with dependencies:`, Object.keys(packageJson.dependencies))
      Object.keys(packageJson.dependencies).forEach(dep => {
        if (!resolvedPackages.has(dep)) {
          resolvePackage(dep)
        }
      })
    } else {
      console.log(`Externalizing package ${pkg} with no dependencies:`)
    }
  }

  externalPackagesBeforeResolution.forEach(resolvePackage)
  console.log('Resolved external packages:', Array.from(resolvedPackages))

  return Array.from(resolvedPackages)
}

const externalPackages = createExternalPackages()

const bannerJs = [
  // 'const __dirname = import.meta.dirname;',
  'const __filename=(await import("node:url")).fileURLToPath(import.meta.url);',
  // createRequire is needed for bundled CJS deps (jsonwebtoken, jws, safe-buffer, etc.)
  // that require() Node.js built-ins like "buffer", "crypto", etc.
  'import { createRequire as topLevelCreateRequire } from "module";',
  'const require = topLevelCreateRequire(import.meta.url);',
].join('')

// Alias require-in-the-middle to a no-op shim.
// @opentelemetry/instrumentation unconditionally registers BOTH CJS hooks
// (require-in-the-middle) and ESM hooks (import-in-the-middle). In an ESM
// bundle with createRequire, both fire → duplicate HTTP spans.
// This shim neuters the CJS hook so only import-in-the-middle is active.
const shimAlias = {
  'require-in-the-middle': `${packageDir}/src/shims/require-in-the-middle.ts`,
}

await Promise.all([
  esbuild.build({
    entryPoints: [`${packageDir}/src/opentelemetry.ts`],
    bundle: true,
    sourcemap: true,
    sourcesContent: true,
    minify: false,
    keepNames: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    banner: {
      js: bannerJs,
    },
    alias: shimAlias,
    external: ['@azure/functions-core', ...externalPackages],
    outfile: `${outDir}/opentelemetry.mjs`,
  }),
  esbuild.build({
    entryPoints: [`${packageDir}/src/apps/http-with-keyvault-prewarm.ts`],
    bundle: true,
    sourcemap: true,
    sourcesContent: true,
    minify: false,
    keepNames: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    banner: {
      js: bannerJs,
    },
    alias: shimAlias,
    external: ['@azure/functions-core', ...externalPackages],
    outfile: `${outDir}/apps/http-with-keyvault-prewarm.mjs`,
  }),
  esbuild.build({
    entryPoints: [`${packageDir}/src/apps/http-with-keyvault-prewarm-aws.ts`],
    bundle: true,
    sourcemap: true,
    sourcesContent: true,
    minify: false,
    keepNames: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    alias: shimAlias,
    banner: {
      js: bannerJs,
    },
    external: ['@azure/functions-core', ...externalPackages],
    outfile: `${outDir}/apps/http-with-keyvault-prewarm-aws.mjs`,
  }),
])

if (fs.existsSync(`${packageDir}/host.json`)) {
  fs.cpSync(`${packageDir}/host.json`, `${outPackageDir}/host.json`, {
    force: true,
    preserveTimestamps: true,
  })
  fs.writeFileSync(
    `${outPackageDir}/package.json`,
    JSON.stringify({
      name: packageJson.name,
      version: packageJson.version,
      type: "module",
      // main: "dist/src/index.mjs",
      main: "dist/src/apps/http-with-keyvault-prewarm.mjs",
    }),
    { flag: 'w+' }
  )
}

externalPackages.forEach(pkg => {
  const src = `node_modules/${pkg}`
  const dest = `${outPackageDir}/node_modules/${pkg}`
  console.log(`Copying package ${pkg} to deployment folder...`)
  fs.cpSync(src, dest, { recursive: true })
})

// Also copy require-in-the-middle (and its deps) to dist/node_modules.
// It's not in externalPackages (esbuild alias replaces it with our shim at
// bundle time), but our shim loads the real package at runtime via createRequire.
const ritmRuntimeDeps = [
  'require-in-the-middle',
  'resolve',
  'is-core-module',
  'hasown',
  'function-bind',
  'path-parse',
  'supports-preserve-symlinks-flag',
  'debug',
  'ms',
  'module-details-from-path',
  'shimmer',
]
ritmRuntimeDeps.forEach(pkg => {
  const src = `node_modules/${pkg}`
  const dest = `${outPackageDir}/node_modules/${pkg}`
  if (fs.existsSync(src) && !fs.existsSync(dest)) {
    console.log(`Copying runtime dep ${pkg} to deployment folder...`)
    fs.cpSync(src, dest, { recursive: true })
  }
})

console.log('Code packaging completed')
