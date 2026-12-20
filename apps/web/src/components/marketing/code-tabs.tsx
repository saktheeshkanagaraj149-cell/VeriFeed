"use client";

import { useState } from "react";

const SNIPPETS: Record<string, string> = {
  TypeScript: `import { VeriFeed } from "@verifeed/sdk";

const vf = new VeriFeed({ apiKey: process.env.VERIFEED_API_KEY! });

const receipt = await vf.record({
  action_type: "AIDecision",
  actor_type: "AI",
  model_version: "credit-scorer-v3.2",
  policy_reason: "Declined: debt-to-income 52% exceeds 45% limit",
});

await vf.verifyOffline(receipt); // { verified: true, ... }`,
  Python: `import os, requests

r = requests.post(
    f"{os.environ['VERIFEED_URL']}/api/v1/entries",
    headers={"Authorization": f"Bearer {os.environ['VERIFEED_API_KEY']}"},
    json={
        "action_type": "AIDecision",
        "actor_type": "AI",
        "model_version": "credit-scorer-v3.2",
        "policy_reason": "Declined: debt-to-income 52% exceeds 45% limit",
    },
    timeout=10,
)
receipt = r.json()["receipt"]  # store it next to the decision`,
  curl: `curl -X POST "$VERIFEED_URL/api/v1/entries" \\
  -H "Authorization: Bearer $VERIFEED_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"action_type":"AIDecision","actor_type":"AI",
       "model_version":"credit-scorer-v3.2",
       "policy_reason":"Declined: debt-to-income 52% exceeds 45% limit"}'

# Anyone can verify, no key needed:
curl -X POST "$VERIFEED_URL/api/verify" -d @receipt.json`,
};

export function CodeTabs() {
  const langs = Object.keys(SNIPPETS);
  const [lang, setLang] = useState(langs[0]);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SNIPPETS[lang]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mk-tabs">
      <div className="mk-tablist" role="tablist" aria-label="Code language">
        {langs.map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={l === lang}
            className="mk-tab"
            onClick={() => {
              setLang(l);
              setCopied(false);
            }}
          >
            {l}
          </button>
        ))}
        <button type="button" className="mk-tab-copy" onClick={() => void copy()} aria-live="polite">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mk-code" role="tabpanel" aria-label={`${lang} example`}>
        {SNIPPETS[lang]}
      </pre>
    </div>
  );
}
