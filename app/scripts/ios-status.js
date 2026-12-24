// Prints the app's numeric Apple ID (needed to submit builds), its latest builds and its TestFlight groups. Read-only.
const { connect } = require("./asc");
const bundleId = require("../app.json").expo.ios.bundleIdentifier;

async function main() {
  const api = connect();
  const app = (await api(`apps?filter[bundleId]=${bundleId}`)).data.find((a) => a.attributes.bundleId === bundleId);
  if (!app) throw new Error(`No app record for ${bundleId}`);
  console.log(`Apple ID: ${app.id} (${app.attributes.name})`);
  const builds = await api(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3&include=buildBetaDetail`);
  if (!builds.data.length) console.log("Builds: none yet");
  for (const b of builds.data) {
    const detail = (builds.included || []).find((d) => d.id === b.relationships.buildBetaDetail?.data?.id);
    console.log(`Build ${b.attributes.version}: ${b.attributes.processingState}, internal testing ${detail?.attributes.internalBuildState}`);
  }
  const groups = await api(`betaGroups?filter[app]=${app.id}`);
  console.log(`TestFlight groups: ${groups.data.map((g) => g.attributes.name).join(", ") || "none"}`);
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
