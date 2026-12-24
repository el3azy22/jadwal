// Registers the app and its widget at Apple with the App Groups capability. Safe to run again: it only adds what is missing.
// Apple's API can't create or link the App Group itself: that is done once by hand on developer.apple.com.
const { connect } = require("./asc");
const { expo } = require("../app.json");

const widget = expo.plugins.find((p) => p[0] === "expo-widgets")[1].bundleIdentifier;
const ids = [["Jadwal", expo.ios.bundleIdentifier], ["Jadwal Widget", widget]];

async function main() {
  const api = connect();
  for (const [name, identifier] of ids) {
    let id = (await api(`bundleIds?filter[identifier]=${identifier}&limit=200`)).data.find((b) => b.attributes.identifier === identifier);
    const found = !!id;
    if (!id) id = (await api("bundleIds", { type: "bundleIds", attributes: { name, identifier, platform: "IOS" } })).data;
    const caps = (await api(`bundleIds/${id.id}/bundleIdCapabilities`)).data.map((c) => c.attributes.capabilityType);
    if (!caps.includes("APP_GROUPS")) {
      await api("bundleIdCapabilities", {
        type: "bundleIdCapabilities", attributes: { capabilityType: "APP_GROUPS" }, relationships: { bundleId: { data: { type: "bundleIds", id: id.id } } },
      });
    }
    console.log(`${identifier}: ${found ? "already registered" : "registered"}, App Groups on`);
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
