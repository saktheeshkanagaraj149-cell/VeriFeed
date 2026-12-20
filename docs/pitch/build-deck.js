// VeriFeed pitch deck (structured: theme, layouts, placeholders, sections)
const pptxgen = require("pptxgenjs");
const React = require("react");
const ReactDOMServer = require("react-dom/server");
const sharp = require("sharp");
const fa = require("react-icons/fa");
const { applyTheme } = require("./apply_theme.js");

const OUT = process.argv[2] || "VeriFeed-Pitch-Deck.pptx";

const THEME = {
  name: "VeriFeed",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "13262F", // ink
    lt1: "FFFFFF",
    dk2: "1F5143", // brand green
    lt2: "EEF3F1", // green tint
    accent1: "1F5143",
    accent2: "C2593F", // terracotta (sharp accent)
    accent3: "2E7D6B",
    accent4: "8FB8AA",
    accent5: "5C5A54", // muted text
    accent6: "E3EDE9",
    hlink: "1F5143",
    folHlink: "5C5A54",
  },
};
const HEX = THEME.colors;

async function iconPng(Icon, color = "#FFFFFF") {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(Icon, { size: 256, color }));
  const buf = await sharp(Buffer.from(svg)).resize(256, 256).png().toBuffer();
  return "image/png;base64," + buf.toString("base64");
}

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
  pres.title = "VeriFeed - Pitch";
  pres.author = "VeriFeed";
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  const C = pres.SchemeColor;

  // ---------------------------------------------------------------- layouts
  pres.defineSlideMaster({
    title: "Dark title",
    background: { color: C.text1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 1.3, w: 7.4, h: 2.2, fontSize: 54, bold: true, color: C.background1, align: "left", valign: "bottom", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 3.75, w: 7.4, h: 1.2, fontSize: 22, color: C.accent4, align: "left", valign: "top", margin: 0 }, text: "" } },
    ],
  });
  pres.defineSlideMaster({
    title: "Content",
    background: { color: C.background1 },
    margin: [0.5, 0.6, 0.7, 0.6],
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.4, w: 12.1, h: 0.9, fontSize: 36, bold: true, color: C.text1, valign: "middle", margin: 0 }, text: "" } },
      { text: { text: "VeriFeed", options: { x: 0.6, y: 6.95, w: 3, h: 0.3, fontSize: 10, color: C.accent5, margin: 0 } } },
    ],
    slideNumber: { x: 12.2, y: 6.95, w: 0.5, h: 0.3, fontSize: 10, color: C.accent5, align: "right" },
  });

  // ---------------------------------------------------------------- icons
  const I = {};
  const iconSpecs = {
    robot: fa.FaRobot, gavel: fa.FaGavel, edit: fa.FaEdit, server: fa.FaServer, fingerprint: fa.FaFingerprint,
    receipt: fa.FaReceipt, check: fa.FaCheckCircle, scale: fa.FaBalanceScale, handshake: fa.FaHandshake,
    money: fa.FaMoneyCheckAlt, shield: fa.FaShieldAlt, usercheck: fa.FaUserCheck, store: fa.FaStore,
    landmark: fa.FaLandmark, key: fa.FaKey, users: fa.FaUsers, rocket: fa.FaRocket, code: fa.FaCode,
  };
  for (const [k, v] of Object.entries(iconSpecs)) I[k] = await iconPng(v);
  const checkGreen = await iconPng(fa.FaCheckCircle, "#" + HEX.accent1);

  const iconCircle = (slide, key, x, y, d = 0.7, fill = C.accent1) => {
    slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: "none" }, objectName: `icon-bg-${key}` });
    const pad = d * 0.24;
    slide.addImage({ data: I[key], x: x + pad, y: y + pad, w: d - 2 * pad, h: d - 2 * pad, altText: key, objectName: `icon-${key}` });
  };
  const card = (slide, x, y, w, h, name, fill = C.background2) =>
    slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { type: "none" }, objectName: name });

  // ================================================================ 1. Title
  pres.addSection({ title: "Opening" });
  let s = pres.addSlide({ masterName: "Dark title", sectionTitle: "Opening" });
  s.addText("VeriFeed", { placeholder: "title" });
  s.addText("Tamper-proof receipts for every AI decision", { placeholder: "body" });
  s.addText("Design partner pitch  ·  December 2026", { x: 0.8, y: 6.3, w: 7, h: 0.4, fontSize: 14, color: C.accent4, margin: 0, isTextBox: true });
  // receipt motif
  card(s, 8.7, 1.2, 3.9, 5.1, "receipt-card", C.background1);
  s.addText("RECEIPT", { x: 9.05, y: 1.5, w: 3.2, h: 0.4, fontSize: 14, bold: true, color: C.accent2, charSpacing: 4, margin: 0, isTextBox: true });
  s.addText(
    [
      { text: "AIDecision", options: { bold: true, breakLine: true } },
      { text: "model  credit-scorer-v3.2", options: { breakLine: true } },
      { text: "reason  DTI above 45% limit", options: { breakLine: true } },
      { text: "leaf  #1042  of  1043", options: { breakLine: true } },
      { text: "root  8f3c…e21a" },
    ],
    { x: 9.05, y: 2.05, w: 3.3, h: 2.4, fontSize: 14, color: C.text1, fontFace: "Courier New", paraSpaceAfter: 6, valign: "top", margin: 0, isTextBox: true }
  );
  s.addShape(pres.shapes.LINE, { x: 9.05, y: 4.7, w: 3.2, h: 0, line: { color: HEX.accent4, width: 1, dashType: "dash" }, objectName: "receipt-tear" });
  s.addImage({ data: checkGreen, x: 9.05, y: 5.05, w: 0.5, h: 0.5, altText: "verified", objectName: "receipt-check" });
  s.addText("Verified: signed by the log key", { x: 9.7, y: 5.0, w: 2.7, h: 0.6, fontSize: 14, bold: true, color: C.accent1, valign: "middle", margin: 0, isTextBox: true });
  s.addNotes("VeriFeed gives every automated decision a receipt that anyone can verify, without trusting us or the company that made the decision. The card on the right is what a receipt carries: the decision, the model version, the reason, its place in a signed log.");

  // ================================================================ 2. Problem
  pres.addSection({ title: "Problem and solution" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Problem and solution" });
  s.addText("Today's decision records can't be trusted", { placeholder: "title" });
  const problems = [
    ["robot", "Decisions are automated", "Credit, hiring, insurance, moderation and AI agents now act with no human in the loop."],
    ["gavel", "Then they get challenged", "Regulators, auditors, customers and courts ask what the system did, when, and why."],
    ["edit", "Logs are editable", "Application logs and database rows can be changed by anyone with access, so they prove little."],
  ];
  problems.forEach(([ic, head, body], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.75, 3.8, 3.35, `problem-card-${i + 1}`);
    iconCircle(s, ic, x + 0.4, 2.15, 0.8);
    s.addText(head, { x: x + 0.4, y: 3.2, w: 3.0, h: 0.6, fontSize: 20, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText(body, { x: x + 0.4, y: 3.85, w: 3.0, h: 1.9, fontSize: 16, color: C.accent5, valign: "top", margin: 0, isTextBox: true });
  });
  s.addText("When a decision matters most, its record is the weakest link.", { x: 0.6, y: 5.5, w: 12.1, h: 0.6, fontSize: 18, italic: true, color: C.accent2, margin: 0, isTextBox: true });
  s.addNotes("The pain is not making decisions, it is proving them afterwards. When a decision is challenged, teams answer from records that anyone with database access could have changed, so the answer carries little weight.");

  // ================================================================ 3. Solution
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Problem and solution" });
  s.addText("One API call turns a decision into proof", { placeholder: "title" });
  const flow = [
    ["server", "Your system decides", "As today: model, rules or agent"],
    ["fingerprint", "VeriFeed records it", "Hashes, logs and signs it"],
    ["receipt", "You keep the receipt", "Stored next to the decision"],
    ["check", "Anyone verifies", "Offline, with the public key"],
  ];
  flow.forEach(([ic, head, body], i) => {
    const x = 0.6 + i * 3.15;
    card(s, x, 1.7, 2.7, 2.7, `flow-step-${i + 1}`);
    iconCircle(s, ic, x + 0.95, 1.95, 0.8);
    s.addText(head, { x: x + 0.2, y: 2.9, w: 2.3, h: 0.5, fontSize: 18, bold: true, color: C.text1, align: "center", margin: 0, isTextBox: true });
    s.addText(body, { x: x + 0.2, y: 3.4, w: 2.3, h: 0.8, fontSize: 14, color: C.accent5, align: "center", valign: "top", margin: 0, isTextBox: true });
    if (i < 3) s.addShape(pres.shapes.RIGHT_ARROW, { x: x + 2.78, y: 2.85, w: 0.3, h: 0.4, fill: { color: C.accent4 }, line: { type: "none" }, objectName: `flow-arrow-${i + 1}` });
  });
  card(s, 0.6, 4.75, 12.1, 1.85, "code-sample", C.text1);
  s.addText(
    [
      { text: "const receipt = await vf.record({", options: { breakLine: true } },
      { text: '  action_type: "AIDecision", model_version: "credit-scorer-v3.2",', options: { breakLine: true } },
      { text: '  policy_reason: "Declined: debt-to-income 52% exceeds 45% limit" });', options: { breakLine: true } },
      { text: "await vf.verifyOffline(receipt);   // true: unchanged, in the log, signed", options: { color: C.accent4 } },
    ],
    { x: 0.95, y: 4.95, w: 11.4, h: 1.5, fontSize: 15, fontFace: "Courier New", color: C.background1, valign: "middle", margin: 0, isTextBox: true }
  );
  s.addNotes("Integration is one call where the decision becomes final. The receipt is stored next to the decision. Anyone holding it and our public key can verify it, even offline.");

  // ================================================================ 4. How it works
  pres.addSection({ title: "Product" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Product" });
  s.addText("Built on the standard that secures the web", { placeholder: "title" });
  const steps = [
    ["Commit", "SHA-256 over the decision's canonical JSON, chained to the previous entry."],
    ["Log", "Each commitment is a leaf in an RFC 9162 Merkle tree, the format of Certificate Transparency."],
    ["Sign", "An Ed25519 checkpoint signs the log's name, size and root after every write."],
    ["Prove", "Inclusion proofs per receipt; consistency proofs show history only ever grew."],
  ];
  steps.forEach(([head, body], i) => {
    const y = 1.7 + i * 1.22;
    s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.8, h: 0.8, fill: { color: C.accent1 }, line: { type: "none" }, objectName: `step-num-bg-${i + 1}` });
    s.addText(String(i + 1), { x: 0.6, y, w: 0.8, h: 0.8, fontSize: 24, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText(head, { x: 1.65, y: y - 0.02, w: 1.6, h: 0.84, fontSize: 22, bold: true, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
    s.addText(body, { x: 3.3, y: y - 0.02, w: 4.6, h: 0.84, fontSize: 15, color: C.accent5, valign: "middle", margin: 0, isTextBox: true });
  });
  card(s, 8.5, 1.7, 4.2, 4.6, "forgery-box");
  s.addText("To fake a receipt, an attacker would need", { x: 8.85, y: 1.95, w: 3.5, h: 0.8, fontSize: 18, bold: true, color: C.text1, margin: 0, isTextBox: true });
  s.addText(
    [
      { text: "VeriFeed's private signing key", options: { bullet: true, breakLine: true } },
      { text: "and to rewrite every later checkpoint", options: { bullet: true, breakLine: true } },
      { text: "without anyone's saved copy noticing", options: { bullet: true } },
    ],
    { x: 8.85, y: 2.85, w: 3.5, h: 1.8, fontSize: 15, color: C.text1, paraSpaceAfter: 8, valign: "top", margin: 0, isTextBox: true }
  );
  s.addText("Tested: forged and edited receipts are rejected.", { x: 8.85, y: 5.2, w: 3.5, h: 0.8, fontSize: 14, italic: true, color: C.accent2, valign: "top", margin: 0, isTextBox: true });
  s.addNotes("We did not invent new cryptography. The log follows RFC 9162, the Merkle tree format behind Certificate Transparency, and our tests check it against the official reference vectors.");

  // ================================================================ 5. Product today
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Product" });
  s.addText("A working product, tested end to end", { placeholder: "title" });
  const built = [
    "Private log per customer, scoped API keys",
    "TypeScript SDK with offline verification",
    "Dashboard: logs, keys, usage",
    "Plans, exact usage metering, rate limits",
    "Public verify page and auditor endpoints",
    "O(log n) writes, safe under concurrency",
  ];
  built.forEach((t, i) => {
    const y = 1.75 + i * 0.78;
    s.addImage({ data: checkGreen, x: 0.6, y: y + 0.05, w: 0.4, h: 0.4, altText: "done", objectName: `built-check-${i + 1}` });
    s.addText(t, { x: 1.2, y, w: 5.6, h: 0.5, fontSize: 17, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
  });
  const stats = [
    ["46/46", "end-to-end checks passing"],
    ["10/10", "core tests, incl. RFC 6962 vectors"],
    ["5", "independent checks per receipt"],
  ];
  stats.forEach(([n, label], i) => {
    const y = 1.7 + i * 1.6;
    card(s, 7.4, y, 5.3, 1.35, `stat-${i + 1}`);
    s.addText(n, { x: 7.7, y: y + 0.12, w: 2.2, h: 1.1, fontSize: 48, bold: true, color: C.accent1, fontFace: THEME.headFontFace, valign: "middle", margin: 0, isTextBox: true });
    s.addText(label, { x: 9.95, y: y + 0.12, w: 2.55, h: 1.1, fontSize: 15, color: C.accent5, valign: "middle", margin: 0, isTextBox: true });
  });
  s.addNotes("Everything on the left exists and runs today. The end-to-end suites cover sign-up, recording, verification, forged and edited receipts, customer isolation, key revocation, quotas and rate limits.");

  // ================================================================ 6. Why now
  pres.addSection({ title: "Market" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Market" });
  s.addText("Pressure to prove AI decisions is rising", { placeholder: "title" });
  const why = [
    ["scale", "Regulation", "The EU AI Act requires high-risk AI systems to keep automatic logs. The DSA requires statements of reasons for moderation."],
    ["robot", "AI agents act", "Agents now issue refunds, send messages and change accounts. Each action needs an owner and a record."],
    ["handshake", "Disputes", "Fintech and marketplace disputes turn on records that nobody could have changed afterwards."],
  ];
  why.forEach(([ic, head, body], i) => {
    const y = 1.75 + i * 1.6;
    iconCircle(s, ic, 0.6, y + 0.1, 0.9);
    s.addText(head, { x: 1.8, y, w: 3.0, h: 1.1, fontSize: 22, bold: true, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
    s.addText(body, { x: 4.9, y, w: 7.8, h: 1.1, fontSize: 16, color: C.accent5, valign: "middle", margin: 0, isTextBox: true });
  });
  s.addNotes("Three forces make this urgent now: regulation that asks for logs, AI agents that take real actions, and disputes where the record itself is contested.");

  // ================================================================ 7. Customers
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Market" });
  s.addText("Who needs it first", { placeholder: "title" });
  const segs = [
    ["money", "Lending and fintech", "Credit decisions, fraud flags, account freezes"],
    ["shield", "Insurance", "Claims triage and pricing decisions"],
    ["usercheck", "HR tech", "Screening and ranking of candidates"],
    ["robot", "AI agent platforms", "Actions taken on users' behalf"],
    ["store", "Marketplaces", "Takedowns, suspensions, seller disputes"],
    ["landmark", "Public sector", "Eligibility and benefit decisions"],
  ];
  segs.forEach(([ic, head, body], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 0.6 + col * 4.1, y = 1.7 + row * 2.0;
    card(s, x, y, 3.8, 1.75, `segment-${i + 1}`, i === 0 ? C.accent6 : C.background2);
    iconCircle(s, ic, x + 0.3, y + 0.3, 0.7, i === 0 ? C.accent2 : C.accent1);
    s.addText(head, { x: x + 1.2, y: y + 0.25, w: 2.45, h: 0.5, fontSize: 18, bold: true, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
    s.addText(body, { x: x + 1.2, y: y + 0.8, w: 2.45, h: 0.8, fontSize: 14, color: C.accent5, valign: "top", margin: 0, isTextBox: true });
  });
  s.addText("First focus: mid-size lenders and fintechs, where AI decisions are regulated and records are contested.", { x: 0.6, y: 5.85, w: 12.1, h: 0.6, fontSize: 16, italic: true, color: C.accent2, margin: 0, isTextBox: true });
  s.addNotes("We start with lending and fintech: decisions are high-stakes and regulated, disputes are common, and mid-size companies buy rather than build.");

  // ================================================================ 8. Positioning
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Market" });
  s.addText("Where VeriFeed fits", { placeholder: "title" });
  const hdr = (t) => ({ text: t, options: { bold: true, color: HEX.lt1, fill: { color: HEX.dk2 } } });
  const rows = [
    [hdr("Category"), hdr("Examples"), hdr("What they do well"), hdr("What they lack")],
    ["AI observability", "LangSmith, Langfuse", "Trace model calls for debugging", "Traces are not tamper-evident evidence"],
    ["Transparency-log infrastructure", "Trillian, Sigstore", "Verifiable logs for certificates and software", "Not a product for business decisions"],
    ["Trust and safety tools", "Checkstep, ActiveFence", "Moderation workflows and policy", "Records still live in editable databases"],
    [
      { text: "VeriFeed", options: { bold: true, color: HEX.dk2 } },
      { text: "", options: {} },
      { text: "Decision-native, verifiable receipts", options: { bold: true, color: HEX.dk2 } },
      { text: "One API call; anyone can verify", options: { bold: true, color: HEX.dk2 } },
    ],
  ];
  s.addTable(rows, {
    x: 0.6, y: 1.7, w: 12.1, colW: [3.0, 2.6, 3.25, 3.25],
    fontSize: 15, color: HEX.dk1, fontFace: THEME.bodyFontFace,
    border: { type: "solid", pt: 0.75, color: "C8D5D0" }, rowH: 0.9, valign: "middle", margin: [0.08, 0.12, 0.08, 0.12],
    objectName: "positioning-table",
  });
  s.addNotes("Observability tools record what happened for engineers. Transparency logs prove integrity for certificates and software. VeriFeed combines both ideas for business decisions, with a schema and API built for them.");

  // ================================================================ 9. Business model
  pres.addSection({ title: "Business" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Business" });
  s.addText("Usage-based pricing that grows with volume", { placeholder: "title" });
  const tiers = [
    ["Starter", "Free", "10,000 decisions / month", ["Developers and evaluations", "Public verify page", "Hard monthly limit"]],
    ["Growth", "$199–$499 / mo", "500,000 decisions / month", ["Private logs, API keys", "Overage metered, never refused", "Auditor endpoints"]],
    ["Enterprise", "$2,500+ / mo", "Unlimited decisions", ["Dedicated keys in KMS/HSM", "Witness co-signing", "SLA and support"]],
  ];
  tiers.forEach(([name, price, vol, feats], i) => {
    const x = 0.6 + i * 4.1, hl = i === 1;
    card(s, x, 1.7, 3.8, 3.95, `tier-${name.toLowerCase()}`, hl ? C.accent1 : C.background2);
    const ink = hl ? C.background1 : C.text1, sub = hl ? C.background2 : C.accent5;
    s.addText(name, { x: x + 0.35, y: 1.95, w: 3.1, h: 0.5, fontSize: 20, bold: true, color: ink, margin: 0, isTextBox: true });
    s.addText(price, { x: x + 0.35, y: 2.5, w: 3.1, h: 0.7, fontSize: 28, bold: true, color: ink, fontFace: THEME.headFontFace, margin: 0, isTextBox: true });
    s.addText(vol, { x: x + 0.35, y: 3.2, w: 3.1, h: 0.45, fontSize: 15, color: sub, margin: 0, isTextBox: true });
    s.addText(
      feats.map((f, j) => ({ text: f, options: { bullet: true, breakLine: j < feats.length - 1 } })),
      { x: x + 0.35, y: 3.85, w: 3.1, h: 1.6, fontSize: 15, color: ink, paraSpaceAfter: 6, valign: "top", margin: 0, isTextBox: true }
    );
  });
  s.addText("Planned pricing, to be validated with design partners.", { x: 0.6, y: 5.95, w: 12.1, h: 0.4, fontSize: 12, italic: true, color: C.accent5, margin: 0, isTextBox: true });
  s.addNotes("Pricing follows decision volume, which tracks the value at risk. Starter drives adoption, Growth is the main business, Enterprise adds key custody and guarantees. These prices are hypotheses we will test in pilots.");

  // ================================================================ 10. Go-to-market
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Business" });
  s.addText("Path to first revenue: design partner pilots", { placeholder: "title" });
  const phases = [
    ["Now", "Product built and tested; pilot kit written"],
    ["Month 1", "Hosted deployment; 15 interviews with risk and compliance leads"],
    ["Months 2–3", "Three 6-week design partner pilots, free on Growth"],
    ["Month 4+", "First paid Growth contracts and published case studies"],
  ];
  s.addShape(pres.shapes.LINE, { x: 0.95, y: 2.55, w: 9.3, h: 0, line: { color: HEX.accent4, width: 2 }, objectName: "gtm-line" });
  phases.forEach(([when, what], i) => {
    const x = 0.6 + i * 3.1;
    const last = i === phases.length - 1;
    s.addShape(pres.shapes.OVAL, { x: x + 0.1, y: 2.3, w: 0.5, h: 0.5, fill: { color: last ? C.accent2 : C.accent1 }, line: { color: HEX.lt1, width: 3 }, objectName: `gtm-dot-${i + 1}` });
    s.addText(when, { x, y: 1.6, w: 2.8, h: 0.5, fontSize: 20, bold: true, color: C.text1, margin: 0, isTextBox: true });
    card(s, x, 3.1, 2.8, 1.65, `gtm-card-${i + 1}`);
    s.addText(what, { x: x + 0.25, y: 3.3, w: 2.3, h: 1.3, fontSize: 16, color: C.text1, valign: "top", margin: 0, isTextBox: true });
  });
  s.addText("Pilot success = every decision in the chosen flow recorded for 2 weeks, and an auditor verifies receipts without our help.", { x: 0.6, y: 5.2, w: 12.1, h: 0.7, fontSize: 16, italic: true, color: C.accent2, margin: 0, isTextBox: true });
  s.addNotes("We sell through pilots, not cold demos. Each pilot has agreed success criteria and ends with a continue, extend or stop decision.");

  // ================================================================ 11. Roadmap
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Business" });
  s.addText("Next on the roadmap", { placeholder: "title" });
  const lanes = [
    ["key", "Trust", ["Signing keys in KMS / HSM", "Independent witnesses", "SOC 2 readiness"]],
    ["rocket", "Scale", ["Hosted, multi-region deployment", "Stored tree nodes for fast proofs", "Self-serve log export"]],
    ["code", "Developer experience", ["SDK on npm, plus Python", "Webhooks for common AI stacks", "Payments and invoicing"]],
  ];
  lanes.forEach(([ic, head, items], i) => {
    const x = 0.6 + i * 4.1;
    card(s, x, 1.7, 3.8, 3.7, `roadmap-${i + 1}`);
    iconCircle(s, ic, x + 0.35, 2.0, 0.8);
    s.addText(head, { x: x + 1.35, y: 2.0, w: 2.3, h: 0.8, fontSize: 20, bold: true, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
    s.addText(
      items.map((t, j) => ({ text: t, options: { bullet: true, breakLine: j < items.length - 1 } })),
      { x: x + 0.35, y: 3.15, w: 3.1, h: 2.0, fontSize: 16, color: C.text1, paraSpaceAfter: 10, valign: "top", margin: 0, isTextBox: true }
    );
  });
  s.addNotes("Trust items come first, because buyers in regulated industries ask about key custody and certifications before anything else.");

  // ================================================================ 12. Team and ask
  pres.addSection({ title: "Close" });
  s = pres.addSlide({ masterName: "Content", sectionTitle: "Close" });
  s.addText("Team and what we're looking for", { placeholder: "title" });
  card(s, 0.6, 1.7, 5.4, 3.6, "team-card");
  iconCircle(s, "users", 0.95, 2.0, 0.8);
  s.addText("Founding team", { x: 1.95, y: 2.0, w: 3.8, h: 0.8, fontSize: 20, bold: true, color: C.text1, valign: "middle", margin: 0, isTextBox: true });
  s.addText(
    [
      { text: "Saktheesh Kanagaraj", options: { bold: true, breakLine: true } },
      { text: "Mahendran Kanagaraj", options: { bold: true, breakLine: true } },
      { text: "Building the cryptographic core, API and product", options: { color: HEX.accent5 } },
    ],
    { x: 0.95, y: 3.1, w: 4.8, h: 1.9, fontSize: 17, color: C.text1, paraSpaceAfter: 6, valign: "top", margin: 0, isTextBox: true }
  );
  card(s, 6.4, 1.7, 6.3, 3.6, "ask-card", C.accent1);
  s.addShape(pres.shapes.OVAL, { x: 6.75, y: 2.0, w: 0.8, h: 0.8, fill: { color: C.background1 }, line: { type: "none" }, objectName: "icon-bg-handshake" });
  s.addImage({ data: await iconPng(fa.FaHandshake, "#" + HEX.accent1), x: 6.94, y: 2.19, w: 0.42, h: 0.42, altText: "handshake", objectName: "icon-handshake" });
  s.addText("We're looking for", { x: 7.75, y: 2.0, w: 4.7, h: 0.8, fontSize: 20, bold: true, color: C.background1, valign: "middle", margin: 0, isTextBox: true });
  s.addText(
    [
      { text: "3 design partners with AI decisions under regulatory or dispute pressure", options: { bullet: true, breakLine: true } },
      { text: "A compliance or go-to-market co-founder or adviser", options: { bullet: true, breakLine: true } },
      { text: "Introductions to risk, compliance and legal leaders", options: { bullet: true } },
    ],
    { x: 6.75, y: 3.1, w: 5.6, h: 1.95, fontSize: 17, color: C.background1, paraSpaceAfter: 10, valign: "top", margin: 0, isTextBox: true }
  );
  s.addNotes("Our gap is on the go-to-market side: we are looking for someone who has sold to risk and legal teams, and for three design partners.");

  // ================================================================ 13. Closing
  s = pres.addSlide({ masterName: "Dark title", sectionTitle: "Close" });
  s.addText("Prove what your AI decided", { placeholder: "title" });
  s.addText("Pilot kit and live demo available on request", { placeholder: "body" });
  s.addImage({ data: await iconPng(fa.FaCheckCircle, "#" + HEX.accent4), x: 9.6, y: 2.1, w: 2.4, h: 2.4, altText: "verified", objectName: "closing-check" });
  s.addNotes("Close with the offer: a six-week pilot on the Growth plan at no cost, with a live demo of recording and verifying a decision.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
