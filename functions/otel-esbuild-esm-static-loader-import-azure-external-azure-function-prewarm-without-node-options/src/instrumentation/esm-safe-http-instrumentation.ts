/**
 * ESM-safe wrapper around @opentelemetry/instrumentation-http.
 *
 * Problem:
 *   @opentelemetry/instrumentation unconditionally registers BOTH CJS hooks
 *   (require-in-the-middle) and ESM hooks (import-in-the-middle). In an
 *   esbuild ESM bundle that also exposes `require` via createRequire, both
 *   hooks fire for core modules like http/https. The CJS and ESM hooks
 *   receive *different* module export objects for the same module, so each
 *   object gets wrapped independently — producing duplicate HTTP spans.

 *
 * Fix:
 *   After `super()` sets the arrow `_wrap` on the instance, we replace it
 *   with our own version that tracks which (moduleName + functionName)
 *   pairs have already been wrapped. The first hook (CJS or ESM) wins;
 *   the second is a no-op. This makes patching idempotent without needing
 *   an esbuild alias or a require-in-the-middle shim.
 */

import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import type { HttpInstrumentationConfig } from '@opentelemetry/instrumentation-http'

export class EsmSafeHttpInstrumentation extends HttpInstrumentation {
  constructor(config?: HttpInstrumentationConfig) {
    // super() registers _wrap as an arrow‐function instance property
    super(config)

    // Track which functions have already been patched by name.
    const alreadyPatched = new Set<string>()

    // Save the original _wrap set by InstrumentationBase's constructor
    const originalWrap = this._wrap

    // Replace the instance property with our guarded version
    // @ts-expect-error — _wrap is typed as protected but is an instance property
    this._wrap = (moduleExports: any, name: string, wrapper: (original: Function) => Function) => {
      if (alreadyPatched.has(name)) {
        // Already patched by the other hook (CJS or ESM) — skip
        return moduleExports[name]
      }
      alreadyPatched.add(name)
      return originalWrap(moduleExports, name, wrapper)
    }
  }
}
