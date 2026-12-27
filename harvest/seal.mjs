// Seal the scholars' book rows: gzip, encrypt with a fresh AES-256-GCM key, and wrap that key with
// the comments Worker's public RSA-OAEP key. Only the Worker can unwrap it, for a signed-in scholar.
//   node harvest/seal.mjs <pubkey.json (JWK)> <rows.json> <out.json>
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { webcrypto as crypto } from "node:crypto";

const [keyFile, src, out] = process.argv.slice(2);
const RSA = { name: "RSA-OAEP", hash: "SHA-256" };
const b64 = buf => Buffer.from(buf).toString("base64");

const pub = await crypto.subtle.importKey("jwk", JSON.parse(readFileSync(keyFile, "utf8")), RSA, false, ["encrypt"]);
const raw = crypto.getRandomValues(new Uint8Array(32));
const aes = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
const iv = crypto.getRandomValues(new Uint8Array(12));
const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, gzipSync(readFileSync(src)));
const wrapped = await crypto.subtle.encrypt(RSA, pub, raw);
writeFileSync(out, JSON.stringify({ v: 1, wrapped: b64(wrapped), iv: b64(iv), data: b64(data) }));
