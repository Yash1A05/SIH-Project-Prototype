"""
One-time migration of the old shared BCC balance to a user's
new deterministic wallet.

This is needed only for the existing legacy balance (for example
the previously visible 299073 BCC). After migration, new reports
use per-user wallets automatically.

Set in backend/.env for the migration:
    MIGRATION_USER_ID=<the correct Supabase auth user UUID>

The existing BLOCKCHAIN_PRIVATE_KEY must control the old
CARBON_CREDIT_RECIPIENT_ADDRESS wallet.
"""

import os

from dotenv import load_dotenv
from web3 import Web3

from blockchain_registry import (
    PRIVATE_KEY,
    w3,
    get_carbon_credit_balance,
    transfer_carbon_credits,
)


load_dotenv()

MIGRATION_USER_ID = os.getenv("MIGRATION_USER_ID")
LEGACY_ADDRESS = os.getenv(
    "CARBON_CREDIT_RECIPIENT_ADDRESS"
)
LEGACY_AMOUNT = int(
    os.getenv("LEGACY_CREDIT_AMOUNT", "299073")
)
MASTER_SECRET = os.getenv(
    "BLOCKCHAIN_WALLET_MASTER_SECRET"
)


def derive_user_wallet(user_id):
    if not user_id:
        raise ValueError(
            "MIGRATION_USER_ID is required."
        )

    if not MASTER_SECRET:
        raise ValueError(
            "BLOCKCHAIN_WALLET_MASTER_SECRET is required."
        )

    return w3.eth.account.from_key(
        Web3.keccak(
            text=f"{MASTER_SECRET}:{user_id}"
        )
    ).address


def main():
    if not LEGACY_ADDRESS:
        raise ValueError(
            "CARBON_CREDIT_RECIPIENT_ADDRESS is not configured."
        )

    legacy = w3.to_checksum_address(
        LEGACY_ADDRESS
    )

    owner = w3.eth.account.from_key(PRIVATE_KEY)

    print("\n===================================")
    print(" LEGACY BCC MIGRATION")
    print("===================================")
    print("Legacy wallet:", legacy)
    print("Owner wallet:", owner.address)

    if owner.address.lower() != legacy.lower():
        raise ValueError(
            "BLOCKCHAIN_PRIVATE_KEY does not control "
            "CARBON_CREDIT_RECIPIENT_ADDRESS. "
            "Do not continue until the correct old-wallet "
            "signing key is configured."
        )

    balance = int(
        get_carbon_credit_balance(legacy)
    )

    if balance <= 0:
        print("Legacy wallet has 0 BCC. Nothing to migrate.")
        return

    amount = min(
        LEGACY_AMOUNT,
        balance,
    )

    recipient = derive_user_wallet(
        MIGRATION_USER_ID
    )

    if recipient.lower() == legacy.lower():
        print("Target wallet is already the legacy wallet.")
        return

    print("Target user:", MIGRATION_USER_ID)
    print("Target wallet:", recipient)
    print("Amount:", amount, "BCC")

    confirmation = input(
        "Type MIGRATE to continue: "
    ).strip()

    if confirmation != "MIGRATE":
        print("Migration cancelled.")
        return

    result = transfer_carbon_credits(
        recipient=recipient,
        amount=amount,
        private_key=PRIVATE_KEY,
    )

    print("\nMigration transaction:")
    print(result)

    print(
        "Legacy balance:",
        get_carbon_credit_balance(legacy),
    )

    print(
        "Target balance:",
        get_carbon_credit_balance(recipient),
    )

    print("\nMigration complete.")


if __name__ == "__main__":
    main()
