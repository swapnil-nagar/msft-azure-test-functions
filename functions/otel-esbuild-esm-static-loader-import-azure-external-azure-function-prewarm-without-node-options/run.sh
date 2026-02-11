#!/usr/bin/env bash
set -euo pipefail

# Config (override via env)
RESOURCE_GROUP_NAME="${RESOURCE_GROUP_NAME:-SpecSaverInvestigation}"
FUNCTION_NAME="${FUNCTION_NAME:-SpecSaverDuplicateLogTest}"
VAULT_ENDPOINT="${VAULT_ENDPOINT:-https://specsavercoldstartweukv.vault.azure.net/}"

# Preconditions
for bin in az curl node npm func; do
  command -v "$bin" >/dev/null || {
    echo "Missing required tool: $bin"
    exit 1
  }
done

echo "Cleaning and installing dev deps"
rm -rf dist
npm ci --prefer-offline

# Results header
{
  echo "# Experiment"
  echo
  echo "The purpose of the experiment is to test configuration for OTEL support."
  echo
  echo "Function setup:"
  echo "- npm"
  echo "- ESM module"
  echo "- dynamic import"
  echo "- esbuild"
  echo "- KV Library 4.8"
  echo "- experimental loader"
  echo "- static import from package.json"
  echo "- external @azure/functions"
  echo "- prewarm function"
  echo "- disable languageWorkers__node__arguments --loader/--import flags"
  echo "- module.register() from entry point + registerAzFunc() escape hatch"
  echo
  echo "To execute experiment run below script:"
  echo "\`\`\`shell"
  echo "./run.sh"
  echo "\`\`\`"
  echo
  echo "## Environment"
  echo
  echo "\`\`\`text"
  echo "NODE:"
  node -v
  echo
  echo "NPM:"
  npm -v
  echo
  echo "FUNC:"
  func --version || true
  echo
  echo "AZ:"
  az version || true
  echo "\`\`\`"
  echo
  echo "## Dependencies"
  echo
  echo "\`\`\`text"
  npm ls || true
  echo "\`\`\`"
  echo "## Package size"
  echo
  echo "\`\`\`text"
  echo "REPLACE WITH VALUE"
  echo "\`\`\`"
} >README.md

echo "Building application"
npm run build

echo "Updating Function App settings (Node preload)"
# For CJS preload use -r, include source maps
# APP_ARGS=""
# az functionapp config appsettings delete --setting-names "languageWorkers__node__arguments" \
#   --name "${FUNCTION_NAME}" \
#   --resource-group "${RESOURCE_GROUP_NAME}" >/dev/null
# APP_ARGS="--experimental-loader=@opentelemetry/instrumentation/hook.mjs --import ./dist/src/opentelemetry.mjs --enable-source-maps"
# OLD (requires --loader + --import):
# APP_ARGS="--loader=import-in-the-middle/hook.mjs --import ./dist/src/opentelemetry.mjs --enable-source-maps"
#
# NEW: Zero loader/import flags. module.register() is called from index.mjs entry point.
# @azure/functions is manually patched via registerAzFunc() escape hatch.
APP_ARGS="--enable-source-maps"
az functionapp config appsettings set --settings "languageWorkers__node__arguments=${APP_ARGS}" \
  --name "${FUNCTION_NAME}" \
  --resource-group "${RESOURCE_GROUP_NAME}" >/dev/null

echo "Waiting for app setting to apply..."
# Poll until setting is visible server-side (up to ~60s)
for _ in {1..30}; do
  val="$(az functionapp config appsettings list \
    --name "${FUNCTION_NAME}" \
    --resource-group "${RESOURCE_GROUP_NAME}" \
    --query "[?name=='languageWorkers__node__arguments'].value | [0]" -o tsv || true)"
  [[ "$val" == "$APP_ARGS" ]] && break
  sleep 2
done

az functionapp config appsettings set \
  --name "${FUNCTION_NAME}" \
  --resource-group "${RESOURCE_GROUP_NAME}" \
  --settings "VAULT_ENDPOINT=${VAULT_ENDPOINT}" >/dev/null

echo "Waiting for app setting to apply..."
# Poll until setting is visible server-side (up to ~60s)
for _ in {1..30}; do
  val="$(az functionapp config appsettings list \
    --name "${FUNCTION_NAME}" \
    --resource-group "${RESOURCE_GROUP_NAME}" \
    --query "[?name=='VAULT_ENDPOINT'].value | [0]" -o tsv || true)"
  [[ "$val" == "$VAULT_ENDPOINT" ]] && break
  sleep 2
done

sleep 15

echo "Deploying application"
pushd dist
# We already built JS; avoid TypeScript rebuild during publish
PUBLISH_OUTPUT=$(func azure functionapp publish "${FUNCTION_NAME}" --javascript 2>&1)
echo "$PUBLISH_OUTPUT"

# Extract bundle size from publish output
BUNDLE_SIZE=$(echo "$PUBLISH_OUTPUT" | grep -o "Uploading [0-9.]\+ MB" | head -1 || echo "Size not captured")
echo "Captured bundle size: $BUNDLE_SIZE"

popd
echo "Getting actual Function App endpoint"
ENDPOINT="$(az functionapp show \
  --name "${FUNCTION_NAME}" \
  --resource-group "${RESOURCE_GROUP_NAME}" \
  --query "properties.defaultHostName" -o tsv)"

if [[ -n "$ENDPOINT" ]]; then
  ENDPOINT="https://${ENDPOINT}"
  echo "Updated ENDPOINT to: ${ENDPOINT}"
else
  echo "Error: Could not retrieve Function App endpoint, using configured value: ${ENDPOINT}"
  exit 1
fi

# Update README with actual bundle size
sed -i '' 's/REPLACE WITH VALUE/'"$BUNDLE_SIZE"'/g' README.md

echo "Measuring request timings"
{
  echo
  echo "## Request Timing"
  echo
  echo "| Time | Function | Traceparent | Response (seconds) |"
  echo "|---|---|---|---|"
} >>README.md

result=()

measure() {
  local path="$1"
  uri="${ENDPOINT}${path}"
  result=()
  while IFS= read -r line; do
    result+=("$line")
  done < <(
    curl -s -D - -o /dev/null -w "request_time: %{time_total}\n" "$uri" |
      awk -v IGNORECASE=1 '/^(traceparent|request_time):/ {print $2}'
  )
}

measure "/api/http-with-keyvault-prewarm"
echo "| $(date) | http-with-keyvault-prewarm | ${result[0]} | ${result[1]} |" >>README.md

{
  echo
  echo "## Trace"
  echo
  echo "## Full Trace"
  echo
  echo "![Full Trace](assets/cold-start.png)"
  echo
  echo "## Pre-warm up Trace"
  echo
  echo "![Pre-warm up](assets/prewarm-without-node-optionsup.png)"
  echo
  echo "## Logs"
  echo
  echo "[Logs](assets/logs.csv)"
  echo
  echo "## Observation"
  echo
} >>README.md

echo "Done. See README.md"
