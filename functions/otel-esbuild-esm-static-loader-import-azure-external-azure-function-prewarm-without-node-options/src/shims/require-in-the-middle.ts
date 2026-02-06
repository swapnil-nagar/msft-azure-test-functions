/**
 * Selective shim for require-in-the-middle.
 *
 * @opentelemetry/instrumentation unconditionally registers BOTH CJS hooks
 * (via require-in-the-middle) and ESM hooks (via import-in-the-middle).
 * In an esbuild ESM bundle with createRequire, both hooks fire for modules
 * like http/https, causing duplicate HTTP spans.
 *
 * This shim wraps the real require-in-the-middle Hook but skips the
 * onrequire callback for http/https (already instrumented via ESM hooks).
 * All other CJS hooks (dns, net, fs, etc.) pass through normally.
 */

// Use createRequire to load the real require-in-the-middle from node_modules
// (esbuild alias only applies to bundled imports, not runtime require)
import { createRequire } from 'module';
const realRequire = createRequire(import.meta.url);

// These modules are already instrumented via import-in-the-middle (ESM hook).
// Letting the CJS hook also patch them causes duplicate spans.
const SKIP_CJS_MODULES = new Set(['http', 'https']);

// Load the real Hook from the actual require-in-the-middle package
const RealHook = realRequire('require-in-the-middle');

type OnRequireFn = <T>(exports: T, name: string, basedir?: string) => T;

interface HookOptions {
  internals?: boolean;
}

class Hook {
  private _realHook: any;

  constructor(modules: string[] | null, options: HookOptions | null, onrequire?: OnRequireFn);
  constructor(modules: string[] | null, onrequire: OnRequireFn);
  constructor(onrequire: OnRequireFn);
  constructor(
    modulesOrOnrequire?: string[] | null | OnRequireFn,
    optionsOrOnrequire?: HookOptions | null | OnRequireFn,
    onrequire?: OnRequireFn,
  ) {
    // Parse the overloaded constructor arguments (same as real Hook)
    let modules: string[] | null = null;
    let options: HookOptions | null = null;
    let callback: OnRequireFn | undefined;

    if (typeof modulesOrOnrequire === 'function') {
      callback = modulesOrOnrequire;
    } else {
      modules = modulesOrOnrequire ?? null;
      if (typeof optionsOrOnrequire === 'function') {
        callback = optionsOrOnrequire;
      } else {
        options = optionsOrOnrequire ?? null;
        callback = onrequire;
      }
    }

    if (!callback) {
      // No callback — create real hook as-is
      this._realHook = new RealHook(modules, options);
      return;
    }

    // Wrap the callback to skip http/https (already handled by ESM hooks)
    const wrappedCallback: OnRequireFn = <T>(exports: T, name: string, basedir?: string): T => {
      if (SKIP_CJS_MODULES.has(name)) {
        // Return exports unmodified — don't let CJS hook patch http/https
        return exports;
      }
      return callback!(exports, name, basedir);
    };

    // Delegate to real Hook with our filtered callback
    if (options !== null) {
      this._realHook = new RealHook(modules, options, wrappedCallback);
    } else {
      this._realHook = new RealHook(modules, wrappedCallback);
    }
  }

  unhook(): void {
    if (this._realHook) {
      this._realHook.unhook();
    }
  }
}

export default Hook;
export { Hook };
