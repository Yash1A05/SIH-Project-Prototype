import { network } from "hardhat";
import fs from "node:fs";
import path from "node:path";
import { keccak256, toUtf8Bytes, Wallet } from "ethers";

// =========================================================
// LOAD BACKEND .ENV
// =========================================================

function loadBackendEnv() {
  const envPath = path.resolve(
    process.cwd(),
    "../backend/.env"
  );

  if (!fs.existsSync(envPath)) {
    throw new Error(`backend/.env not found: ${envPath}`);
  }

  const content = fs.readFileSync(envPath, "utf8");

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (
      !trimmed ||
      trimmed.startsWith("#") ||
      !trimmed.includes("=")
    ) {
      continue;
    }

    const index = trimmed.indexOf("=");

    const key = trimmed.slice(0, index).trim();

    let value = trimmed.slice(index + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

loadBackendEnv();

// =========================================================
// CONFIG
// =========================================================

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL;

const SUPABASE_SECRET =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY;

const MASTER_SECRET =
  process.env.BLOCKCHAIN_WALLET_MASTER_SECRET;

if (!SUPABASE_URL) {
  throw new Error("SUPABASE_URL missing");
}

if (!SUPABASE_SECRET) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY missing");
}

if (!MASTER_SECRET) {
  throw new Error("BLOCKCHAIN_WALLET_MASTER_SECRET missing");
}

// =========================================================
// SUPABASE GET
// =========================================================

async function supabaseGet(
  table: string,
  params: Record<string, string>
): Promise<any[]> {
  const url =
    `${SUPABASE_URL!.replace(/\/$/, "")}` +
    `/rest/v1/${table}?` +
    new URLSearchParams(params).toString();

  const response = await fetch(url, {
    method: "GET",
    headers: {
      apikey: SUPABASE_SECRET!,
      Authorization: `Bearer ${SUPABASE_SECRET!}`,
    },
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `Supabase ${table} failed (${response.status}): ${text}`
    );
  }

  return text ? JSON.parse(text) : [];
}

// =========================================================
// USER WALLET
// MUST MATCH backend/app.py
// =========================================================

function getUserWallet(userId: string) {
  const privateKey = keccak256(
    toUtf8Bytes(
      `${MASTER_SECRET}:${userId}`
    )
  );

  const wallet = new Wallet(privateKey);

  return {
    address: wallet.address,
    privateKey,
  };
}

// =========================================================
// LOAD ISSUED CREDITS
// =========================================================

async function fetchCarbonCredits(): Promise<any[]> {
  console.log("\n📦 Loading Supabase carbon credit ledger...");

  const credits = await supabaseGet(
    "carbon_credits",
    {
      select:
        "id,project_id,carbon_estimate_id,user_id,credits_tco2e,status,issued_at,created_at",
      status: "eq.Issued",
      order: "created_at.asc",
    }
  );

  console.log(
    `Issued credit records: ${credits.length}`
  );

  return credits;
}

// =========================================================
// LOAD MRV REPORTS
// =========================================================

async function fetchMRVReports(): Promise<any[]> {
  console.log("\n📄 Loading MRV reports...");

  const reports = await supabaseGet(
    "mrv_reports",
    {
      select:
        "project_id,report_id,verification_url,report_data,created_at",
      order: "created_at.asc",
    }
  );

  console.log(
    `MRV reports: ${reports.length}`
  );

  return reports;
}

// =========================================================
// PARSE REPORT DATA
// =========================================================

function parseReportData(value: unknown): any {
  if (!value) {
    return null;
  }

  if (typeof value === "object") {
    return value;
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  return null;
}

// =========================================================
// FIND MRV REPORT
// =========================================================

function findMatchingReport(
  projectId: string,
  reports: any[]
) {
  const candidates = reports.filter(
    (report) =>
      String(report.project_id || "") === projectId
  );

  if (candidates.length === 0) {
    return null;
  }

  // Prefer a report that already contains blockchain evidence.
  for (const report of candidates) {
    const data = parseReportData(
      report.report_data
    );

    const evidenceHash =
      data?.blockchain?.evidence_hash;

    if (evidenceHash) {
      return {
        report,
        reportData: data,
        evidenceHash,
      };
    }
  }

  // Otherwise use the latest/last matching report.
  const report =
    candidates[candidates.length - 1];

  return {
    report,
    reportData: parseReportData(
      report.report_data
    ),
    evidenceHash: null,
  };
}

// =========================================================
// CREATE FALLBACK EVIDENCE HASH
// =========================================================
function normalizeBytes32Hash(hash: string): string {
  const value = hash.trim();

  if (value.startsWith("0x")) {
    return value;
  }

  return `0x${value}`;
}

function createFallbackEvidenceHash(
  projectId: string,
  reportId: string
) {
  /*
   * Old MRV records may not contain blockchain.evidence_hash.
   *
   * For restoration we create a deterministic hash from:
   *
   * project UUID + report ID
   *
   * This does NOT change the original MRV data.
   * It only gives the restored local blockchain
   * a deterministic evidence identifier.
   */

  return keccak256(
    toUtf8Bytes(
      `BLUE-CARBON-RESTORE:${projectId}:${reportId}`
    )
  );
}

// =========================================================
// MAIN
// =========================================================

async function main() {
  const { ethers } =
    await network.connect();

  console.log(
    "\n=============================================="
  );

  console.log(
    " BLUE CARBON - BLOCKCHAIN RESTORE"
  );

  console.log(
    "=============================================="
  );

  // =====================================================
  // OWNER
  // =====================================================

  const [account] =
    await ethers.getSigners();

  const owner =
    await account.getAddress();

  console.log("\nOwner:", owner);

  // =====================================================
  // LOAD SUPABASE DATA
  // =====================================================

  const carbonCredits =
    await fetchCarbonCredits();

  const reports =
    await fetchMRVReports();

  if (carbonCredits.length === 0) {
    console.log(
      "\n❌ No Issued carbon credits found."
    );

    console.log(
      "Nothing to restore."
    );

    return;
  }

  // =====================================================
  // DEPLOY REGISTRY
  // =====================================================

  console.log(
    "\n🔗 Deploying BlueCarbonRegistry..."
  );

  const RegistryFactory =
    await ethers.getContractFactory(
      "BlueCarbonRegistry"
    );

  const registry =
    await RegistryFactory.deploy();

  await registry.waitForDeployment();

  const registryAddress =
    await registry.getAddress();

  console.log(
    "BlueCarbonRegistry:",
    registryAddress
  );

  // =====================================================
  // DEPLOY CARBON CREDIT
  // =====================================================

  console.log(
    "\n🪙 Deploying CarbonCredit..."
  );

  const CarbonCreditFactory =
    await ethers.getContractFactory(
      "CarbonCredit"
    );

  const carbonCredit =
    await CarbonCreditFactory.deploy();

  await carbonCredit.waitForDeployment();

  const carbonCreditAddress =
    await carbonCredit.getAddress();

  console.log(
    "CarbonCredit:",
    carbonCreditAddress
  );

  // =====================================================
  // RESTORE CREDITS
  // =====================================================

  let restored = 0;
  let skipped = 0;
  let failed = 0;

  const userTotals =
    new Map<string, number>();

  for (const credit of carbonCredits) {

    const userId =
      String(credit.user_id || "");

    const projectId =
      String(credit.project_id || "");

    const amount =
      Number(credit.credits_tco2e || 0);

    console.log(
      "\n----------------------------------------------"
    );

    console.log(
      "Project:",
      projectId
    );

    console.log(
      "User:",
      userId
    );

    console.log(
      "Amount:",
      amount,
      "BCC"
    );

    // ===================================================
    // VALIDATION
    // ===================================================

    if (!userId) {
      console.log(
        "⚠️ SKIPPED: user_id missing"
      );

      skipped++;
      continue;
    }

    if (!projectId || amount <= 0) {
      console.log(
        "⚠️ SKIPPED: invalid project/amount"
      );

      skipped++;
      continue;
    }

    // ===================================================
    // USER WALLET
    // ===================================================

    const userWallet =
      getUserWallet(userId);

    console.log(
      "User wallet:",
      userWallet.address
    );

    // ===================================================
    // FIND MRV REPORT
    // ===================================================

    const match =
      findMatchingReport(
        projectId,
        reports
      );

    let reportId = "";
    let verificationUrl = "";
    let evidenceHash = "";

    if (match) {

      const report =
        match.report;

      const reportData =
        match.reportData || {};

      reportId =
        String(
          report.report_id ||
          reportData.report_id ||
          ""
        );

      verificationUrl =
        String(
          report.verification_url ||
          reportData.verification_url ||
          ""
        );

      evidenceHash =
        match.evidenceHash || "";
    }

    // ===================================================
    // FALLBACK REPORT ID
    // ===================================================

    if (!reportId) {

      reportId =
        `RESTORE-${projectId}`;

      console.log(
        "⚠️ MRV report ID missing."
      );

      console.log(
        "Using fallback:",
        reportId
      );
    }

    // ===================================================
    // FALLBACK EVIDENCE
    // ===================================================

    if (!evidenceHash) {

      evidenceHash =
        createFallbackEvidenceHash(
          projectId,
          reportId
        );

      console.log(
        "ℹ️ No original evidence hash."
      );

      console.log(
        "Generated deterministic restore hash:",
        evidenceHash
      );
    } else {

      console.log(
        "Original evidence hash:",
        evidenceHash
      );
    }

    // Supabase may store bytes32 hashes without the 0x prefix.
    // Ethers requires the 0x + 64-hex-character form.
    evidenceHash =
      normalizeBytes32Hash(evidenceHash);

    console.log(
      "Normalized evidence hash:",
      evidenceHash
    );

    // ===================================================
    // RESTORE EVIDENCE
    // ===================================================

    try {

      const alreadyExists =
        await registry.verifyEvidence(
          evidenceHash
        );

      if (alreadyExists) {

        console.log(
          "Evidence: already present"
        );

      } else {

        console.log(
          "Registering evidence..."
        );

        const evidenceTx =
          await registry.registerEvidence(
            evidenceHash,
            reportId,
            verificationUrl
          );

        await evidenceTx.wait();

        console.log(
          "Evidence: restored"
        );

        console.log(
          "Evidence TX:",
          evidenceTx.hash
        );
      }

    } catch (error: any) {

      console.error(
        "❌ Evidence restore failed:"
      );

      console.error(
        error?.message || error
      );

      failed++;
      continue;
    }

    // ===================================================
    // ISSUE CREDITS
    // ===================================================

    try {

      console.log(
        `🪙 Issuing ${amount} BCC to ${userWallet.address}`
      );

      const creditTx =
        await carbonCredit.issueCredits(
          reportId,
          evidenceHash,
          userWallet.address,
          amount
        );

      await creditTx.wait();

      console.log(
        "✅ Credits restored"
      );

      console.log(
        "Transaction:",
        creditTx.hash
      );

      restored++;

      const previous =
        userTotals.get(userId) || 0;

      userTotals.set(
        userId,
        previous + amount
      );

    } catch (error: any) {

      const message =
        String(
          error?.message || error
        );

      if (
        message
          .toLowerCase()
          .includes("already")
      ) {

        console.log(
          "Credits: already present"
        );

        skipped++;

      } else {

        console.error(
          "❌ Credit restore failed:"
        );

        console.error(
          message
        );

        failed++;
      }

      continue;
    }

    // ===================================================
    // VERIFY BALANCE
    // ===================================================

    try {

      const balance =
        await carbonCredit.balanceOf(
          userWallet.address
        );

      console.log(
        "User BCC balance:",
        balance.toString()
      );

    } catch (error: any) {

      console.error(
        "⚠️ Balance verification failed:",
        error?.message || error
      );
    }
  }

  // =====================================================
  // FINAL VERIFICATION
  // =====================================================

  console.log(
    "\n=============================================="
  );

  console.log(
    " RESTORE COMPLETE"
  );

  console.log(
    "=============================================="
  );

  console.log(
    "\nRestored:",
    restored
  );

  console.log(
    "Skipped:",
    skipped
  );

  console.log(
    "Failed:",
    failed
  );

  // =====================================================
  // USER BALANCES
  // =====================================================

  console.log(
    "\nUSER BALANCES"
  );

  console.log(
    "----------------------------------------------"
  );

  for (
    const [userId, expected] of
    userTotals.entries()
  ) {

    const wallet =
      getUserWallet(userId);

    const balance =
      await carbonCredit.balanceOf(
        wallet.address
      );

    console.log(
      `User: ${userId}`
    );

    console.log(
      `Wallet: ${wallet.address}`
    );

    console.log(
      `Expected: ${expected} BCC`
    );

    console.log(
      `On-chain: ${balance.toString()} BCC`
    );

    if (
      Number(balance.toString()) === expected
    ) {

      console.log(
        "✅ BALANCE MATCH"
      );

    } else {

      console.log(
        "❌ BALANCE MISMATCH"
      );
    }

    console.log(
      "----------------------------------------------"
    );
  }

  // =====================================================
  // CONTRACT ADDRESSES
  // =====================================================

  console.log(
    "\n=============================================="
  );

  console.log(
    " CONTRACT ADDRESSES"
  );

  console.log(
    "=============================================="
  );

  console.log(
    "Registry:",
    registryAddress
  );

  console.log(
    "CarbonCredit:",
    carbonCreditAddress
  );

  console.log(
    "Owner:",
    owner
  );

  console.log(
    "\n=============================================="
  );

  if (
    restored > 0 &&
    failed === 0
  ) {

    console.log(
      " ✅ ALL CREDITS RESTORED"
    );

  } else {

    console.log(
      " ⚠️ RESTORE FINISHED WITH WARNINGS"
    );
  }

  console.log(
    "==============================================\n"
  );
}

// =========================================================
// ERROR HANDLER
// =========================================================

main().catch((error) => {

  console.error(
    "\n❌ RESTORE ERROR:"
  );

  console.error(error);

  process.exitCode = 1;
});