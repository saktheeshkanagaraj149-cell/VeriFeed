/**
 * Example: a lending model declines an application, a human overrides it,
 * and both decisions get verifiable receipts.
 *
 *   VERIFEED_API_KEY=vf_live_... VERIFEED_LOG=acme-lending npm run example
 */
import { createHash } from "node:crypto";
import { VeriFeed } from "../src/index.ts";

const apiKey = process.env.VERIFEED_API_KEY;
const logSlug = process.env.VERIFEED_LOG;
if (!apiKey || !logSlug) {
  console.error("Set VERIFEED_API_KEY and VERIFEED_LOG (the log slug from the dashboard).");
  process.exit(1);
}

const vf = new VeriFeed({ apiKey, baseUrl: process.env.VERIFEED_URL ?? "http://localhost:3000" });

// Never send personal data: reference the application by a salted hash.
const applicationRef = createHash("sha256").update(`demo-salt:application-1042`).digest("hex");

const decision = await vf.record({
  action_type: "AIDecision",
  actor_type: "AI",
  model_version: "credit-scorer-v3.2",
  policy_reason: "Declined: debt-to-income ratio 52% exceeds 45% policy limit",
  subject_ref: applicationRef,
});
console.log(`AI decision recorded: ${decision.entry.entry_id} (leaf #${decision.leaf_index})`);

const override = await vf.record({
  action_type: "HumanOverride",
  actor_type: "Human",
  policy_reason: "Approved on appeal: verified additional income",
  subject_ref: applicationRef,
});
console.log(`Human override recorded: ${override.entry.entry_id} (leaf #${override.leaf_index})`);

const check = await vf.verifyOffline(decision);
console.log("Offline verification of the AI decision:", check.verified, check.checks);

const stillThere = await vf.verifyStillInLog(decision, logSlug);
console.log("Log only grew since then (consistency):", stillThere);

const tampered = structuredClone(decision);
tampered.entry.policy_reason = "Approved";
console.log("Tampered copy verifies?", (await vf.verifyOffline(tampered)).verified);
