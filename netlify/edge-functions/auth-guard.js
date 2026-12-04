/**
 * Netlify Edge Function: Server-side Firebase ID token verification for protected routes
 * and hard blocking of sensitive configuration/repository files.
 */

const FIREBASE_PROJECT_ID =
  globalThis.Netlify?.env?.get("FIREBASE_PROJECT_ID") || "mhtcet-unlocked";
const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const SESSION_COOKIE_NAME = "__session";

const PUBLIC_EXACT_PATHS = new Set(["/", "/index.html"]);
const PUBLIC_PREFIXES = ["/auth/", "/static/"];

const BLOCKED_EXACT_PATHS = new Set([
  "/.env",
  "/.gitignore",
  "/build-config.js",
  "/firestore.rules",
  "/storage.rules",
  "/package.json",
  "/package-lock.json",
  "/readme.md",
  "/design.md",
  "/netlify.toml"
]);

const SECURITY_HEADERS = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin"
};

let cachedCerts = null;
let certsExpiresAt = 0;

function isBlockedFile(pathname) {
  const lower = pathname.toLowerCase();
  if (BLOCKED_EXACT_PATHS.has(lower)) return true;
  if (lower.startsWith("/.env.")) return true;
  if (lower === "/.git" || lower.startsWith("/.git/") || lower.startsWith("/.git")) return true;
  if (lower.startsWith("/netlify/")) return true;
  return false;
}

function isPublicPath(pathname) {
  if (PUBLIC_EXACT_PATHS.has(pathname)) return true;
  if (pathname === "/auth") return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

function base64UrlToUint8Array(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeJwtPart(str) {
  const bytes = base64UrlToUint8Array(str);
  return JSON.parse(new TextDecoder().decode(bytes));
}

function pemToDer(pem) {
  const body = pem
    .replace(/-----BEGIN CERTIFICATE-----/g, "")
    .replace(/-----END CERTIFICATE-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function readAsn1Length(bytes, offset) {
  const first = bytes[offset];
  if (first < 0x80) {
    return { length: first, headerBytes: 1 };
  }
  const numBytes = first & 0x7f;
  let length = 0;
  for (let i = 0; i < numBytes; i++) {
    length = (length << 8) | bytes[offset + 1 + i];
  }
  return { length, headerBytes: 1 + numBytes };
}

function readAsn1Element(bytes, offset) {
  const tag = bytes[offset];
  const { length, headerBytes } = readAsn1Length(bytes, offset + 1);
  const start = offset;
  const contentStart = offset + 1 + headerBytes;
  const end = contentStart + length;
  return { tag, start, contentStart, end };
}

/**
 * Extracts SubjectPublicKeyInfo (SPKI) DER bytes from an X.509 Certificate DER buffer
 * so it can be imported directly via WebCrypto crypto.subtle.importKey("spki", ...).
 */
function extractSpkiFromX509(certDer) {
  const certSeq = readAsn1Element(certDer, 0);
  if (certSeq.tag !== 0x30) throw new Error("Invalid X.509 certificate SEQUENCE");

  const tbsCert = readAsn1Element(certDer, certSeq.contentStart);
  if (tbsCert.tag !== 0x30) throw new Error("Invalid TBSCertificate SEQUENCE");

  let cursor = tbsCert.contentStart;
  // Optional [0] EXPLICIT version tag (0xA0)
  if (certDer[cursor] === 0xa0) {
    cursor = readAsn1Element(certDer, cursor).end;
  }

  // Skip serialNumber, signature, issuer, validity, subject (5 ASN.1 elements)
  for (let i = 0; i < 5; i++) {
    cursor = readAsn1Element(certDer, cursor).end;
  }

  const spki = readAsn1Element(certDer, cursor);
  if (spki.tag !== 0x30) throw new Error("Invalid SubjectPublicKeyInfo SEQUENCE");
  return certDer.slice(spki.start, spki.end);
}

async function fetchFirebasePublicKeys(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase public keys: HTTP ${res.status}`);
  }

  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certsJson = await res.json();

  const importedKeys = {};
  for (const [kid, pem] of Object.entries(certsJson)) {
    const spki = extractSpkiFromX509(pemToDer(pem));
    importedKeys[kid] = await crypto.subtle.importKey(
      "spki",
      spki,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"]
    );
  }

  cachedCerts = importedKeys;
  certsExpiresAt = now + Math.max(60, maxAgeSeconds) * 1000;
  return cachedCerts;
}

async function verifyFirebaseIdToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  let header;
  let payload;
  try {
    header = decodeJwtPart(encodedHeader);
    payload = decodeJwtPart(encodedPayload);
  } catch {
    return null;
  }

  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (typeof payload.sub !== "string" || payload.sub.length === 0) return null;
  if (typeof payload.exp !== "number" || payload.exp <= nowSeconds) return null;
  if (typeof payload.iat !== "number" || payload.iat > nowSeconds + 60) return null;
  if (typeof payload.auth_time === "number" && payload.auth_time > nowSeconds + 60) return null;

  let keys = await fetchFirebasePublicKeys(false);
  let cryptoKey = keys[header.kid];
  if (!cryptoKey) {
    keys = await fetchFirebasePublicKeys(true);
    cryptoKey = keys[header.kid];
  }
  if (!cryptoKey) return null;

  const signingInput = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);
  const signatureBytes = base64UrlToUint8Array(encodedSignature);

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signatureBytes,
    signingInput
  );

  return valid ? payload : null;
}

function buildClearedCookieHeader(requestUrl) {
  const securePart = requestUrl.protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${securePart}`;
}

function redirectToLogin(requestUrl, clearCookie = false) {
  const requestedPath = `${requestUrl.pathname}${requestUrl.search}`;
  const loginUrl = new URL("/auth/auth.html", requestUrl.origin);
  loginUrl.searchParams.set("redirect", requestedPath);

  const headers = new Headers({
    Location: loginUrl.toString(),
    "Cache-Control": "private, no-store",
    ...SECURITY_HEADERS
  });

  if (clearCookie) {
    headers.set("Set-Cookie", buildClearedCookieHeader(requestUrl));
  }

  return new Response(null, { status: 302, headers });
}

export default async function authGuard(request, context) {
  const url = new URL(request.url);

  if (isBlockedFile(url.pathname)) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        ...SECURITY_HEADERS
      }
    });
  }

  if (isPublicPath(url.pathname)) {
    return context.next();
  }

  const cookies = parseCookies(request.headers.get("cookie") || "");
  const token = cookies[SESSION_COOKIE_NAME];

  if (!token) {
    return redirectToLogin(url, false);
  }

  try {
    const payload = await verifyFirebaseIdToken(token);
    if (!payload) {
      return redirectToLogin(url, true);
    }
  } catch {
    return redirectToLogin(url, true);
  }

  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
