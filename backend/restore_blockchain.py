"""
Restore all Blue Carbon blockchain evidence/credits from Supabase.

Use after restarting the local Hardhat node because Hardhat's
in-memory local chain is reset when the node process is restarted.

Required backend .env:
    SUPABASE_URL=...
    SUPABASE_SERVICE_ROLE_KEY=...
    BLOCKCHAIN_WALLET_MASTER_SECRET=...
    BLOCKCHAIN_PRIVATE_KEY=...
    BLOCKCHAIN_RPC_URL=...
    BLOCKCHAIN_CONTRACT_ADDRESS=...
    CARBON_CREDIT_CONTRACT_ADDRESS=...

The service-role key is backend-only. Never put it in React/Vite.
"""

import json
import os

import requests
from dotenv import load_dotenv
from web3 import Web3

from blockchain_registry import (
    register_evidence,
    verify_evidence,
    issue_carbon_credits,
    get_carbon_credit_balance,
)
from eth_account import Account


load_dotenv()

SUPABASE_URL = (
    os.getenv("SUPABASE_URL")
    or os.getenv("VITE_SUPABASE_URL")
)

SUPABASE_SERVICE_ROLE_KEY = os.getenv(
    "SUPABASE_SERVICE_ROLE_KEY"
)

MASTER_SECRET = os.getenv(
    "BLOCKCHAIN_WALLET_MASTER_SECRET"
)


def get_user_wallet(user_id):
    if not user_id:
        raise ValueError("Missing user_id in Supabase MRV record.")

    if not MASTER_SECRET:
        raise ValueError(
            "BLOCKCHAIN_WALLET_MASTER_SECRET is not configured."
        )

    seed = Web3.keccak(
        text=f"{MASTER_SECRET}:{user_id}"
    )

    account = Account.from_key(seed)

    return account.address


def fetch_mrv_reports():
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise ValueError(
            "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY "
            "must be configured."
        )

    response = requests.get(
        f"{SUPABASE_URL.rstrip('/')}/rest/v1/mrv_reports",
        params={
            "select": "user_id,report_id,report_data",
            "order": "created_at.asc",
        },
        headers={
            "apikey": SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": (
                f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"
            ),
        },
        timeout=20,
    )

    response.raise_for_status()
    return response.json()


def main():
    print("\n===================================")
    print(" BLUE CARBON BLOCKCHAIN RESTORE")
    print("===================================\n")

    reports = fetch_mrv_reports()

    if not reports:
        print("No MRV reports found in Supabase.")
        return

    restored = 0
    skipped = 0

    for report in reports:
        user_id = report.get("user_id")
        report_id = report.get("report_id")
        report_data = report.get("report_data") or {}

        if isinstance(report_data, str):
            try:
                report_data = json.loads(report_data)
            except json.JSONDecodeError:
                print(
                    f"Skipping {report_id}: invalid report_data JSON."
                )
                skipped += 1
                continue

        blockchain = report_data.get("blockchain") or {}
        credits = report_data.get("carbon_credits") or {}

        evidence_hash = blockchain.get("evidence_hash")
        amount = int(credits.get("amount") or 0)

        if not user_id or not report_id:
            print("Skipping record without user_id/report_id.")
            skipped += 1
            continue

        if not evidence_hash or amount <= 0:
            print(
                f"Skipping {report_id}: no issued blockchain credit record."
            )
            skipped += 1
            continue

        recipient = get_user_wallet(user_id)

        print("-----------------------------------")
        print("Project:", report_id)
        print("User:", user_id)
        print("Wallet:", recipient)
        print("Amount:", amount, "BCC")

        # 1. Restore evidence if missing.
        evidence_exists = verify_evidence(evidence_hash)

        if not evidence_exists:
            evidence_result = register_evidence(
                evidence_hash,
                report_id,
                report_data.get("verification_url")
                or "",
            )

            if not evidence_result["success"]:
                print(
                    "Evidence registration failed:",
                    evidence_result,
                )
                skipped += 1
                continue

            print("Evidence restored.")
        else:
            print("Evidence already present.")

        # 2. Restore credit mint if the project has not been issued.
        # CarbonCredit.projectId is unique, so a repeated restore is safe.
        try:
            credit_result = issue_carbon_credits(
                project_id=report_id,
                evidence_hash=evidence_hash,
                recipient=recipient,
                amount=amount,
            )

            print(
                "Credits restored:",
                credit_result["transaction_hash"],
            )
            restored += 1

        except Exception as credit_error:
            message = str(credit_error)

            if (
                "already issued" in message.lower()
                or "project credits already issued" in message.lower()
            ):
                print("Credits already present.")
                skipped += 1
            else:
                print(
                    "Credit restore failed:",
                    message,
                )
                skipped += 1
                continue

        balance = get_carbon_credit_balance(recipient)

        print("Current BCC balance:", balance)

    print("\n===================================")
    print(" RESTORE COMPLETE")
    print("===================================")
    print("Restored:", restored)
    print("Skipped/already present:", skipped)
    print("===================================\n")


if __name__ == "__main__":
    main()
