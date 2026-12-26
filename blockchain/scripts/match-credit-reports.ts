import { network } from "hardhat";
import fs from "node:fs";
import path from "node:path";

// =====================================================
// LOAD BACKEND .ENV
// =====================================================

function loadBackendEnv() {
  const envPath = path.resolve(
    process.cwd(),
    "../backend/.env"
  );

  if (!fs.existsSync(envPath)) {
    throw new Error(
      `backend/.env not found: ${envPath}`
    );
  }

  const content =
    fs.readFileSync(envPath, "utf8");

  for (
    const line of content.split(/\r?\n/)
  ) {
    const trimmed = line.trim();

    if (
      !trimmed ||
      trimmed.startsWith("#") ||
      !trimmed.includes("=")
    ) {
      continue;
    }

    const index =
      trimmed.indexOf("=");

    const key =
      trimmed.slice(0, index).trim();

    let value =
      trimmed.slice(index + 1).trim();

    if (
      (value.startsWith('"') &&
        value.endsWith('"')) ||
      (value.startsWith("'") &&
        value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

loadBackendEnv();


// =====================================================
// CONFIG
// =====================================================

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL;

const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY;

const CARBON_CREDIT_ADDRESS =
  process.env.CARBON_CREDIT_CONTRACT_ADDRESS;

const USER_ID =
  "3be7772b-03f4-46df-a78a-2569ed190df8";

const USER_WALLET =
  "0xd546cc333b40bd571825bad734cf19138d49eea3";


// =====================================================
// VALIDATE
// =====================================================

if (!SUPABASE_URL) {
  throw new Error(
    "SUPABASE_URL missing"
  );
}

if (!SERVICE_KEY) {
  throw new Error(
    "SUPABASE_SERVICE_ROLE_KEY missing"
  );
}

if (!CARBON_CREDIT_ADDRESS) {
  throw new Error(
    "CARBON_CREDIT_CONTRACT_ADDRESS missing"
  );
}


// =====================================================
// SUPABASE
// =====================================================

async function getReports(): Promise<any[]> {

  const url =
    `${SUPABASE_URL!.replace(/\/$/, "")}` +
    `/rest/v1/mrv_reports?` +
    [
      "select=id,project_id,user_id,report_id,",
      "carbon_estimate_id,verification_url,",
      "generated_on,created_at"
    ].join("") +
    `&user_id=eq.${USER_ID}` +
    `&order=created_at.asc`;

  const response =
    await fetch(url, {
      headers: {
        apikey: SERVICE_KEY!,
        Authorization:
          `Bearer ${SERVICE_KEY!}`,
      },
    });

  if (!response.ok) {
    throw new Error(
      `Supabase error ${response.status}: ` +
      await response.text()
    );
  }

  return await response.json() as any[];
}


// =====================================================
// DATE HELPERS
// =====================================================

function toTimestamp(
  value: any
): number | null {

  if (!value) {
    return null;
  }

  const timestamp =
    new Date(value).getTime();

  if (
    Number.isNaN(timestamp)
  ) {
    return null;
  }

  return timestamp;
}

function formatDate(
  timestamp: number
): string {

  return new Date(
    timestamp
  ).toLocaleString(
    "en-IN",
    {
      timeZone:
        "Asia/Kolkata",
      hour12: false,
    }
  );
}


// =====================================================
// MAIN
// =====================================================

async function main() {

  const { ethers } =
    await network.connect();

  console.log(
    "=============================================="
  );

  console.log(
    " CREDIT → MRV REPORT MATCHING"
  );

  console.log(
    " READ ONLY — NO DATA WILL BE MODIFIED"
  );

  console.log(
    "=============================================="
  );

  console.log(
    "\nUser:",
    USER_ID
  );

  console.log(
    "Wallet:",
    USER_WALLET
  );

  console.log(
    "CarbonCredit:",
    CARBON_CREDIT_ADDRESS
  );


  // ===================================================
  // CONTRACT
  // ===================================================

  const CarbonCredit =
    await ethers.getContractFactory(
      "CarbonCredit"
    );

  const carbonCredit =
    CarbonCredit.attach(
      CARBON_CREDIT_ADDRESS!
    );


  // ===================================================
  // LOAD REPORTS
  // ===================================================

  const reports =
    await getReports();

  console.log(
    "\nMRV reports found:",
    reports.length
  );


  // ===================================================
  // READ TRANSFER EVENTS
  // ===================================================

  const events =
    await carbonCredit.queryFilter(
      carbonCredit.filters.Transfer(),
      0,
      "latest"
    );

  const ZERO =
    "0x0000000000000000000000000000000000000000";

  const userMints: any[] = [];

  for (
    const event of events
  ) {

    if (!("args" in event)) {
      continue;
    }

    const args: any =
      event.args;

    const from =
      String(args[0]).toLowerCase();

    const to =
      String(args[1]).toLowerCase();

    if (
      from !== ZERO ||
      to !== USER_WALLET.toLowerCase()
    ) {
      continue;
    }

    const amount =
      Number(
        args[2].toString()
      );

    // -----------------------------------------------
    // GET BLOCK TIMESTAMP
    // -----------------------------------------------

    const block =
      await ethers.provider.getBlock(
        event.blockNumber
      );

    if (!block) {
      console.log(
        "⚠️ Could not read block:",
        event.blockNumber
      );

      continue;
    }

    const txTimestamp =
      Number(block.timestamp) * 1000;

    userMints.push({
      amount,
      txHash:
        event.transactionHash,
      blockNumber:
        event.blockNumber,
      timestamp:
        txTimestamp,
    });
  }


  // ===================================================
  // SORT
  // ===================================================

  userMints.sort(
    (a, b) =>
      a.timestamp - b.timestamp
  );


  // ===================================================
  // PRINT TRANSACTIONS
  // ===================================================

  console.log(
    "\n=============================================="
  );

  console.log(
    " BLOCKCHAIN MINT TRANSACTIONS"
  );

  console.log(
    "=============================================="
  );

  for (
    const mint of userMints
  ) {

    console.log(
      "\n----------------------------------------------"
    );

    console.log(
      "Amount:",
      mint.amount,
      "BCC"
    );

    console.log(
      "Block:",
      mint.blockNumber
    );

    console.log(
      "Time:",
      formatDate(
        mint.timestamp
      )
    );

    console.log(
      "TX:",
      mint.txHash
    );
  }


  // ===================================================
  // MATCH EACH MINT WITH REPORTS
  // ===================================================

  console.log(
    "\n=============================================="
  );

  console.log(
    " POSSIBLE MRV REPORT MATCHES"
  );

  console.log(
    "=============================================="
  );


  for (
    const mint of userMints
  ) {

    console.log(
      "\n\n##############################################"
    );

    console.log(
      `MINT: ${mint.amount} BCC`
    );

    console.log(
      `TX: ${mint.txHash}`
    );

    console.log(
      `Blockchain time: ${
        formatDate(mint.timestamp)
      }`
    );

    // -----------------------------------------------
    // Calculate distance from every report
    // -----------------------------------------------

    const candidates =
      reports
        .map((report) => {

          const created =
            toTimestamp(
              report.created_at
            );

          const generated =
            toTimestamp(
              report.generated_on
            );

          const reportTime =
            created ??
            generated;

          if (
            reportTime === null
          ) {
            return null;
          }

          const difference =
            Math.abs(
              mint.timestamp -
              reportTime
            );

          return {
            report,
            reportTime,
            difference,
          };
        })
        .filter(
          (item): item is {
            report: any;
            reportTime: number;
            difference: number;
          } =>
            item !== null
        )
        .sort(
          (a, b) =>
            a.difference -
            b.difference
        )
        .slice(0, 5);


    // -----------------------------------------------
    // Show top 5
    // -----------------------------------------------

    for (
      let i = 0;
      i < candidates.length;
      i++
    ) {

      const candidate =
        candidates[i];

      const differenceMinutes =
        candidate.difference /
        (1000 * 60);

      console.log(
        `\nCandidate #${i + 1}`
      );

      console.log(
        "Report ID:",
        candidate.report.report_id
      );

      console.log(
        "Project ID:",
        candidate.report.project_id
      );

      console.log(
        "Report time:",
        formatDate(
          candidate.reportTime
        )
      );

      console.log(
        "Time difference:",
        differenceMinutes.toFixed(2),
        "minutes"
      );

      console.log(
        "Carbon estimate:",
        candidate.report.carbon_estimate_id ||
        "NULL"
      );

      console.log(
        "Verification URL:",
        candidate.report.verification_url ||
        "N/A"
      );
    }
  }


  // ===================================================
  // FINAL WARNING
  // ===================================================

  console.log(
    "\n=============================================="
  );

  console.log(
    " AUDIT FINISHED"
  );

  console.log(
    "=============================================="
  );

  console.log(
    "\n⚠️ NOTHING WAS INSERTED."
  );

  console.log(
    "⚠️ NOTHING WAS UPDATED."
  );

  console.log(
    "⚠️ BLOCKCHAIN WAS NOT MODIFIED."
  );

  console.log(
    "\nUse the time matches above to identify " +
    "the original MRV project for each mint."
  );

  console.log(
    "=============================================="
  );
}


// =====================================================
// ERROR HANDLER
// =====================================================

main().catch(
  (error) => {

    console.error(
      "\n❌ MATCHING ERROR:"
    );

    console.error(error);

    process.exitCode = 1;
  }
);