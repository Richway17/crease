import type { Counts, Fold } from "./engine.ts";
import type { Reveal } from "./puzzle.ts";

/**
 * A sheet as the web build ships it: shape, counts and a sealed reward. The reward is
 * encrypted with a key made from the opened windows, so only the solved sheet opens it.
 */
export type SealedSheet = { fold: Fold; cols: number; rows: number; need: Counts; cuts: number; iv: string; box: string };

const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function keyFor(open: Iterable<string>): Promise<CryptoKey> {
  const material = `crease:${[...open].sort().join(";")}`;
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(material));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function sealReveal(open: Iterable<string>, reveal: Reveal, iv: Uint8Array): Promise<{ iv: string; box: string }> {
  const key = await keyFor(open);
  const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, enc.encode(JSON.stringify(reveal)));
  return { iv: toB64(iv), box: toB64(new Uint8Array(box)) };
}

export async function openSealed(sheet: SealedSheet, open: Iterable<string>): Promise<Reveal | null> {
  try {
    const key = await keyFor(open);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(sheet.iv) as BufferSource }, key, fromB64(sheet.box) as BufferSource);
    const reveal = JSON.parse(dec.decode(plain)) as Reveal;
    return typeof reveal.title === "string" && typeof reveal.line === "string" ? reveal : null;
  } catch {
    return null;
  }
}
