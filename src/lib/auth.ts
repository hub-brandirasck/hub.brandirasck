import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE = "br_staff_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

type SessionPayload = { sub: string; iat: number; exp: number; nonce: string; sid?: string };

function getSecret() {
  const secret = process.env.SESSION_SIGNING_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SIGNING_SECRET must be configured with at least 32 characters.");
  }
  return secret;
}

function sign(value: string) {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

export function issueStaffSession(response: NextResponse, staffId: string, remember = false, sessionId?: string) {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    sub: staffId,
    iat: now,
    exp: now + (remember ? 60 * 60 * 24 * 30 : SESSION_TTL_SECONDS),
    nonce: crypto.randomBytes(16).toString("base64url"),
    sid: sessionId,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  response.cookies.set(SESSION_COOKIE, `${encoded}.${sign(encoded)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: remember ? 60 * 60 * 24 * 30 : SESSION_TTL_SECONDS,
  });
}

export function clearStaffSession(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function getStaffIdFromToken(token: string | undefined | null): string | null {
  try {
    if (!token) return null;
    const [encoded, suppliedSignature, extra] = token.split(".");
    if (!encoded || !suppliedSignature || extra) return null;
    const expected = Buffer.from(sign(encoded));
    const supplied = Buffer.from(suppliedSignature);
    if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || !Number.isFinite(payload.exp) || payload.exp <= now || payload.iat > now + 60) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

export function getStaffIdFromRequest(request: NextRequest): string | null {
  return getStaffIdFromToken(request.cookies.get(SESSION_COOKIE)?.value);
}

export function getSessionIdFromRequest(request: NextRequest): string | null {
  try {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const [encoded, signature] = token.split(".");
    if (!encoded || !signature || !getStaffIdFromToken(token)) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    return typeof payload.sid === "string" ? payload.sid : null;
  } catch { return null; }
}
