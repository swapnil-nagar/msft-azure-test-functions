console.log(">>> Index Start")
const start = performance.now()

// Load OpenTelemetry first - this must be done before any other imports
// In CJS, we use require() which is synchronous
console.log(">>> Index OTEL loading")
const startOTEL = performance.now()
require('./opentelemetry')
const endOTEL = performance.now()
console.log(">>> Index OTEL loaded", (endOTEL - startOTEL))

// Now load the application
console.log(">>> Loading application")
const startApplication = performance.now()
require('./apps/http-with-keyvault-prewarm')
const endApplication = performance.now()
console.log(">>> Loaded application", (endApplication - startApplication))

const end = performance.now()
console.log(">>> Total time", (end - start))
console.log(">>> Index End")
