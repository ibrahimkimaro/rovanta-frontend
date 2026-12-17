"use client";

import { apiFetch, type UserPublic } from "@/lib/api";

const PASSKEY_HINT_COOKIE = "rovanta_passkey_hint";
const COOKIE_CONSENT_KEY = "rovanta_cookie_consent";

function setBrowserCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof document === "undefined") return;
  const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

export function getBrowserCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : null;
}

export function getCookieConsent(): "all" | "essential" | null {
  const v = getBrowserCookie(COOKIE_CONSENT_KEY);
  if (v === "all" || v === "essential") return v;
  return null;
}

export function saveCookieConsent(choice: "all" | "essential") {
  setBrowserCookie(COOKIE_CONSENT_KEY, choice, 60 * 60 * 24 * 365);
}

export function getSavedPasskeyHint(): { email: string; credentialId: string } | null {
  const raw = getBrowserCookie(PASSKEY_HINT_COOKIE);
  if (!raw || !raw.includes("|")) return null;
  const [email, credentialId] = raw.split("|");
  if (!email || !credentialId) return null;
  return { email, credentialId };
}

export function savePasskeyHint(email: string, credentialId: string) {
  setBrowserCookie(PASSKEY_HINT_COOKIE, `${email.trim().toLowerCase()}|${credentialId}`, 60 * 60 * 24 * 90);
}

export function clearPasskeyHint() {
  setBrowserCookie(PASSKEY_HINT_COOKIE, "", 0);
}

export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.credentials !== "undefined"
  );
}

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function registerDevicePasskey(token: string, email: string): Promise<string> {
  if (!isPasskeySupported()) {
    throw new Error("This browser/device does not support Face ID / Fingerprint Passkeys.");
  }

  const opts = await apiFetch<{
    challenge: string;
    rp_id: string;
    rp_name: string;
    user: { id: string; name: string; displayName: string };
  }>("/api/auth/passkey/register-options", { method: "POST" }, token);

  const enc = new TextEncoder();
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: base64UrlToUint8Array(opts.challenge),
      rp: { name: opts.rp_name, id: opts.rp_id },
      user: {
        id: enc.encode(opts.user.id),
        name: opts.user.name,
        displayName: opts.user.displayName,
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" },
        { alg: -257, type: "public-key" },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "preferred",
        residentKey: "preferred",
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!cred) throw new Error("Passkey registration was cancelled.");
  const resp = cred.response as AuthenticatorAttestationResponse;
  const credentialId = arrayBufferToBase64Url(cred.rawId);
  const clientDataJson = arrayBufferToBase64Url(resp.clientDataJSON);

  await apiFetch(
    "/api/auth/passkey/register-verify",
    {
      method: "POST",
      body: JSON.stringify({
        credential_id: credentialId,
        client_data_json: clientDataJson,
        device_label: navigator.userAgent.slice(0, 80),
      }),
    },
    token
  );

  savePasskeyHint(email, credentialId);
  return credentialId;
}

export async function loginWithDevicePasskey(
  emailOrHint?: string,
  rememberMe = true
): Promise<{ access_token: string; chat_token: string; user: UserPublic }> {
  if (!isPasskeySupported()) {
    throw new Error("Passkey sign-in is not supported on this browser.");
  }

  const hint = getSavedPasskeyHint();
  const payload =
    emailOrHint && emailOrHint.trim()
      ? { email: emailOrHint.trim().toLowerCase() }
      : hint
      ? { email: hint.email, credential_id: hint.credentialId }
      : {};

  const opts = await apiFetch<{
    challenge: string;
    rp_id: string;
    allow_credentials: string[];
  }>("/api/auth/passkey/login-options", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: base64UrlToUint8Array(opts.challenge),
      rpId: opts.rp_id,
      allowCredentials: opts.allow_credentials.map((id) => ({
        id: base64UrlToUint8Array(id),
        type: "public-key",
      })),
      userVerification: "preferred",
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!assertion) throw new Error("Face ID / Fingerprint verification was cancelled.");
  const resp = assertion.response as AuthenticatorAssertionResponse;
  const credentialId = arrayBufferToBase64Url(assertion.rawId);

  const res = await apiFetch<{ access_token: string; chat_token: string; user: UserPublic }>(
    "/api/auth/passkey/login-verify",
    {
      method: "POST",
      body: JSON.stringify({
        credential_id: credentialId,
        challenge: opts.challenge,
        client_data_json: arrayBufferToBase64Url(resp.clientDataJSON),
        authenticator_data: arrayBufferToBase64Url(resp.authenticatorData),
        remember_me: rememberMe,
      }),
    }
  );

  savePasskeyHint(res.user.email, credentialId);
  return res;
}
