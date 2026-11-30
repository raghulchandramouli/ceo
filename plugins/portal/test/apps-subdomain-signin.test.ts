import test from "node:test";
import assert from "node:assert/strict";
import { createServer, request, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

const upstream = createServer((req: IncomingMessage, res) => {
  res.writeHead(200, { "content-type": "application/json", "set-cookie": ["app_pref=ok", "dpl_owner=test"] });
  res.end(
    JSON.stringify({ url: req.url, cookie: req.headers.cookie ?? null, headers: req.headers, method: req.method }),
  );
});
await new Promise<void>((r) => upstream.listen(0, r));
const upstreamUrl = `http://localhost:${(upstream.address() as AddressInfo).port}`;

process.env.PUBLIC_WEB_URL = "http://localhost:18198";
process.env.PORTAL_SESSION_SECRET = "apps-subdomain-test-portal-secret";
process.env.CORE_SIGNING_SECRET = "apps-subdomain-test-core-secret";
process.env.CORE_API_URL = upstreamUrl;
process.env.PORTAL_COOKIE_DOMAIN = "cos.example.com";
process.env.PORTAL_APPS_DOMAIN = "apps.cos.example.com";
process.env.PORTAL_LOCAL_AUTH_BYPASS = "1";
process.env.PORTAL_DEV_PRINCIPAL = "viewer@example.com";

const { server, hostIsWithinDomain } = await import("../src/index.ts");
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;

function appRequest(path: string, host: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    const req = request(
      `${base}${path}`,
      {
        headers: {
          host,
          cookie: "portal_session=test",
          "x-as-principal": "admin",
          "x-signature": "forged",
          "x-portal-identity": "forged",
          "sec-fetch-dest": "iframe",
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          const headers = new Headers();
          for (const [name, values] of Object.entries(res.headers)) {
            if (values === undefined) continue;
            for (const value of Array.isArray(values) ? values : [values]) headers.append(name, value);
          }
          resolve(new Response(Buffer.concat(chunks), { status: res.statusCode, headers }));
        });
      },
    );
    req.on("error", reject);
    req.end();
  });
}

test("app host requests preserve gateway auth without entering portal routes", async () => {
  for (const path of ["/app.js?x=1", "/auth/login", "/healthz", "/api/private", "/v1/status"]) {
    const response = await appRequest(path, "contracts.apps.cos.example.com");
    assert.equal(response.status, 200);
    const data = (await response.json()) as { url: string; cookie: string; headers: Record<string, string> };
    assert.equal(data.url, path);
    assert.equal(data.headers.host, "contracts.apps.cos.example.com");
    assert.equal(data.cookie, "portal_session=test");
    assert.equal(data.headers["x-cos-app-host"], "1");
    assert.equal(data.headers["sec-fetch-dest"], "iframe");
    assert.equal(data.headers["x-as-principal"], undefined);
    assert.equal(data.headers["x-signature"], undefined);
    assert.equal(data.headers["x-portal-identity"], undefined);
    assert.equal(response.headers.get("x-frame-options"), null);
    assert.deepEqual(response.headers.getSetCookie(), ["app_pref=ok", "dpl_owner=test"]);
  }
});

test("nested and bare app hosts do not enter portal routes", async () => {
  for (const host of ["apps.cos.example.com", "a.b.apps.cos.example.com"]) {
    assert.equal((await appRequest("/auth/login", host)).status, 404);
  }
});

test.after(() => {
  server.close();
  upstream.close();
});

const APP_URL = "https://contracts.apps.cos.example.com/?dpl_signin=1";

test("the session cookie is scoped to the parent domain so app subdomains receive it", async () => {
  const login = await fetch(`${base}/auth/login?returnTo=/settings/`, { redirect: "manual" });
  assert.equal(login.status, 302);
  const cookies = login.headers.getSetCookie();
  const session = cookies.find((c) => c.startsWith("portal_session=") && !/portal_session=;/.test(c));
  assert.ok(session, "expected a portal_session cookie");
  assert.match(session, /Domain=cos\.example\.com/);
  assert.ok(
    cookies.some((c) => c.startsWith("portal_session=;") && !c.includes("Domain=")),
    "expected the stale host-only portal_session to be cleared",
  );
});

test("sign-in returns the visitor to the app they came from, not the chat home", async () => {
  const login = await fetch(`${base}/auth/login?returnTo=${encodeURIComponent(APP_URL)}`, { redirect: "manual" });
  assert.equal(login.status, 302);
  assert.equal(login.headers.get("location"), "https://contracts.apps.cos.example.com/?dpl_signin=1");
});

test("only single-label app hosts under the apps domain survive the returnTo", async () => {
  const rejected = [
    "https://evil.com/",
    "http://contracts.apps.cos.example.com/",
    "https://a.b.apps.cos.example.com/",
    "https://notapps.cos.example.com/",
    "https://contracts.apps.cos.example.com.evil.com/",
    "https://user:pw@contracts.apps.cos.example.com/",
  ];
  for (const returnTo of rejected) {
    const res = await fetch(`${base}/auth/login?returnTo=${encodeURIComponent(returnTo)}`, { redirect: "manual" });
    assert.equal(res.headers.get("location"), "/", `expected "/" for ${returnTo}`);
  }
});

test("the cookie-domain boot check matches the browser's suffix rule", () => {
  assert.equal(hostIsWithinDomain("cos.example.com", "cos.example.com"), true);
  assert.equal(hostIsWithinDomain("apps.cos.example.com", "cos.example.com"), true);
  assert.equal(hostIsWithinDomain("contracts.apps.cos.example.com", "cos.example.com"), true);
  assert.equal(hostIsWithinDomain("COS.EXAMPLE.COM", ".cos.example.com"), true);
  assert.equal(hostIsWithinDomain("notcos.example.com", "cos.example.com"), false);
  assert.equal(hostIsWithinDomain("cos.example.com.evil.com", "cos.example.com"), false);
  assert.equal(hostIsWithinDomain("example.com", "cos.example.com"), false);
  assert.equal(hostIsWithinDomain("", "cos.example.com"), false);
  assert.equal(hostIsWithinDomain("cos.example.com", ""), false);
});

test("logout clears the cookie at both scopes", async () => {
  const out = await fetch(`${base}/auth/logout`, {
    method: "POST",
    headers: { origin: "http://localhost:18198" },
    redirect: "manual",
  });
  const cookies = out.headers.getSetCookie().filter((c) => c.startsWith("portal_session="));
  assert.ok(
    cookies.some((c) => /Domain=cos\.example\.com/.test(c)),
    "expected the domain-scoped cookie to be cleared",
  );
  assert.ok(
    cookies.some((c) => !/Domain=/.test(c)),
    "expected the host-only cookie to be cleared",
  );
});
