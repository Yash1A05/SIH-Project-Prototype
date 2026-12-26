import { network } from "hardhat";
import fs from "node:fs";
import path from "node:path";
import { keccak256, toUtf8Bytes, Wallet } from "ethers";

// =====================================================
// LOAD BACKEND .ENV
// =====================================================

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

    process.env[key] = value;
  }
}

loadBackendEnv();

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL;

const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY;

const MASTER_SECRET =
  process.env.BLOCKCHAIN_WALLET_MASTER_SECRET;

const CARBON_CREDIT_ADDRESS =
  process.env.CARBON_CREDIT_CONTRACT_ADDRESS;


// =====================================================
// VALIDATE
// =====================================================

if (!SUPABASE_URL) {
  throw new Error("SUPABASE_URL missing");
}

if (!SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");
}

if (!MASTER_SECRET) {
  throw new Error(
    "BLOCKCHAIN_WALLET_MASTER_SECRET missing"
  );
}

if (!CARBON_CREDIT_ADDRESS) {
  throw new Error(
    "CARBON_CREDIT_CONTRACT_ADDRESS missing"
  );
}


// =====================================================
// USER WALLET — MUST MATCH app.py
// =====================================================

function getUserWallet(userId: string) {
  const privateKey = keccak256(
    toUtf8Bytes(
      `${MASTER_SECRET}:${userId}`
    )
  );

  const wallet = new Wallet(privateKey);

  return wallet.address;
}


// =====================================================
// SUPABASE USERS
// =====================================================

async function getUsers() {
  const url =
    `${SUPABASE_URL!.replace(/\/$/, "")}` +
    `/rest/v1/profiles?select=id,email,full_name`;

  const response = await fetch(url, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY!,
      Authorization:
        `Bearer ${SUPABASE_SERVICE_ROLE_KEY!}`,
    },
  });

  if (!response.ok) {
    throw new Error(
      `Supabase profiles error ${response.status}: ` +
      await response.text()
    );
  }

  return await response.json() as any[];
}


// =====================================================
// MAIN
// =====================================================

async function main() {
  const { ethers } = await network.connect();

  console.log(
    "=============================================="
  );

  console.log(
    " BLUE CARBON CREDIT BLOCKCHAIN AUDIT"
  );

  console.log(
    " READ ONLY — NO BLOCKCHAIN CHANGES"
  );

  console.log(
    "=============================================="
  );

  const [ownerSigner] =
    await ethers.getSigners();

  console.log(
    "\nConnected owner:",
    await ownerSigner.getAddress()
  );

  console.log(
    "CarbonCredit:",
    CARBON_CREDIT_ADDRESS
  );

  // ===================================================
  // LOAD CONTRACT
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
  // CURRENT SUPPLY
  // ===================================================

  const totalSupply =
    await carbonCredit.totalSupply();

  console.log(
    "\nCurrent total BCC supply:",
    totalSupply.toString()
  );

  // ===================================================
  // USERS
  // ===================================================

  const users = await getUsers();

  console.log(
    "Supabase profiles:",
    users.length
  );

  const walletToUser =
    new Map<string, any>();

  for (const user of users) {
    if (!user.id) continue;

    const address =
      getUserWallet(user.id);

    walletToUser.set(
      address.toLowerCase(),
      user
    );
  }

  console.log(
    "Derived user wallets:",
    walletToUser.size
  );

  // ===================================================
  // TRANSFER EVENT
  // ===================================================

  const filter =
    carbonCredit.filters.Transfer();

  const events =
    await carbonCredit.queryFilter(
      filter,
      0,
      "latest"
    );

  console.log(
    "\nTotal Transfer events:",
    events.length
  );

  const ZERO =
    "0x0000000000000000000000000000000000000000";

  const mintSummary =
    new Map<string, bigint>();

  console.log(
    "\n=============================================="
  );

  console.log(
    " MINT HISTORY"
  );

  console.log(
    "=============================================="
  );

  for (const event of events) {

    if (!("args" in event)) {
      continue;
    }

    const args: any = event.args;

    const from =
      String(args[0]).toLowerCase();

    const to =
      String(args[1]).toLowerCase();

    const amount =
      BigInt(args[2].toString());

    // Only mint events:
    // ZERO ADDRESS → recipient
    if (from !== ZERO) {
      continue;
    }

    const previous =
      mintSummary.get(to) || 0n;

    mintSummary.set(
      to,
      previous + amount
    );

    const user =
      walletToUser.get(to);

    console.log(
      "\n----------------------------------------------"
    );

    console.log(
      "Recipient:",
      to
    );

    console.log(
      "Amount:",
      amount.toString(),
      "BCC"
    );

    console.log(
      "Transaction:",
      event.transactionHash
    );

    if (user) {

      console.log(
        "USER MATCH FOUND"
      );

      console.log(
        "User ID:",
        user.id
      );

      console.log(
        "Email:",
        user.email || "N/A"
      );

      console.log(
        "Name:",
        user.full_name || "N/A"
      );

    } else {

      console.log(
        "USER MATCH: NOT FOUND"
      );
    }
  }

  // ===================================================
  // SUMMARY
  // ===================================================

  console.log(
    "\n=============================================="
  );

  console.log(
    " USER-WISE MINT SUMMARY"
  );

  console.log(
    "=============================================="
  );

  let totalMinted = 0n;

  for (
    const [address, amount]
    of mintSummary.entries()
  ) {

    totalMinted += amount;

    const user =
      walletToUser.get(address);

    console.log(
      "\nWallet:",
      address
    );

    console.log(
      "Minted:",
      amount.toString(),
      "BCC"
    );

    if (user) {

      console.log(
        "User ID:",
        user.id
      );

      console.log(
        "Email:",
        user.email || "N/A"
      );

    } else {

      console.log(
        "User: NOT FOUND"
      );
    }
  }

  console.log(
    "\n=============================================="
  );

  console.log(
    " TOTAL MINTED:",
    totalMinted.toString(),
    "BCC"
  );

  console.log(
    " CURRENT SUPPLY:",
    totalSupply.toString(),
    "BCC"
  );

  console.log(
    "=============================================="
  );

  console.log(
    "\n⚠️ NO DATA WAS MODIFIED."
  );

  console.log(
    "This was a READ-ONLY blockchain audit."
  );
}

main().catch((error) => {
  console.error(
    "\n❌ AUDIT ERROR:"
  );

  console.error(error);

  process.exitCode = 1;
});