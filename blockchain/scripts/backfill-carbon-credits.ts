import fs from "fs";
import path from "path";
import dotenv from "dotenv";

const envPath = path.resolve(process.cwd(), "../backend/.env");
dotenv.config({ path: envPath });

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY!;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error("Supabase environment variables missing");
}

const USER_ID = "3be7772b-03f4-46df-a78a-2569ed190df8";

const credits = [
  {
    project_id: "ad3c280b-9423-4546-8d1f-b8066fb779a2",
    user_id: USER_ID,
    carbon_estimate_id: null,
    credits_tco2e: 56738,
    status: "Issued",
  },
  {
    project_id: "fc1f5498-0285-4c30-ad0b-5234fc869256",
    user_id: USER_ID,
    carbon_estimate_id: null,
    credits_tco2e: 9811,
    status: "Issued",
  },
];

async function supabaseRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<any> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error(`${response.status}: ${text}`);
  }

  return text ? JSON.parse(text) : null;
}

async function main() {
  console.log("=================================");
  console.log("Carbon Credits Backfill");
  console.log("=================================\n");

  let insertedTotal = 0;

  for (const credit of credits) {
    console.log(`Checking project: ${credit.project_id}`);
    console.log(`Amount: ${credit.credits_tco2e} BCC`);

    // Check existing record
    const existing = await supabaseRequest(
      `carbon_credits?project_id=eq.${credit.project_id}&user_id=eq.${credit.user_id}&select=id,credits_tco2e,status`
    );

    if (existing.length > 0) {
      const row = existing[0];

      if (
        Number(row.credits_tco2e) !== credit.credits_tco2e ||
        row.status !== "Issued"
      ) {
        throw new Error(
          `SAFETY STOP: Existing record does not match expected data for ${credit.project_id}`
        );
      }

      console.log(`Already exists. Skipping.`);
      console.log(`Existing ID: ${row.id}\n`);
      continue;
    }

    // Insert
    const inserted = await supabaseRequest("carbon_credits", {
      method: "POST",
      headers: {
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        project_id: credit.project_id,
        user_id: credit.user_id,
        carbon_estimate_id: credit.carbon_estimate_id,
        credits_tco2e: credit.credits_tco2e,
        status: credit.status,
      }),
    });

    console.log("Inserted successfully:");
    console.log(inserted);
    console.log("");

    insertedTotal += credit.credits_tco2e;
  }

  // Final verification
  const allCredits = await supabaseRequest(
    `carbon_credits?user_id=eq.${USER_ID}&status=eq.Issued&select=id,project_id,credits_tco2e,status`
  );

  const total = allCredits.reduce(
    (sum: number, row: any) => sum + Number(row.credits_tco2e || 0),
    0
  );

  console.log("=================================");
  console.log("FINAL VERIFICATION");
  console.log("=================================");
  console.log(`Issued rows: ${allCredits.length}`);
  console.log(`Supabase total: ${total} BCC`);
  console.log(`Expected total: 66549 BCC`);

  if (total !== 66549) {
    throw new Error(
      `Verification failed. Expected 66549 but found ${total}`
    );
  }

  console.log("\n✅ BACKFILL SUCCESSFUL");
  console.log(`Newly inserted: ${insertedTotal} BCC`);
  console.log(`Supabase total: ${total} BCC`);
}

main().catch((error) => {
  console.error("\n❌ BACKFILL FAILED");
  console.error(error);
  process.exit(1);
});