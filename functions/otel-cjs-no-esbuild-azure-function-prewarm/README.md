# OpenTelemetry CJS (No ESBuild) Azure Function with Prewarm

This is a **CommonJS** version of the Azure Functions project, created to investigate the double invocation issue. Unlike the ESM version, this project:

1. **Does NOT use ESBuild** for bundling
2. **Uses CommonJS** module format instead of ESM
3. **Uses TypeScript compiler (`tsc`)** directly for transpilation
4. **Does NOT use `import-in-the-middle`** hook for ESM instrumentation

## Purpose

This sample was created to rule out whether the double invocation issue is caused by:
- The ESM build process (esbuild bundling)
- The ESM module format and associated hooks

## Key Differences from ESM Version

| Feature | ESM Version | This CJS Version |
|---------|-------------|------------------|
| Module Format | ESM (`type: "module"`) | CommonJS |
| Build Tool | esbuild | tsc |
| Entry Point | `.mjs` files | `.js` files |
| OTEL Hook | `import-in-the-middle` | Standard require-based |
| AzureFunctionsInstrumentation | `AzureFunctionsInstrumentationESM` | `AzureFunctionsInstrumentation` |

## Setup

```bash
npm install
npm run build
npm start
```

## Scripts

- `npm run build` - Compile TypeScript to JavaScript
- `npm run watch` - Watch mode for development
- `npm run clean` - Remove dist folder
- `npm start` - Build and start the function

## Endpoints

- `GET/POST http://localhost:7071/api/http-with-keyvault-prewarm`

## Investigating Double Invocation

When testing, look for these console log markers:
- `>>> Index Start`
- `>>> OTEL loading`
- `>>> App loading`
- `>>> Prewarm start`
- `>>> Request start`

If you see duplicate logs, it indicates the code is being loaded/executed multiple times.
