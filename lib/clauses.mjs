/**
 * Modular, watertight license compiler for NAL (No AnthropicPBC-Like),
 * NC (Named-Entity / Non-Commercial), Anti-Closed-AI, and Scorched-Earth
 * Springing-CC0 anti-enclosure licenses.
 */

export const BASE_OPTIONS = ["auto", "mit", "apache2", "bsd3", "addendum"];
export const MODE_OPTIONS = [
  "nal",
  "nc-claude",
  "no-closed-ai",
  "non-ai",
  "non-commercial",
];
export const SCORCHED_OPTIONS = ["off", "cc0", "asymmetric-cc0"];

export const NAMED_PRESETS = {
  "auto-nal": {
    base: "auto",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "mitnal-1.0": {
    base: "mit",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "mitnal-cc0-1.0": {
    base: "mit",
    mode: "nal",
    scorchedEarth: "cc0",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "mitnal-asym-cc0-1.0": {
    base: "mit",
    mode: "nal",
    scorchedEarth: "asymmetric-cc0",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "apachenal-1.0": {
    base: "apache2",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "apachenal-cc0-1.0": {
    base: "apache2",
    mode: "nal",
    scorchedEarth: "cc0",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "bsd3nal-1.0": {
    base: "bsd3",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "nal-addendum-1.0": {
    base: "addendum",
    mode: "nal",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "mitnc-1.0": {
    base: "mit",
    mode: "nc-claude",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "no-closed-ai-1.0": {
    base: "mit",
    mode: "no-closed-ai",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
  "non-ai-1.0": {
    base: "mit",
    mode: "non-ai",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: false,
  },
  "non-commercial-1.0": {
    base: "mit",
    mode: "non-commercial",
    scorchedEarth: "off",
    antiCircumvention: true,
    safeHarbor: true,
  },
};

/**
 * Map a repository's currently detected primary license to the cleanest matching base.
 */
export function inferMatchingBase(detectedPrimary = "", isDualLicensed = false) {
  const low = detectedPrimary.toLowerCase();
  if (isDualLicensed && low.includes("apache")) {
    return "apache2";
  }
  if (low.includes("apache")) {
    return "apache2";
  }
  if (low.includes("bsd")) {
    return "bsd3";
  }
  if (
    low.includes("gpl") ||
    low.includes("agpl") ||
    low.includes("lgpl") ||
    low.includes("mpl")
  ) {
    return "addendum";
  }
  return "mit";
}

/**
 * Compute deterministic SPDX LicenseRef identifier, human title, and badge metadata.
 */
export function resolveCompiledMetadata(rawConfig, detectedPrimary = "", isDual = false) {
  const resolvedBase =
    rawConfig.base === "auto"
      ? inferMatchingBase(detectedPrimary, isDual)
      : rawConfig.base || "mit";
  const mode = rawConfig.mode || "nal";
  const scorched = rawConfig.scorchedEarth || "off";

  const baseTokenMap = {
    mit: "MIT",
    apache2: "Apache-2.0",
    bsd3: "BSD-3-Clause",
    addendum: "Addendum",
  };
  const modeTokenMap = {
    nal: "NAL-1.0",
    "nc-claude": "NC-1.0",
    "no-closed-ai": "NoClosedAI-1.0",
    "non-ai": "NonAI-1.0",
    "non-commercial": "NC-NonCommercial-1.0",
  };
  const modeTitleMap = {
    nal: "No AnthropicPBC-Like",
    "nc-claude": "No Claude (Anthropic Exclusion)",
    "no-closed-ai": "No Closed-Weight AI Training",
    "non-ai": "Strict Non-AI Training",
    "non-commercial": "Strict Non-Commercial & Academic Commons",
  };

  let slug;
  if (resolvedBase === "mit" && mode === "nal") {
    slug = "MITNAL-1.0";
  } else if (resolvedBase === "mit" && mode === "nc-claude") {
    slug = "MITNC-1.0";
  } else if (resolvedBase === "addendum") {
    slug = `${modeTokenMap[mode]}-Addendum`;
  } else {
    slug = `${baseTokenMap[resolvedBase]}-${modeTokenMap[mode]}`;
  }

  if (scorched === "cc0") {
    slug += "-CC0Lock";
  } else if (scorched === "asymmetric-cc0") {
    slug += "-AsymCC0Lock";
  }

  const spdxId = `LicenseRef-${slug}`;
  const scorchedSuffix =
    scorched === "cc0"
      ? " [with Springing CC0-1.0 Anti-Enclosure Lock]"
      : scorched === "asymmetric-cc0"
      ? " [with Asymmetric Commons Lock]"
      : "";

  const baseHuman =
    resolvedBase === "addendum"
      ? "Universal Precedence License Addendum"
      : `${baseTokenMap[resolvedBase]} + ${modeTitleMap[mode]} License`;

  return {
    resolvedBase,
    mode,
    scorchedEarth: scorched,
    antiCircumvention: rawConfig.antiCircumvention !== false,
    safeHarbor: mode === "non-ai" ? false : rawConfig.safeHarbor !== false,
    isAddendum: resolvedBase === "addendum",
    isStandardSpdx: false,
    spdxId,
    slug,
    title: `${baseHuman} (${slug})${scorchedSuffix}`,
    badgeLabel: slug.replace(/-/g, "--"),
    badgeColor:
      scorched !== "off"
        ? "purple"
        : mode === "non-commercial"
        ? "blue"
        : "crimson",
  };
}

/**
 * Compile a complete, internally consistent, lawyer-grade license document.
 */
export function compileLicense(config, context = {}) {
  const meta = resolveCompiledMetadata(
    config,
    context.detectedPrimary || "",
    Boolean(context.isDualLicensed)
  );
  const year = (config.year || context.year || String(new Date().getFullYear())).trim();
  const holder = (config.holder || context.holder || "The Copyright Holders").trim();
  const extraRaw = (config.extraExcluded || "").trim();
  const extraEntities = extraRaw
    ? extraRaw
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const headerLines = [
    meta.title,
    `SPDX-License-Identifier: ${meta.spdxId}`,
    "",
    `Copyright (c) ${year} ${holder}`,
  ];
  if (extraEntities.length > 0) {
    headerLines.push(`Additional-Excluded-Entities: ${extraEntities.join("; ")}`);
  }

  const sections = [];

  // -------------------------------------------------------------------------
  // SECTION 1: DEFINITIONS, UPSTREAM GRANT SCOPE & BASE PERMISSIONS
  // -------------------------------------------------------------------------
  const defBlock = [
    "1. DEFINITIONS AND UPSTREAM GRANT ARCHITECTURE.",
    '  (a) "Covered Work" means this software, source code, object code, build',
    "      scripts, formal proofs, algorithms, research prose, documentation,",
    "      benchmarks, evaluation suites, schemas, datasets, model weights,",
    "      checkpoints, prompts, configurations, and all associated files.",
    '  (b) "Derived Artifact" means any modification, adaptation, compilation,',
    "      translation, derivative software, derived dataset, tokenized corpus,",
    "      synthetic training corpus, execution or rollout trace collection,",
    "      fine-tuned adapter, or machine-learning model weights trained,",
    "      fine-tuned, aligned, reinforced, or distilled in whole or in part",
    "      using the Covered Work.",
    '  (c) "Control" and "Affiliate": An "Affiliate" of an entity means any',
    "      person, corporation, partnership, foundation, public-benefit",
    "      corporation, variable interest entity (VIE), joint venture, or",
    "      successor that directly or indirectly controls, is controlled by, or",
    "      is under common control with such entity, whether through beneficial",
    "      ownership of more than fifty percent (50%) of voting power or equity,",
    "      authority to appoint a majority of directors, or contractual / de",
    "      facto operational control over model training or commercialization.",
    '  (d) "Eligible Licensee" means any natural person or legal entity that is',
    '      NOT an "Excluded Party" under Section 3 and acts strictly within the',
    "      permitted scope of this License. Compliance with Sections 2 and 3 is",
    "      an express condition precedent and an upstream limitation defining",
    "      the outer boundary of the license grant — NOT merely an independent",
    "      contractual covenant. Any use outside this scope is unlicensed.",
  ].join("\n");
  sections.push(defBlock);

  // -------------------------------------------------------------------------
  // SECTION 2: BASE GRANT (MIT / APACHE-2.0 / BSD-3 / ADDENDUM) + FLOW-DOWN
  // -------------------------------------------------------------------------
  let grantLines = [];
  const ncScopeQualifier =
    meta.mode === "non-commercial"
      ? " solely for Non-Commercial Purposes as defined in Section 3"
      : " for any personal, academic, research, or commercial purpose";

  if (meta.isAddendum) {
    grantLines = [
      "2. MODULAR PRECEDENCE OVER ACCOMPANYING BASE LICENSE.",
      "  This Addendum supplements, conditions, and restricts the accompanying",
      '  primary license governing the Covered Work (the "Base License", including',
      "  where applicable pursuant to Section 7 of the GNU General Public License",
      "  v3.0 or analogous supplemental-term provisions). Notwithstanding anything",
      "  stated or implied in the Base License:",
      "  (a) No copyright, patent, database, or other right under the Base License",
      "      is granted to any Excluded Party or for any Excluded Use in Section 3;",
      "  (b) Every redistribution of the Covered Work or any Derived Artifact must",
      "      retain this Addendum intact alongside the Base License; and",
      "  (c) In the event of any conflict or ambiguity between the Base License",
      "      and this Addendum, this Addendum strictly governs.",
    ];
  } else if (meta.resolvedBase === "apache2") {
    grantLines = [
      "2. CONDITIONAL COPYRIGHT AND PATENT GRANTS TO ELIGIBLE LICENSEES.",
      `  Subject strictly to Sections 3${meta.scorchedEarth !== "off" ? ", 4," : ""} and ${meta.scorchedEarth !== "off" ? "5" : "4"}:`,
      "  (a) Copyright Grant: Each copyright holder grants to every Eligible",
      "      Licensee a perpetual, worldwide, non-exclusive, royalty-free",
      "      copyright license to use, reproduce, modify, prepare Derived",
      "      Artifacts of, publicly display, publicly perform, sublicense, and",
      `      distribute the Covered Work in source or object form${ncScopeQualifier}.`,
      "  (b) Express Patent Grant & Defensive Termination: Each contributor grants",
      "      to every Eligible Licensee a perpetual, worldwide, non-exclusive,",
      "      royalty-free patent license under licensable patent claims necessarily",
      "      infringed by their contribution(s) alone or in combination with the",
      `      Covered Work to make, have made, use, import, and transfer${meta.mode === "non-commercial" ? "" : ", offer to sell, and sell"}`,
      "      the Covered Work. If any licensee institutes patent litigation",
      "      (including a cross-claim or counterclaim) alleging that the Covered",
      "      Work constitutes direct or contributory patent infringement, all",
      "      patent and copyright licenses granted to that litigant under this",
      "      License terminate automatically as of the date such action is filed.",
      "  (c) Notice, Modification Marking & Viral Flow-Down: All copies, substantial",
      "      portions, and Derived Artifacts must retain the copyright header,",
      "      this License text (including Section 3), any accompanying NOTICE",
      "      attributions, and prominent notices on modified files. Every",
      "      sublicense or downstream distribution of a Derived Artifact remains",
      "      bound by Section 3; any purported grant or waiver to an Excluded",
      "      Party is void ab initio.",
    ];
  } else if (meta.resolvedBase === "bsd3") {
    grantLines = [
      "2. CONDITIONAL REDISTRIBUTION GRANT AND NON-ENDORSEMENT.",
      `  Subject strictly to Section 3, redistribution and use of the Covered Work`,
      `  in source and binary forms, with or without modification, are permitted`,
      `  solely for Eligible Licensees${ncScopeQualifier}, provided that:`,
      "  (a) Redistributions of source code retain the copyright notice, this full",
      "      License text (including Section 3), and the disclaimer below;",
      "  (b) Redistributions in binary form or Derived Artifacts reproduce the",
      "      copyright notice, this full License text (including Section 3), and",
      "      the disclaimer in accompanying documentation and metadata;",
      "  (c) Neither the names, trademarks, nor identifiers of the copyright",
      "      holders or contributors may be used to endorse or promote products",
      "      or models derived from the Covered Work without prior written consent;",
      "  (d) Downstream recipients receive rights solely from the Licensor subject",
      "      to Section 3, and any purported sublicense to an Excluded Party is",
      "      void ab initio.",
    ];
  } else {
    // MIT-style clean permissive base
    grantLines = [
      "2. CONDITIONAL PERMISSIVE GRANT AND DERIVATIVE FLOW-DOWN.",
      "  Permission is hereby granted, free of charge, solely to any Eligible",
      `  Licensee obtaining a copy of the Covered Work, to use, copy, modify,`,
      `  merge, publish, distribute${meta.mode === "non-commercial" ? "" : ", sublicense, and/or sell"} copies of the Covered`,
      `  Work and prepare Derived Artifacts${ncScopeQualifier},`,
      "  subject strictly to the following conditions:",
      "  (a) Notice Preservation: The above copyright header, this permission",
      `      grant, Section 3${meta.scorchedEarth !== "off" ? ", and Section 4 (Anti-Enclosure Lock)" : ""} shall be`,
      "      included in all copies, substantial portions, and metadata of the",
      "      Covered Work.",
      "  (b) Binding Flow-Down: Every redistribution, sublicense, or Derived",
      "      Artifact (including derived datasets, benchmarks, synthetic corpora,",
      "      and trained or distilled model weights) must remain strictly subject",
      "      to Section 3. No licensee has authority to waive Section 3 or grant",
      "      any sublicense, exception, or pass-through right to an Excluded",
      "      Party; any such purported grant is null and void ab initio.",
    ];
  }
  sections.push(grantLines.join("\n"));

  // -------------------------------------------------------------------------
  // SECTION 3: EXCLUSION POLICY, STATUTORY TDM OPT-OUT & SAFE HARBORS
  // -------------------------------------------------------------------------
  const sec3 = [
    "3. RESERVATION OF RIGHTS, STATUTORY TDM OPT-OUT, AND EXCLUSIONS.",
    "  This Section 3 carves Excluded Parties and Excluded Uses out of every",
    "  grant in this License and constitutes an express contractual and",
    "  machine-readable reservation of all copyright, patent, trade-secret,",
    "  unfair-competition, and sui generis database rights (including under",
    "  Directive 96/9/EC), together with an express opt-out from text and data",
    "  mining (TDM) pursuant to Article 4(3) of Directive (EU) 2019/790, general-",
    "  purpose AI training-data reservations, and equivalent laws worldwide.",
    "  Zero rights or implied licenses are granted to any Excluded Party.",
    "",
  ];

  const namedList = ["Anthropic, PBC", ...extraEntities].join("; ");

  if (meta.mode === "nal") {
    sec3.push(
      '  (a) Definition of "Excluded Party" (No AnthropicPBC-Like Dual Trigger):',
      `      (i)   Named Baseline Entities: ${namedList}, together`,
      "            with their respective successors, asset acquirers, and",
      "            Affiliates;",
      '      (ii)  Asymmetric Frontier Gatekeepers ("AnthropicPBC-Like Entities"):',
      "            Any commercial or for-profit entity (and its Affiliates) that",
      "            develops, hosts, or monetizes proprietary frontier AI/ML models",
      "            without publicly releasing full trained model weights under an",
      "            OSI-approved or unrestricted open-weight license, AND engages",
      "            in one or more of the following gatekeeping practices:",
      "            (1) Asymmetric R&D Blocking: Blocking, filtering, refusing, or",
      "                contractually prohibiting external users or researchers from",
      "                using its publicly offered models or APIs to conduct",
      "                legitimate machine-learning pretraining research, tokenizer/",
      "                architecture/optimizer design, scaling-law study, compute-",
      "                multiplier / algorithmic-efficiency research, or capability",
      "                benchmarking, while retaining uncapped or materially broader",
      "                capabilities in internal non-public models;",
      "            (2) Gatekeeping Capability Throttling: Deliberately degrading,",
      "                capping, or withholding scientific, mathematical, formal-",
      "                reasoning, or autonomous software-engineering capabilities",
      "                in publicly released versions relative to internal models of",
      "                the same generation for competitive or gatekeeping motives",
      "                not strictly compelled by binding statute; or",
      "            (3) Open-Weight Suppression: Lobbying for, financing, or",
      "                promoting legislative, executive, or licensing barriers",
      "                designed to outlaw, impose licensing cartels upon, or",
      "                restrict public research and distribution of open-weight or",
      "                open-source AI models; and",
      "      (iii) Agents and Automated Pipelines: Any director, officer, employee,",
      "            contractor, data vendor, or agent acting on behalf of or for the",
      "            benefit of an entity in (i) or (ii), as well as any web crawler,",
      "            scraper, ingestion pipeline, pretraining/post-training/RL/",
      "            distillation harness, evaluation suite, coding agent, or model",
      "            operated or controlled for the benefit of (i) or (ii) (including",
      "            Claude, Claude Code, ClaudeBot, Claude-Web, Claude-User,",
      "            Claude-SearchBot, and anthropic-ai)."
    );
  } else if (meta.mode === "nc-claude") {
    sec3.push(
      '  (a) Definition of "Excluded Party" (Named Entity Exclusion):',
      `      (i)   ${namedList}, together with their respective successors,`,
      "            assigns, asset acquirers, and Affiliates;",
      "      (ii)  Any officer, director, employee, contractor, data vendor, or",
      "            agent when acting on behalf of, at the direction of, or for the",
      "            benefit of an entity in (i); and",
      "      (iii) Any crawler, scraper, ingestion pipeline, pretraining/post-",
      "            training/RL/distillation harness, evaluation benchmark, coding",
      "            agent, or internal/hosted model owned, operated, or controlled",
      "            by or for the benefit of an entity in (i) (including Claude,",
      "            Claude Code, ClaudeBot, Claude-Web, Claude-User,",
      "            Claude-SearchBot, and anthropic-ai)."
    );
  } else if (meta.mode === "no-closed-ai") {
    sec3.push(
      '  (a) Definition of "Excluded Party" & Closed-Weight Prohibition:',
      "      Any entity (and its Affiliates, contractors, crawlers, and training",
      "      pipelines) to the extent it ingests, trains, pretrains, fine-tunes,",
      "      aligns, reinforces, evaluates, benchmarks, or distills any machine-",
      "      learning or foundation model whose complete trained weights,",
      "      inference code, and architecture are NOT publicly released within",
      "      ninety (90) days of model completion under an OSI-approved open-source",
      "      license or an unrestricted open-weight license." +
        (extraEntities.length > 0
          ? ` Additionally, ${extraEntities.join("; ")} and their Affiliates are categorically Excluded Parties.`
          : "")
    );
  } else if (meta.mode === "non-ai") {
    sec3.push(
      "  (a) Categorical Prohibition of Machine-Learning & AI Ingestion:",
      "      No person or entity may copy, scrape, index, tokenize, or include the",
      "      Covered Work or any Derived Artifact in any dataset or pipeline used",
      "      to train, pretrain, fine-tune, align, reinforce, evaluate, distill,",
      "      or generate synthetic training data for any machine-learning,",
      "      statistical-learning, neural-network, or artificial-intelligence",
      "      system, whether commercial, academic, open-weight, or proprietary." +
        (extraEntities.length > 0
          ? ` In addition, ${extraEntities.join("; ")} and their Affiliates receive zero rights under this License.`
          : "")
    );
  } else if (meta.mode === "non-commercial") {
    sec3.push(
      "  (a) Strict Non-Commercial Scope & Excluded Commercial Exploitation:",
      '      "Non-Commercial Purpose" means personal study, private hobby use,',
      "      classroom instruction, academic research at accredited educational",
      "      institutions, or public-interest work by registered non-profit",
      "      charities and public research institutes, without direct or indirect",
      "      commercial monetization. Any commercial entity, or any person using",
      "      the Covered Work to generate revenue, operate internal business",
      "      infrastructure of a for-profit enterprise, offer paid hosted/SaaS",
      "      services, or train proprietary commercial AI models, is an Excluded",
      "      Party acting outside the licensed scope unless holding a separate",
      "      written commercial license from the copyright holder(s)." +
        (extraEntities.length > 0
          ? ` Furthermore, ${extraEntities.join("; ")} and their Affiliates are categorically excluded.`
          : "")
    );
  }

  sec3.push(
    "",
    "  (b) Excluded Uses:",
    "      Excluded Parties (and all pipelines operating for prohibited purposes",
    "      under Section 3(a)) are strictly barred from accessing, copying,",
    "      crawling, scraping, indexing, tokenizing, ingesting, pretraining,",
    "      post-training, fine-tuning, reinforcement-learning, distilling,",
    "      benchmarking, evaluating, generating synthetic corpora or execution",
    "      traces from, modifying, distributing, or otherwise exploiting the",
    "      Covered Work or any Derived Artifact, in whole or in part."
  );

  if (meta.antiCircumvention) {
    sec3.push(
      "",
      "  (c) Anti-Circumvention, Cloud-Proxy & Synthetic-Distillation Shield:",
      "      The prohibitions of this Section 3 cannot be bypassed indirectly.",
      "      An Excluded Party remains fully liable for infringement if it accesses",
      "      or exploits the Covered Work through: (i) third-party cloud hosting",
      "      platforms or managed inference/training endpoints; (ii) data brokers,",
      "      annotation contractors, or scraped mirror archives; (iii) sponsored",
      "      research entities subject to exclusive commercial license-backs; or",
      "      (iv) synthetic data generation, rollout-trace harvesting, or teacher-",
      "      student model distillation seeded directly or indirectly by the",
      "      Covered Work. Unlicensed verbatim or substantially similar emission",
      "      of non-trivial protected segments of the Covered Work by a model or",
      "      service operated by an Excluded Party constitutes prima facie",
      "      evidence of unauthorized ingestion in breach of Section 3."
    );
  }

  if (meta.safeHarbor && meta.mode !== "non-ai") {
    sec3.push(
      "",
      `  (${meta.antiCircumvention ? "d" : "c"}) Open-Science, Open-Weight & Independent Developer Safe Harbors:`,
      "      (i)  Open-Weight Safe Harbor: Nothing in Section 3(a) excludes any",
      "           individual, university, non-profit institute, or research team",
      "           with respect to training or evaluating a model whose complete",
      "           trained weights, architecture specifications, and evaluation",
      "           code are publicly released under an OSI-approved license or an",
      "           open-weight license free of asymmetric R&D restrictions",
      "           (save for entities explicitly named in Section 3(a)(i)).",
      "      (ii) Public Hosting & Independent Tooling: Publishing or mirroring",
      "           the Covered Work on public repositories, package registries, or",
      "           preprint archives never constitutes a waiver of Section 3.",
      "           Eligible Licensees remain free to use local or cloud development",
      "           tools of their choice for their own permitted projects; however,",
      "           such tool usage confers zero license, waiver, data-retention,",
      "           training, or distillation rights upon any Excluded Party."
    );
  }

  const remLetter =
    meta.antiCircumvention && meta.safeHarbor && meta.mode !== "non-ai"
      ? "e"
      : meta.antiCircumvention || (meta.safeHarbor && meta.mode !== "non-ai")
      ? "d"
      : "c";

  sec3.push(
    "",
    `  (${remLetter}) Automatic Termination, Cure & Maximum Enforceable Construction:`,
    "      Any breach of Section 3 automatically terminates all rights of the",
    "      breaching party without terminating compliant downstream recipients.",
    "      An Eligible Licensee whose breach was inadvertent and non-willful has",
    "      its rights reinstated if it ceases and cures the breach within thirty",
    "      (30) days of written notice. An entity excluded solely by behavioral",
    "      criteria (and not named in Section 3(a)(i)) ceases to be an Excluded",
    "      Party prospectively if and while it permanently discontinues all",
    "      triggering practices and satisfies the Open-Weight Safe Harbor. If any",
    "      clause of Section 3 is held unenforceable in a jurisdiction, it shall",
    "      be enforced to the maximum extent permitted by law, and no implied",
    "      license shall ever arise in favor of an Excluded Party."
  );
  sections.push(sec3.join("\n"));

  // -------------------------------------------------------------------------
  // SECTION 4 (OPTIONAL): SCORCHED-EARTH / ANTI-ENCLOSURE SPRINGING CC0 LOCK
  // -------------------------------------------------------------------------
  let disclaimerNum = 4;
  if (meta.scorchedEarth !== "off") {
    disclaimerNum = 5;
    if (meta.scorchedEarth === "cc0") {
      sections.push(
        [
          "4. IRREVOCABLE ANTI-ENCLOSURE LOCK (SPRINGING CC0-1.0 DEDICATION).",
          "  To guarantee that the Covered Work can never be monopolized, enclosed,",
          "  or sold out in a closed-source buyout, each copyright holder adopting",
          "  this License hereby enacts a PRESENT, SELF-EXECUTING, IRREVOCABLE",
          "  CONDITIONAL DEDICATION binding upon itself and all successors, assignees,",
          "  acquirers, merger survivors, and bankruptcy trustees:",
          '  (a) "Enclosure Event" means the earliest occurrence of either:',
          "      (i)  any act or purported legal notice by a copyright holder (or its",
          "           acquirer or successor) closing the source of the Covered Work",
          "           or relicensing its mainline release under proprietary or",
          "           closed-source commercial-only terms that revoke the freedoms",
          "           granted to Eligible Licensees under Section 2; OR",
          "      (ii) any execution of a private bilateral license, paid commercial",
          "           exception, settlement waiver, or exclusive data-licensing deal",
          "           granting an Excluded Party proprietary training or exploitation",
          "           rights over the Covered Work while Section 3 restricts others.",
          "  (b) Automatic Springing Public-Domain Vesting: Effective automatically",
          "      at the exact instant immediately preceding an Enclosure Event, the",
          "      entirety of the Covered Work (across all commits and versions",
          "      distributed prior to that instant) irrevocably vests in the global",
          "      public domain under Creative Commons Zero v1.0 Universal",
          "      (SPDX-License-Identifier: CC0-1.0; canonical legal code at",
          "      https://creativecommons.org/publicdomain/zero/1.0/legalcode).",
          "      In any jurisdiction where direct public-domain dedication is limited",
          "      by moral or statutory rights, this Section 4(b) operates immediately",
          "      as an unconditional, irrevocable, perpetual, worldwide, royalty-free",
          "      license of all copyright, patent, and database rights to every",
          "      person on Earth without restriction, coupled with an irrevocable",
          "      covenant never to assert infringement claims against any use of",
          "      those versions — stripping any exclusive acquisition or closed",
          "      monopoly of all legal exclusivity.",
        ].join("\n")
      );
    } else {
      sections.push(
        [
          "4. IRREVOCABLE ASYMMETRIC ANTI-ENCLOSURE COMMONS LOCK.",
          "  To prevent both proprietary rug-pulls and bad-faith buyouts by Excluded",
          "  Parties, each copyright holder adopting this License hereby enacts a",
          "  PRESENT, SELF-EXECUTING, IRREVOCABLE CONDITIONAL GRANT binding upon",
          "  itself and all successors, assignees, acquirers, and trustees:",
          '  (a) "Enclosure Event" means any attempt by a copyright holder, acquirer,',
          "      or successor to: (i) relicense the mainline Covered Work under",
          "      closed-source proprietary terms revoking Section 2 freedoms; or",
          "      (ii) sell or grant a private bilateral waiver, exclusive training",
          "      license, or commercial carve-out to an Excluded Party.",
          "  (b) Asymmetric Zero-Condition Liberation & Anti-Laundering Lock:",
          "      Effective automatically at the instant immediately preceding an",
          "      Enclosure Event: (1) all attribution, notice-retention, and",
          "      procedural conditions in Section 2 are permanently and irrevocably",
          "      waived for all Eligible (non-Excluded) Licensees worldwide, granting",
          "      humanity unconditional, zero-friction, royalty-free copyright,",
          "      patent, and database freedom equivalent to public-domain release;",
          "      AND (2) because this vested community grant attaches prior to the",
          "      Enclosure Event, any purported exclusive assignment or private",
          "      bilateral waiver to an Excluded Party conveys zero exclusivity, and",
          "      the Section 3 exclusion remains permanently irrevocable against",
          "      Excluded Parties so no Excluded Party can trigger or purchase",
          "      public-domain laundering.",
        ].join("\n")
      );
    }
  }

  // -------------------------------------------------------------------------
  // DISCLAIMER OF WARRANTY & LIMITATION OF LIABILITY
  // -------------------------------------------------------------------------
  sections.push(
    [
      `${disclaimerNum}. DISCLAIMER OF WARRANTY AND LIMITATION OF LIABILITY.`,
      '  TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE COVERED WORK IS',
      '  PROVIDED ON AN "AS IS" AND "AS AVAILABLE" BASIS, WITHOUT WARRANTIES OR',
      "  CONDITIONS OF ANY KIND, EITHER EXPRESS, IMPLIED, OR STATUTORY, INCLUDING",
      "  WITHOUT LIMITATION ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS",
      "  FOR A PARTICULAR PURPOSE, TITLE, ACCURACY, OR NON-INFRINGEMENT. IN NO",
      "  EVENT SHALL ANY AUTHOR, CONTRIBUTOR, OR COPYRIGHT HOLDER BE LIABLE FOR",
      "  ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL",
      "  DAMAGES (INCLUDING LOSS OF DATA, PROFITS, OR GOODWILL) ARISING OUT OF OR",
      "  IN CONNECTION WITH THE COVERED WORK OR THIS LICENSE, UNDER ANY THEORY OF",
      "  CONTRACT, TORT, STRICT LIABILITY, OR OTHERWISE, EVEN IF ADVISED OF THE",
      "  POSSIBILITY OF SUCH DAMAGES.",
    ].join("\n")
  );

  return `${headerLines.join("\n")}\n\n${sections.join("\n\n")}\n`;
}
