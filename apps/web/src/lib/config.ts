import { CheckpointSigner } from "@verifeed/core-api";

/** True while `next build` is collecting page data (no secrets needed then). */
export const IS_BUILD_PHASE = process.env.NEXT_PHASE === "phase-production-build";

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new ConfigError(`${name} is not set. Add it to apps/web/.env.local (see .env.example).`);
  }
  return value;
}

/** Name of this log, bound into every signed checkpoint. */
export function logOrigin(): string {
  return process.env.VERIFEED_LOG_ORIGIN?.trim() || "verifeed.local/log";
}

const globalForSigner = globalThis as unknown as { __vfSigner?: CheckpointSigner };

/** Checkpoint signer from CHECKPOINT_SIGNING_KEY (base64, 32-byte Ed25519 seed). No fallbacks. */
export function getSigner(): CheckpointSigner {
  if (!globalForSigner.__vfSigner) {
    const seed = Buffer.from(requireEnv("CHECKPOINT_SIGNING_KEY"), "base64");
    if (seed.length !== 32) {
      throw new ConfigError("CHECKPOINT_SIGNING_KEY must be base64 of exactly 32 bytes.");
    }
    globalForSigner.__vfSigner = new CheckpointSigner(seed);
  }
  return globalForSigner.__vfSigner;
}

/**
 * Public keys whose checkpoints this server accepts: the current signer plus
 * any retired keys listed (comma-separated) in VERIFEED_TRUSTED_KEYS.
 */
export function trustedPublicKeys(): string[] {
  const extra = (process.env.VERIFEED_TRUSTED_KEYS || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return [getSigner().publicKey, ...extra];
}
