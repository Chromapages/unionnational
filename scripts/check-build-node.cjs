// Keep this aligned with the supported Node range of jsdom and isomorphic-dompurify.
const version = /^(\d+)\.(\d+)\.(\d+)$/.exec(process.versions.node);
if (!version || !supported(...version.slice(1).map(Number))) {
  console.error("Build stopped. Use stable Node.js ^22.22.2, ^24.15.0 or >=26.0.0.");
  process.exitCode = 1;
}

function supported(major, minor, patch) {
  return (major === 22 && (minor > 22 || (minor === 22 && patch >= 2)))
    || (major === 24 && minor >= 15)
    || major >= 26;
}
