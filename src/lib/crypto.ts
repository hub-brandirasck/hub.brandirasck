import crypto from "crypto";

const SECRET = process.env.SESSION_SIGNING_SECRET || "";

function requireSecret() {
  if (SECRET.length < 32) throw new Error("SESSION_SIGNING_SECRET must contain at least 32 characters.");
  return SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  try {
    if (!salt || !/^[a-f0-9]{128}$/i.test(keyHex)) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function encryptSensitivePayload(plainText: string): string {
  const key = crypto.createHash("sha256").update(requireSecret()).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function generateDailyAccessToken(): { slug: string; path: string } {
  const randomPart = crypto.randomBytes(20).toString("hex");
  const slug = `${Date.now().toString(36)}_${randomPart}`;
  return {
    slug,
    path: `/access/${slug}`,
  };
}

export function generateInvoiceVerificationHash(invoiceNumber: string, amountMad: number): string {
  return crypto
    .createHmac("sha256", requireSecret())
    .update(`${invoiceNumber}:${amountMad}`)
    .digest("hex")
    .slice(0, 24)
    .toUpperCase();
}
