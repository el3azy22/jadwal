// App Store Connect API client for EAS workflows. The key comes from the secret variables on Expo
// (EXPO_ASC_API_KEY_PATH, EXPO_ASC_ISSUER_ID); it is read in memory only and never printed.
const crypto = require("crypto");
const fs = require("fs");

const encode = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

exports.connect = () => {
  const { EXPO_ASC_KEY_ID: kid, EXPO_ASC_ISSUER_ID: iss, EXPO_ASC_API_KEY_PATH: file } = process.env;
  const missing = Object.entries({ EXPO_ASC_KEY_ID: kid, EXPO_ASC_ISSUER_ID: iss, EXPO_ASC_API_KEY_PATH: file }).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`NO_KEY: ${missing.join(", ")} not available to this project`);
  const now = Math.floor(Date.now() / 1000);
  const body = `${encode({ alg: "ES256", kid, typ: "JWT" })}.${encode({ iss: iss.trim(), iat: now, exp: now + 300, aud: "appstoreconnect-v1" })}`;
  const signature = crypto.sign("sha256", Buffer.from(body), { key: fs.readFileSync(file, "utf8"), dsaEncoding: "ieee-p1363" }).toString("base64url");
  return async (url, data) => {
    const res = await fetch(`https://api.appstoreconnect.apple.com/v1/${url}`, {
      method: data ? "POST" : "GET",
      headers: { Authorization: `Bearer ${body}.${signature}`, "Content-Type": "application/json" },
      body: data && JSON.stringify({ data }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`Apple answered ${res.status}: ${JSON.stringify(json.errors)}`);
    return json;
  };
};
