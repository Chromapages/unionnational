// Keep Sanity's own no-owner fallback without importing a development-only React API.
module.exports = function sanityProductionDiagnostics(source) {
  return source.replace("React.captureOwnerStack?.() ?? null", "null");
};
