
const start = performance.now()
console.log(">>> Index Start")

// Regiser ESM hook before any instrumented module loads. 
// This ensures that when the app code is loaded, 
// all relevant modules (http, dns, fs, undici) are 
// intercepted by the hook and instrumented for OTel.
import { register } from 'node:module'

register('import-in-the-middle/hook.mjs', import.meta.url)
console.log(">>> ESM hook registered via module.register()")

//Load OTel setup as early as possible to ensure all modules are instrumented.
console.log(">>> Index OTEL loading")
const startOTEL = performance.now()
const otelModule = await import('./opentelemetry.mjs')
const endOTEL = performance.now()
console.log(">>> Index OTEL loaded", (endOTEL - startOTEL))

// Manually Patch @azure/functions for OTel integration. 
// We use the public registerAzFunc() escape 
// hatch to manually call app.hook.preInvocation() 
// — this extracts W3C traceparent from the invocation context 
// and binds it as the active span.
console.log(">>> Manually patching @azure/functions for OTel")
import * as azFunc from '@azure/functions'
if (otelModule.azureInstrumentationInstance && typeof otelModule.azureInstrumentationInstance.registerAzFunc === 'function') {
  otelModule.azureInstrumentationInstance.registerAzFunc(azFunc)
  console.log(">>> @azure/functions manually patched via registerAzFunc()")
} else {
  console.warn(">>> WARNING: azureInstrumentationInstance.registerAzFunc() not available — ActiveSpan will be undefined")
}

//Load application code via dynamic import   
console.log(">>> Loading application")
const startApplication = performance.now()

const { handler } = await import('./apps/http-with-keyvault-prewarm.mjs')
const endApplication = performance.now()
console.log(">>> Loaded application", (endApplication - startApplication))

export { handler }
const end = performance.now()
console.log(">>> Total time", (end - start))
console.log(">>> Index End")
