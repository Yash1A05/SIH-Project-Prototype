# ==========================================
# Blue Carbon MRV - Blockchain Startup
# ==========================================

$BlockchainPath = $PSScriptRoot

Write-Host ""
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host " BLUE CARBON BLOCKCHAIN STARTING" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

Set-Location $BlockchainPath

# ------------------------------------------
# Start Hardhat node in a separate window
# ------------------------------------------

Write-Host "Starting Hardhat node..." -ForegroundColor Yellow

Start-Process powershell -ArgumentList `
    "-NoExit",
    "-Command",
    "cd '$BlockchainPath'; npx hardhat node"

# ------------------------------------------
# Wait for Hardhat RPC
# ------------------------------------------

Write-Host "Waiting for blockchain RPC..." -ForegroundColor Yellow

$rpcReady = $false

for ($i = 1; $i -le 30; $i++) {

    Start-Sleep -Seconds 1

    try {

        $body = @{
            jsonrpc = "2.0"
            method  = "eth_blockNumber"
            params  = @()
            id      = 1
        } | ConvertTo-Json

        $response = Invoke-RestMethod `
            -Uri "http://127.0.0.1:8545" `
            -Method Post `
            -ContentType "application/json" `
            -Body $body `
            -ErrorAction Stop

        if ($response.result) {
            $rpcReady = $true
            break
        }

    } catch {
        Write-Host "." -NoNewline
    }
}

Write-Host ""

if (-not $rpcReady) {

    Write-Host ""
    Write-Host "ERROR: Hardhat RPC did not start." -ForegroundColor Red
    Write-Host "Check the Hardhat node window." -ForegroundColor Red

    exit 1
}

Write-Host "Blockchain RPC is ready!" -ForegroundColor Green

# ------------------------------------------
# Restore contracts + credits
# ------------------------------------------

Write-Host ""
Write-Host "Restoring Blue Carbon blockchain state..." -ForegroundColor Yellow
Write-Host ""

npx hardhat run scripts/restore.ts --network localhost

if ($LASTEXITCODE -ne 0) {

    Write-Host ""
    Write-Host "ERROR: Blockchain restore failed." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "==========================================" -ForegroundColor Green
Write-Host " BLOCKCHAIN READY" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Registry:    0x5FbDB2315678afecb367f032d93F642f64180aa3" -ForegroundColor White
Write-Host "CarbonCredit: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512" -ForegroundColor White
Write-Host "BCC Balance: 299073" -ForegroundColor Green
Write-Host ""
Write-Host "Blockchain is ready for Flask." -ForegroundColor Cyan
Write-Host ""