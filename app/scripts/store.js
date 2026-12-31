// The App Store page of the app: prints its state, and with push fills the draft from app/store/listing.json and
// app/store/<display type>/*.png. It sends the version to review only with submit. Contact details are only reported as set or missing,
// because the log is public.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

module.exports = async ({ token, identifier, mode }) => {
  const call = async (method, url, body, allow = []) => {
    const res = await fetch(url.startsWith("http") ? url : "https://api.appstoreconnect.apple.com/" + (/^v\d/.test(url) ? "" : "v1/") + url, {
      method, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: body && JSON.stringify(body),
    });
    if (allow.includes(res.status)) return null;
    const text = await res.text(), json = text ? JSON.parse(text) : {};
    if (!res.ok) throw new Error(`Apple answered ${res.status} to ${method} ${url.split("?")[0]}: ${(json.errors || []).map((e) => `${e.code} ${e.detail || e.title}`).join(" | ")}` + Object.values((json.errors || [])[0]?.meta?.associatedErrors || {}).flat().map((e) => `\nMISSING ${e.code} ${e.detail || e.title}`).join(""));
    return json.data;
  };
  const get = (url) => call("GET", url, undefined, [404]);
  const patch = (type, id, attributes, relationships) => call("PATCH", `${type}/${id}`, { data: { type, id, attributes, relationships } });
  const post = (type, attributes, relationships) => call("POST", type, { data: { type, attributes, relationships } });
  const rel = (type, id) => ({ data: { type, id } });

  const app = (await get(`apps?filter[bundleId]=${identifier}`)).find((a) => a.attributes.bundleId === identifier);
  if (!app) throw new Error("NO_APP");
  const LIVE = ["READY_FOR_SALE", "READY_FOR_DISTRIBUTION"];
  let version = (await get(`apps/${app.id}/appStoreVersions?limit=5`))[0];
  // The live version is locked: an update starts as a new version, and Apple copies the page texts and screenshots into it
  if (mode === "push" && LIVE.includes(version.attributes.appVersionState || version.attributes.appStoreState)) {
    const { versionString } = JSON.parse(fs.readFileSync(path.join(__dirname, "../store/listing.json"), "utf8")).version;
    if (versionString === version.attributes.versionString) throw new Error(`${versionString} is already live: raise versionString`);
    version = await post("appStoreVersions", { platform: "IOS", versionString, releaseType: "AFTER_APPROVAL" }, { app: rel("apps", app.id) });
    console.log("NEW VERSION", versionString);
    await new Promise((r) => setTimeout(r, 15000));
  }
  // An update reaches phones that update by themselves over 7 days. pause and resume work while that runs
  const phased = () => get(`appStoreVersions/${version.id}/appStoreVersionPhasedRelease`);
  const phase = async () => (await phased()) || post("appStoreVersionPhasedReleases", { phasedReleaseState: "INACTIVE" }, { appStoreVersion: rel("appStoreVersions", version.id) });
  if (mode === "pause" || mode === "resume") {
    const p = await phased(), want = mode === "pause" ? "ACTIVE" : "PAUSED";
    if (p?.attributes.phasedReleaseState !== want) throw new Error(`NO_${mode.toUpperCase()} the 7-day release is ${p?.attributes.phasedReleaseState ?? "off"}`);
    return console.log("VERSION", version.attributes.versionString, "7 days", (await patch("appStoreVersionPhasedReleases", p.id, { phasedReleaseState: mode === "pause" ? "PAUSED" : "ACTIVE" })).attributes.phasedReleaseState);
  }
  const infos = await get(`apps/${app.id}/appInfos`), info = infos.find((i) => !LIVE.includes(i.attributes.state || i.attributes.appStoreState)) || infos[0];
  const places = async () => (await get(`v2/appAvailabilities/${app.id}/territoryAvailabilities?limit=200&include=territory`)).map((t) => ({ id: t.id, available: t.attributes.available, code: t.relationships?.territory?.data?.id || JSON.parse(Buffer.from(t.id, "base64").toString()).t }));
  const show = async (title) => {
    console.log(`\n=== ${title}`);
    const a = (await get(`apps/${app.id}`)).attributes;
    console.log("APP", JSON.stringify({ name: a.name, locale: a.primaryLocale, contentRights: a.contentRightsDeclaration }));
    console.log("VERSION", JSON.stringify((await get(`appStoreVersions/${version.id}`)).attributes));
    console.log("BUILD", (await get(`appStoreVersions/${version.id}/build`))?.attributes.version ?? "none");
    console.log("VERSION 7 days", JSON.stringify((await phased())?.attributes ?? "off"));
    for (const b of await get(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3`)) console.log(" uploaded", b.attributes.version, b.attributes.processingState, b.attributes.usesNonExemptEncryption);
    for (const l of await get(`appInfos/${info.id}/appInfoLocalizations`)) console.log("INFO", JSON.stringify(l.attributes));
    for (const l of await get(`appStoreVersions/${version.id}/appStoreVersionLocalizations`)) {
      console.log("PAGE", JSON.stringify(l.attributes));
      for (const s of await get(`appStoreVersionLocalizations/${l.id}/appScreenshotSets`)) {
        const shots = await get(`appScreenshotSets/${s.id}/appScreenshots`);
        console.log("SHOTS", s.attributes.screenshotDisplayType, shots.map((x) => `${x.attributes.fileName}:${x.attributes.assetDeliveryState?.state}`).join(" "));
      }
    }
    console.log("CATEGORY", (await get(`appInfos/${info.id}/primaryCategory`))?.id, (await get(`appInfos/${info.id}/secondaryCategory`))?.id);
    console.log("AGE", JSON.stringify((await get(`appInfos/${info.id}/ageRatingDeclaration`))?.attributes));
    const r = (await get(`appStoreVersions/${version.id}/appStoreReviewDetail`))?.attributes;
    console.log("REVIEW", r ? Object.entries(r).map(([k, v]) => `${k}=${typeof v === "boolean" ? v : v ? "set" : "missing"}`).join(" ") : "none");
    console.log("PRICE", (await get(`apps/${app.id}/appPriceSchedule`)) ? "set" : "none");
    const av = await get(`v1/apps/${app.id}/appAvailabilityV2`);
    console.log("AVAILABILITY", av ? JSON.stringify(av.attributes) : "none");
    if (av) { const off = (await places()).filter((t) => !t.available).map((t) => t.code); console.log("AVAILABILITY off in", off.join(" ") || "nowhere"); }
    // Apple's own list of what is missing: it only answers this when the version can't be added yet, so ask only while no build is chosen
    if (!(await get(`appStoreVersions/${version.id}/build`))) {
      const open = (await get(`reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`))[0] || (await post("reviewSubmissions", { platform: "IOS" }, { app: rel("apps", app.id) }));
      await post("reviewSubmissionItems", undefined, { reviewSubmission: rel("reviewSubmissions", open.id), appStoreVersion: rel("appStoreVersions", version.id) }).then(() => console.log("MISSING nothing"), (e) => console.log(e.message));
    }
  };
  if (mode === "submit") {
    // Only after the owner said yes to sending this version to Apple
    await phase();
    const open = (await get(`reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW`))[0] || (await post("reviewSubmissions", { platform: "IOS" }, { app: rel("apps", app.id) }));
    if (!(await get(`reviewSubmissions/${open.id}/items`))?.length) await post("reviewSubmissionItems", undefined, { reviewSubmission: rel("reviewSubmissions", open.id), appStoreVersion: rel("appStoreVersions", version.id) });
    console.log("SUBMITTED", (await patch("reviewSubmissions", open.id, { submitted: true })).attributes.state);
    return show("After");
  }
  if (mode === "withdraw") {
    // Only while it still waits in the queue: once Apple has started the review, the owner decides
    const state = version.attributes.appVersionState || version.attributes.appStoreState;
    if (state !== "WAITING_FOR_REVIEW") throw new Error(`NO_WITHDRAW the version is ${state}`);
    const sent = await get(`reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=WAITING_FOR_REVIEW`);
    if (sent?.length !== 1) throw new Error(`NO_WITHDRAW ${sent?.length ?? 0} submissions are waiting`);
    console.log("SUBMITTED", (await patch("reviewSubmissions", sent[0].id, { canceled: true })).attributes.state);
    await new Promise((r) => setTimeout(r, 15000));
    return show("After");
  }
  if (mode !== "push") return show("Now");

  const dir = path.join(__dirname, "../store"), L = JSON.parse(fs.readFileSync(path.join(dir, "listing.json"), "utf8"));
  const step = async (name, run) => { try { await run(); console.log("ok  ", name); } catch (e) { process.exitCode = 1; console.log("FAIL", name, e.message); } };
  const infoLocs = await get(`appInfos/${info.id}/appInfoLocalizations`), pages = await get(`appStoreVersions/${version.id}/appStoreVersionLocalizations`);
  const il = infoLocs.find((l) => l.attributes.locale === app.attributes.primaryLocale), pl = pages.find((l) => l.attributes.locale === app.attributes.primaryLocale);
  await step("name, subtitle, privacy link", () => patch("appInfoLocalizations", il.id, L.info));
  await step("description, keywords, links", () => patch("appStoreVersionLocalizations", pl.id, L.page));
  await step("version", () => patch("appStoreVersions", version.id, L.version));
  await step("7-day release", phase);
  await step("categories", () => patch("appInfos", info.id, undefined, { primaryCategory: rel("appCategories", L.categories[0]), ...(L.categories[1] ? { secondaryCategory: rel("appCategories", L.categories[1]) } : {}) }));
  if (L.contentRights) await step("content rights", () => patch("apps", app.id, { contentRightsDeclaration: L.contentRights }));
  await step("age rating", async () => patch("ageRatingDeclarations", (await get(`appInfos/${info.id}/ageRatingDeclaration`)).id, L.age));
  await step("review notes", async () => {
    const d = await get(`appStoreVersions/${version.id}/appStoreReviewDetail`);
    if (d?.attributes.notes === L.review.notes) return;
    return d ? patch("appStoreReviewDetails", d.id, L.review) : post("appStoreReviewDetails", L.review, { appStoreVersion: rel("appStoreVersions", version.id) });
  });
  if (L.free) await step("free price", async () => {
    if (await get(`apps/${app.id}/appPriceSchedule`)) { const m = await get(`appPriceSchedules/${app.id}/manualPrices?limit=1`); if (m?.length) return; }
    const free = (await get(`apps/${app.id}/appPricePoints?filter[territory]=USA&limit=5`)).find((p) => Number(p.attributes.customerPrice) === 0);
    await call("POST", "appPriceSchedules", {
      data: { type: "appPriceSchedules", relationships: { app: rel("apps", app.id), baseTerritory: rel("territories", "USA"), manualPrices: { data: [{ type: "appPrices", id: "${free}" }] } } },
      included: [{ type: "appPrices", id: "${free}", attributes: { startDate: null }, relationships: { appPricePoint: rel("appPricePoints", free.id) } }],
    });
  });
  if (L.everywhere) await step("availability", async () => {
    if (await get(`v1/apps/${app.id}/appAvailabilityV2`)) return;
    const all = (await get("territories?limit=200")).map((t) => t.id);
    await call("POST", "v2/appAvailabilities", {
      data: { type: "appAvailabilities", attributes: { availableInNewTerritories: true }, relationships: { app: rel("apps", app.id), territoryAvailabilities: { data: all.map((t) => ({ type: "territoryAvailabilities", id: "${" + t + "}" })) } } },
      included: all.map((t) => ({ type: "territoryAvailabilities", id: "${" + t + "}", attributes: { available: true }, relationships: { territory: rel("territories", t) } })),
    });
  });
  await step("closed countries", async () => {
    for (const t of await places()) { const want = !L.closed.includes(t.code); if (t.available !== want) await patch("territoryAvailabilities", t.id, { available: want }); }
  });
  const sets = await get(`appStoreVersionLocalizations/${pl.id}/appScreenshotSets`);
  for (const display of fs.readdirSync(dir).filter((d) => d.startsWith("APP_"))) await step("screenshots " + display, async () => {
    const set = sets.find((s) => s.attributes.screenshotDisplayType === display) || (await post("appScreenshotSets", { screenshotDisplayType: display }, { appStoreVersionLocalization: rel("appStoreVersionLocalizations", pl.id) }));
    const files = fs.readdirSync(path.join(dir, display)).filter((f) => /\.(png|jpg)$/.test(f)).sort().map((f) => { const data = fs.readFileSync(path.join(dir, display, f)); return { f, data, md5: crypto.createHash("md5").update(data).digest("hex") }; });
    const old = await get(`appScreenshotSets/${set.id}/appScreenshots`);
    if (old.length === files.length && files.every((x, i) => old[i].attributes.sourceFileChecksum === x.md5)) return;
    for (const o of old) await call("DELETE", `appScreenshots/${o.id}`);
    const ids = [];
    for (const { f, data, md5 } of files) {
      const shot = await post("appScreenshots", { fileName: f, fileSize: data.length }, { appScreenshotSet: rel("appScreenshotSets", set.id) });
      for (const op of shot.attributes.uploadOperations) {
        const res = await fetch(op.url, { method: op.method, headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])), body: data.subarray(op.offset, op.offset + op.length) });
        if (!res.ok) throw new Error(`upload of ${f} answered ${res.status}`);
      }
      await patch("appScreenshots", shot.id, { uploaded: true, sourceFileChecksum: md5 }); ids.push(shot.id);
    }
    await call("PATCH", `appScreenshotSets/${set.id}/relationships/appScreenshots`, { data: ids.map((id) => ({ type: "appScreenshots", id })) });
  });
  if (L.build) await step("build " + L.build, async () => {
    const b = (await get(`builds?filter[app]=${app.id}&filter[version]=${L.build}&limit=1`))[0];
    if (!b || b.attributes.processingState !== "VALID") throw new Error("not ready yet");
    await call("PATCH", `appStoreVersions/${version.id}/relationships/build`, rel("builds", b.id));
  });
  await new Promise((r) => setTimeout(r, 20000));
  await show("After");
};
