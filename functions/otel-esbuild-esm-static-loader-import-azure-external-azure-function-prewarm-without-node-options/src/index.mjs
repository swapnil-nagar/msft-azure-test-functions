const start = performance.now()
import fs from 'node:fs'
console.log(">>> Index Start")

// NOTE: Do NOT register import-in-the-middle hook here!
// The hook is already registered via --loader=import-in-the-middle/hook.mjs
// in languageWorkers__node__arguments (set by run.sh).
// Registering it AGAIN here causes every module to be intercepted TWICE,
// which is why HttpInstrumentation creates duplicate spans.
//
// import { register } from 'node:module';
// register("import-in-the-middle/hook.mjs", import.meta.url)

console.log(">>> Index OTEL loading")
const startOTEL = performance.now()
await import('./opentelemetry.mjs')
const endOTEL = performance.now()
console.log(">>> Index OTEL loaded", (endOTEL - startOTEL))

console.log(">>> Loading application")
const startApplication = performance.now()

const { handler } = await import('./apps/http-with-keyvault-prewarm.mjs')
const endApplication = performance.now()
console.log(">>> Loaded application", (endApplication - startApplication))

export { handler }
const end = performance.now()
console.log(">>> Total time", (end - start))
console.log(">>> Index End")
