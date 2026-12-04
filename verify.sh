#!/usr/bin/env bash
# Full stack check: containers, chain, DB tables, API flow, branding.
# Run from project root in Git Bash / WSL / Linux:  bash verify.sh
# Override if needed:  BASE=http://localhost:3000/api ADMIN_KEY=demo-admin-key bash verify.sh

BASE="${BASE:-http://localhost:3000/api}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"
RPC="${RPC:-http://localhost:8545}"
ADMIN_KEY="${ADMIN_KEY:-demo-admin-key}"
PG_CONTAINER="${PG_CONTAINER:-identeefi-postgres}"

PASS=0; FAIL=0
ok()   { echo "  [PASS] $1"; PASS=$((PASS+1)); }
bad()  { echo "  [FAIL] $1"; FAIL=$((FAIL+1)); }
check(){ # check "name" "actual" "expected-substring"
  if echo "$2" | grep -q "$3"; then ok "$1"; else bad "$1  -> got: $2"; fi
}
post() { curl -s -X POST "$BASE$1" -H "Content-Type: application/json" -d "$2"; }
code() { curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE$1" -H "Content-Type: application/json" -d "$2"; }

echo "== 1. Containers =="
for c in identeefi-postgres identeefi-backend identeefi-frontend identeefi-hardhat; do
  st=$(docker inspect -f '{{.State.Status}}' "$c" 2>/dev/null | tr -d '\r')
  [ "$st" = "running" ] && ok "$c running" || bad "$c not running ($st)"
done

echo "== 2. Frontend / Nginx =="
check "frontend serves page" "$(curl -s -o /dev/null -w '%{http_code}' "$FRONTEND_URL/")" "200"

echo "== 3. Hardhat chain =="
CHAIN=$(curl -s -X POST "$RPC" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}')
check "chain id 31337 (0x7a69)" "$CHAIN" "0x7a69"
CODE=$(curl -s -X POST "$RPC" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_getCode","params":["0x5FbDB2315678afecb367f032d93F642f64180aa3","latest"],"id":1}')
if echo "$CODE" | grep -q '"result":"0x[0-9a-fA-F]\{10,\}"'; then ok "contract deployed at 0x5FbDB..."; else bad "contract NOT deployed at 0x5FbDB... -> got: $CODE"; fi

echo "== 4. Database tables =="
for t in auth profile product credit_ledger product_qr custody_events orders receipt_use; do
  r=$(docker exec "$PG_CONTAINER" psql -U postgres -d postgres -tAc "SELECT to_regclass('public.$t')" 2>/dev/null | tr -d '\r')
  [ "$r" = "$t" ] && ok "table $t" || bad "table $t missing"
done

echo "== 5. API flow (random wallet + serial) =="
W="0x$(head -c20 /dev/urandom | od -An -tx1 | tr -d ' \n')"
W2="0x$(head -c20 /dev/urandom | od -An -tx1 | tr -d ' \n')"
S="V$(date +%s)"
NOW=$(date +%s); EXP=$((NOW+31536000))

check "buy 10"                 "$(post /credits/buy "{\"wallet\":\"$W\",\"amount\":10}")" '"ok":true'
check "balance = 10"           "$(curl -s "$BASE/credits/balance/$W")" '"balance":10'
SP=$(post /credits/spend "{\"wallet\":\"$W\",\"cost\":5}")
check "spend 5"                "$SP" '"ok":true'
RCPT=$(echo "$SP" | sed -n 's/.*"receipt":"\([0-9a-f]*\)".*/\1/p')
check "overspend -> 402"       "$(code /credits/spend "{\"wallet\":\"$W\",\"cost\":50}")" "402"
check "generate w/o pay -> 402" "$(code /qr/generate "{\"serial\":\"X$S\",\"name\":\"n\",\"wallet\":\"$W\"}")" "402"

GEN=$(post /qr/generate "{\"serial\":\"$S\",\"name\":\"Verify Item\",\"brand\":\"TestBrand\",\"description\":\"check\",\"image\":\"\",\"manufacturer\":\"Manu Group\",\"location\":\"Bhubaneswar\",\"manufacturedAt\":$NOW,\"expiryAt\":$EXP,\"wallet\":\"$W\",\"spendReceipt\":\"$RCPT\"}")
check "generate QR"            "$GEN" '"qrData"'
TOKEN=$(echo "$GEN" | sed -n 's/.*"qrData":"[^,]*,[^,]*,\([^"]*\)".*/\1/p')

check "reuse receipt -> 402"   "$(code /qr/generate "{\"serial\":\"Y$S\",\"name\":\"n\",\"wallet\":\"$W\",\"spendReceipt\":\"$RCPT\"}")" "402"
check "refund after QR -> 400" "$(code /credits/refund "{\"wallet\":\"$W\",\"spendReceipt\":\"$RCPT\"}")" "400"

V=$(curl -s "$BASE/qr/verify?serial=$S&token=$TOKEN")
check "verify valid"           "$V" '"valid":true'
check "status MANUFACTURED"    "$V" 'MANUFACTURED'
check "wrong token"            "$(curl -s "$BASE/qr/verify?serial=$S&token=WRONG")" '"valid":false'

check "supplier custody"       "$(post /custody "{\"serial\":\"$S\",\"token\":\"$TOKEN\",\"actor\":\"CK Supplier\",\"role\":\"supplier\",\"location\":\"Cuttack\",\"condition\":\"Good\",\"note\":\"picked up\"}")" '"ok":true'
check "bad token custody -> 403" "$(code /custody "{\"serial\":\"$S\",\"token\":\"WRONG\",\"actor\":\"x\",\"role\":\"supplier\"}")" "403"
check "retailer sold"          "$(post /custody "{\"serial\":\"$S\",\"token\":\"$TOKEN\",\"actor\":\"RE retailer\",\"role\":\"retailer\",\"location\":\"Puri\",\"isSold\":true,\"buyerWallet\":\"$W2\",\"price\":999}")" '"ok":true'
check "update after sale -> 409" "$(code /custody "{\"serial\":\"$S\",\"token\":\"$TOKEN\",\"actor\":\"x\",\"role\":\"retailer\"}")" "409"
check "final status SOLD"      "$(curl -s "$BASE/qr/verify?serial=$S&token=$TOKEN")" 'SOLD'

check "ledger no key -> 403"   "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/credits/ledger")" "403"
check "ledger with key"        "$(curl -s -H "x-admin-key: $ADMIN_KEY" "$BASE/credits/ledger")" '"rows"'
check "hash chain valid"       "$(curl -s -H "x-admin-key: $ADMIN_KEY" "$BASE/credits/verify-chain")" '"valid":true'

echo "== 6. Cleanup (test product rows only; ledger kept so hash chain stays intact) =="
docker exec "$PG_CONTAINER" psql -U postgres -d postgres -qc \
 "DELETE FROM orders WHERE serialnumber='$S'; DELETE FROM custody_events WHERE serialnumber='$S'; DELETE FROM receipt_use WHERE serialnumber='$S'; DELETE FROM product_qr WHERE serialnumber='$S'; DELETE FROM product WHERE serialnumber='$S';" \
 && ok "test product removed"

echo "== 7. Branding =="
JS=$(curl -s "$FRONTEND_URL/" | grep -o 'static/js/main[^"]*\.js' | head -1)
if [ -n "$JS" ]; then
  N=$(curl -s "$FRONTEND_URL/$JS" | grep -c "Demo Credits")
  [ "$N" = "0" ] && ok "no 'Demo Credits' in bundle" || bad "'Demo Credits' still in bundle ($N)"
else
  bad "could not locate main.*.js in frontend HTML"
fi

echo
echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ] && echo "ALL GOOD" || echo "FIX FAILS ABOVE"
exit "$FAIL"
