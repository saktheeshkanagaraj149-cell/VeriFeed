import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CheckpointSigner,
  TransparencyLog,
  consistencyProof,
  inclusionProof,
  leafHash,
  merkleRoot,
  verifyCheckpoint,
  verifyConsistency,
  verifyInclusion,
  verifyReceipt,
  type Receipt,
} from "../src/core-api.ts";

// RFC 6962 / Certificate Transparency reference leaves and roots.
const CT_LEAVES = ["", "00", "10", "2021", "3031", "40414243", "5051525354555657", "606162636465666768696a6b6c6d6e6f"];
const CT_ROOTS = [
  "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d",
  "fac54203e7cc696cf0dfcb42c92a1d9dbaf70ad9e621f4bd8d98662f00e3c125",
  "aeb6bcfe274b70a14fb067a5e5578264db0fa9b51af5e0ba159158f329e06e77",
  "d37ee418976dd95753c1c73862b9398fa2a2cf9b4ff0fdfe8b30cd95209614b7",
  "4e3bbb1f7b478dcfe71fb631631519a3bca12c9aefca1612bfce4c13a86264d4",
  "76e67dadbcdf1e10e1b74ddc608abd2f98dfb16fbce75277b5232a127f2087ef",
  "ddb89be403809e325750d3d263cd78929c2942b7942a34b77e122c9594a74c8c",
  "5dc9da79a70659a9ad559cb701ded9a2ab9d823aad2f4960cfe370eff4604328",
];

function leaves(n: number): string[] {
  return Array.from({ length: n }, (_, i) => leafHash(i.toString(16).padStart(64, "0")));
}

test("Merkle roots match RFC 6962 reference vectors", () => {
  const hashed = CT_LEAVES.map(leafHash);
  for (let n = 1; n <= 8; n++) {
    assert.equal(merkleRoot(hashed.slice(0, n)), CT_ROOTS[n - 1], `size ${n}`);
  }
});

test("inclusion proofs verify for every index of every size 1..64", () => {
  for (let n = 1; n <= 64; n++) {
    const l = leaves(n);
    const root = merkleRoot(l);
    for (let i = 0; i < n; i++) {
      assert.ok(verifyInclusion(l[i], i, n, inclusionProof(i, l), root), `size ${n} index ${i}`);
    }
  }
});

test("tampered inclusion proofs are rejected", () => {
  const l = leaves(13);
  const root = merkleRoot(l);
  const proof = inclusionProof(5, l);
  assert.equal(verifyInclusion(l[5], 6, 13, proof, root), false, "wrong index");
  assert.equal(verifyInclusion(l[4], 5, 13, proof, root), false, "wrong leaf");
  // Tree size is bound by the signed checkpoint; here we only check that a
  // size implying a different proof shape is rejected.
  assert.equal(verifyInclusion(l[5], 5, 8, proof, root), false, "wrong size");
  const bad = [...proof];
  bad[0] = bad[0].replace(/^./, (c) => (c === "0" ? "1" : "0"));
  assert.equal(verifyInclusion(l[5], 5, 13, bad, root), false, "altered sibling");
  assert.equal(verifyInclusion(l[5], 5, 13, proof.slice(1), root), false, "short proof");
});

test("consistency proofs verify for every pair of sizes 1..40", () => {
  const all = leaves(40);
  for (let n = 1; n <= 40; n++) {
    const rootN = merkleRoot(all.slice(0, n));
    for (let m = 1; m <= n; m++) {
      const rootM = merkleRoot(all.slice(0, m));
      const proof = consistencyProof(m, all.slice(0, n));
      assert.ok(verifyConsistency(m, n, rootM, rootN, proof), `${m} -> ${n}`);
    }
  }
});

test("rewritten history fails consistency", () => {
  const original = leaves(10);
  const rewritten = [...original];
  rewritten[3] = leafHash("ff".repeat(32));
  const oldRoot = merkleRoot(original.slice(0, 6));
  const proof = consistencyProof(6, rewritten);
  assert.equal(verifyConsistency(6, 10, oldRoot, merkleRoot(rewritten), proof), false);
});

function makeReceipt(log: TransparencyLog, signer: CheckpointSigner, index: number): Receipt {
  const size = index + 1;
  return {
    version: "verifeed.receipt.v1",
    entry: log.getEntries()[index],
    leaf_index: index,
    inclusion_proof: log.inclusionProof(index, size),
    checkpoint: signer.signCheckpoint("test.verifeed", size, log.root(size)),
  };
}

function demoLog(n: number): TransparencyLog {
  const log = new TransparencyLog();
  for (let i = 0; i < n; i++) {
    log.append({
      entry_id: `e${i}`,
      timestamp: "2026-12-20T00:00:00.000Z",
      action_type: "AIDecision",
      actor_type: "AI",
      policy_reason: `rule ${i}`,
      model_version: "m-1",
      subject_ref: null,
    });
  }
  return log;
}

test("genuine receipts verify against the trusted key", () => {
  const signer = new CheckpointSigner();
  const log = demoLog(7);
  for (let i = 0; i < 7; i++) {
    const r = verifyReceipt(makeReceipt(log, signer, i), [signer.publicKey]);
    assert.ok(r.verified, `receipt ${i}: ${JSON.stringify(r.checks)}`);
  }
});

test("receipts signed by an unknown key are rejected (forgery)", () => {
  const trusted = new CheckpointSigner();
  const attacker = new CheckpointSigner();
  const log = demoLog(3);
  const forged = makeReceipt(log, attacker, 2);
  const r = verifyReceipt(forged, [trusted.publicKey]);
  assert.equal(r.verified, false);
  assert.equal(r.checks.checkpoint_signature_valid, false);
});

test("edited entries and edited checkpoints are rejected", () => {
  const signer = new CheckpointSigner();
  const log = demoLog(5);
  const receipt = makeReceipt(log, signer, 3);

  const edited = structuredClone(receipt);
  edited.entry.policy_reason = "something else";
  assert.equal(verifyReceipt(edited, [signer.publicKey]).verified, false);

  const cp = structuredClone(receipt.checkpoint);
  cp.tree_size += 1;
  assert.equal(verifyCheckpoint(cp, [signer.publicKey]), false);
});

test("loading a log detects a broken chain or altered entry", () => {
  const entries = demoLog(4).getEntries().map((e) => ({ ...e }));
  assert.doesNotThrow(() => new TransparencyLog(entries));
  const altered = entries.map((e) => ({ ...e }));
  altered[2].policy_reason = "tampered";
  assert.throws(() => new TransparencyLog(altered), /Commitment mismatch/);
  const reordered = [entries[0], entries[2], entries[1], entries[3]];
  assert.throws(() => new TransparencyLog(reordered), /Chain broken/);
});

import { buildFrontier, frontierAppend, frontierRoot, frontierSize, type Frontier } from "../src/core-api.ts";

test("frontier appends match the full tree: root and last-leaf proof, sizes 1..200", () => {
  const all = leaves(200);
  let f: Frontier = [];
  for (let n = 1; n <= 200; n++) {
    const { frontier, proof } = frontierAppend(f, all[n - 1]);
    f = frontier;
    const prefix = all.slice(0, n);
    assert.equal(frontierSize(f), n);
    assert.equal(frontierRoot(f), merkleRoot(prefix), `root at ${n}`);
    assert.deepEqual(proof, inclusionProof(n - 1, prefix), `proof at ${n}`);
  }
  assert.deepEqual(buildFrontier(all), f);
  assert.equal(frontierRoot([]), merkleRoot([]));
});
