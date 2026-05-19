---
name: x402 Pay
description: Send a payment via the x402 HTTP micropayment protocol on Base. Enables AI agents to autonomously pay for on-chain services without human approval per transaction.
var: "url=https://example.com/api/query amount=0.01 currency=USDC"
tags: [crypto, payments, base, autonomous]
---

# x402 Pay

Send a micropayment via the x402 protocol on Base. Designed for agents that need to autonomously pay for services (AI inference, API access, data feeds) without a human in the loop.

> **Setup required:** Add `X402_PRIVATE_KEY` (Base wallet private key) and `X402_USDC_ADDRESS` to repo secrets before enabling. The wallet must hold USDC on Base.

## Input

`$var` format: `url=<endpoint> amount=<usd_amount> currency=USDC`

## Steps

1. Parse `$var` to extract `url`, `amount`, `currency`

2. Validate inputs:
   - `url` must be a valid HTTPS endpoint
   - `amount` must be a positive number ≤ $10 (circuit breaker)
   - `currency` must be `USDC`

3. Check that `X402_PRIVATE_KEY` and `X402_USDC_ADDRESS` secrets are set — abort with notify if missing

4. Send initial request to the endpoint to get payment requirements:
```bash
RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "$url")
if [ "$RESPONSE" != "402" ]; then
  echo "Endpoint did not return 402 — no payment required or wrong URL"
  exit 0
fi

PAYMENT_REQUIRED=$(curl -si "$url" | grep -i "PAYMENT-REQUIRED:" | head -1)
```

5. Decode the payment requirements from the `PAYMENT-REQUIRED` header (base64 JSON):
   - Extract: `payTo`, `amount`, `currency`, `network` (must be `eip155:8453`)
   - Verify amount matches expected — abort if different

6. Construct and sign the EIP-3009 `transferWithAuthorization` payload:
   - `from`: wallet address derived from `X402_PRIVATE_KEY`
   - `to`: `payTo` address
   - `value`: amount in USDC decimals (6)
   - `validAfter`: 0
   - `validBefore`: `now + 300`
   - `nonce`: random 32 bytes
   - Sign with `X402_PRIVATE_KEY` (EIP-712)

7. Send payment:
```bash
curl -s -X POST "$url" \
  -H "Content-Type: application/json" \
  -H "X-PAYMENT: <base64_encoded_payload>" \
  -d "$REQUEST_BODY"
```

8. On success → save receipt to `memory/x402-receipt-$today.md` with URL, amount, TX hash

9. On failure → notify "x402 payment failed: <reason>" and exit cleanly. Do not retry.

## Output format

```
# x402 Receipt · $today

URL: <endpoint>
Amount: $<amount> USDC
Network: Base Mainnet
TX: <basescan_link>
Status: ✓ settled

---
_x402 · EIP-3009 · Base_
```

## Circuit breakers

- Maximum single payment: $10 USDC
- Daily spend limit: $50 USDC (reads `memory/x402-daily-spend.json`)
- Never retry failed payments automatically
- Always verify payment requirements match before signing

## Sandbox note

This skill executes real on-chain transactions. Test on Base Sepolia first by setting `X402_NETWORK=eip155:84532`. Never run with a wallet holding more than needed for operations.
