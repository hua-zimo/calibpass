# CalibPass

**NFT-Based Verification of Equipment Calibration Certificates**

A Solidity contract binds each issuer's equipment/report attestation to a permanently locked ERC-721 NFT. Anyone can compare supplied hashes, inspect historical records and check current validity. The registry does not prove that calibration happened or that measurements are correct.

**Sepolia experiment:** CalibPass was deployed to Sepolia (chain ID 11155111). Issuer authorization, issuance, both verification cases, and revocation were confirmed against Sepolia. Etherscan published the source as an Exact Match.

- [Verified contract `0x31921A27D97B58E0EC7d9acfF4c128006681c8FF`](https://sepolia.etherscan.io/address/0x31921A27D97B58E0EC7d9acfF4c128006681c8FF#code)
- [Deployment transaction](https://sepolia.etherscan.io/tx/0x27707efedfa9a14f4812194a6d9c843c7e0af085c0439823d7d61198af1b7031)
- Local records: `deployment/sepolia.json`, `deployment/verification.json`, and `deployment/public-smoke.json`.

## Reproduce locally

Requirements: Node.js **22.19.0** (22.x), npm, and enough disk space for Ganache. The exact dependency lockfile is included.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run compile
npm test
npm run demo
npm run status
```

The test runner writes the TAP log to `audit/test-output.txt` and generates the per-case records in `audit/test-cases.md` and `audit/test-results.json` from the same run. Each case records its preconditions, inputs, expected behavior, assertion-backed observations and status. T50 starts a temporary loopback HTTP server. Ganache may report unavailable native bigint/µWS bindings on Node 22 and use its supported JavaScript fallback.

`npm run demo` creates an ephemeral Ganache chain **1337**, issues a synthetic report, rejects altered evidence, revokes the first certificate, issues a renewal and checks exact expiry. `deployment/local-demo.json` contains real local receipts and gas measurements. These addresses/hashes are not Sepolia evidence and will not exist on public explorers.

## Contract policy

- Constructor grants `DEFAULT_ADMIN_ROLE` to the nonzero supplied admin. The admin is not automatically an issuer.
- Only `ISSUER_ROLE` may issue; the recipient and hashes must be nonzero, the recipient cannot be the certificate contract, and expiry must be strictly in the future.
- Certificate key: `keccak256(abi.encode(issuer, equipmentHash, reportHash))`. It is never freed, even after expiry/revocation. A renewal needs a new report hash; changing only recipient/expiry is not enough.
- Only the active original issuer or an admin may revoke. Removing an issuer role alone preserves previous records and validity. Admins can explicitly revoke compromised records.
- Status precedence: **Revoked**, then **Expired** when `block.timestamp >= validUntil`, otherwise **Valid**. Expiry is computed on reads and needs no scheduled transaction.
- `verify(id,equipmentHash,reportHash)` requires both matching hashes and Valid status. False does not alone mean forgery. Historical integrity uses `getCertificate` and hash comparison; `status` explains expiry/revocation. Unknown IDs revert.
- ERC-5192 `locked` is always true for existing tokens. All transfer overloads, approved/operator transfers and self-transfers are blocked in the shared OpenZeppelin v5 `_update` hook. There is no public burn or unlock. Revocation does not remove ownership/balance.
- Inherited approvals remain callable but cannot bypass locking. `tokenURI` returns an empty string; authoritative certificate fields come from `getCertificate`, not an external metadata/image service.
- No fees, payable function, receive function, Ether withdrawal, proxy, oracle or product frontend. A local deployment helper is supplied only to operate the testnet demo.

## Evidence hashing

```sh
npm run hash -- BAL-001 examples/calibration-report.pdf
```

Report hash is **SHA-256 of exact file bytes**; re-saving a PDF can change its hash. Device ID convention: trim outer whitespace, accept 1–64 ASCII letters/digits plus `. _ : -`, require a letter/digit first, uppercase, then Keccak-256 of UTF-8 bytes. The contract receives hashes and cannot enforce that off-chain normalization was followed. Hashes are not encryption, and identifiers may be guessable. Both example PDFs are explicitly synthetic.

## Build and verification settings

- Solidity/solc-js: **0.8.26+commit.8a97fa7a**.
- Optimizer enabled, **200 runs**, **Yul optimizer disabled**, `viaIR: false`, EVM **Shanghai**.
- OpenZeppelin Contracts **5.4.0**; ethers **6.13.4**; Ganache **7.9.2**.
- `build/standard-input.json` embeds every imported source. Its extra optimizer detail must be preserved; use Standard JSON verification instead of a flattened file with only the optimizer checkbox.
- Yul optimization was disabled after reviewing the official SOL-2026-7 compiler advisory. The initial and retested builds are retained under `audit/development/`; see the interpreted security review.

## Security analysis

Python 3.12 and Slither **0.11.3** were used. To reproduce in a new environment:

```sh
python3 -m venv .venv
.venv/bin/pip install -r audit/python-requirements.txt
npm run audit:contracts
```

If an existing Slither environment is used, set `SLITHER_BIN` to its executable. `tools/solc` is a Standard JSON adapter to the pinned solc-js. All default detectors are run without exclusions; exit codes indicating findings are interpreted from Slither's structured success/result fields. Read `audit/security-review.md`, `audit/findings.json`, and the complete raw JSON/text; a tool finding is not automatically an exploitable application defect. This is a course security review, not a professional audit guarantee.

## Public deployment and verification

The records above refer to the completed public deployment. To reproduce the process with a fresh contract, use MetaMask on Sepolia (chain ID `11155111`) with test ETH and run:

```sh
npm run compile
npm run wallet
```

1. Open `http://127.0.0.1:8766` in the browser, connect the Sepolia wallet, and choose Deploy. The connected address becomes the initial administrator. Confirm the deployment in MetaMask and wait for the receipt.
2. Grant the issuer role to the account that will sign issuance. Provide a recipient address, a synthetic equipment identifier (such as `BAL-001`), a future expiry, and `examples/calibration-report-v2.pdf`. Issue the certificate and note its token ID.
3. Read or verify the certificate with the original evidence, then change the identifier or PDF to confirm that the evidence no longer matches. Restore the original evidence, revoke the certificate as its original authorized issuer or the administrator, and confirm the `Revoked` status. Download the public transaction export (`calibpass-public-evidence.json`).
4. Set `RPC_URL` in your shell to a Sepolia JSON-RPC endpoint with historical reads, and import the export. Run this in a separate checkout if preserving the recorded deployment evidence.

```sh
npm run import:evidence -- /path/to/calibpass-public-evidence.json
```

5. In Sepolia Etherscan, open the contract address and choose **Verify and Publish**. Select **Solidity (Standard-Json-Input)** and compiler `v0.8.26+commit.8a97fa7a`. Upload `deployment/sepolia-standard-input.json` for `contracts/CalibPass.sol:CalibPass`, select MIT, and use the ABI-encoded constructor argument from `deployment/sepolia.json` without a `0x` prefix. The JSON preserves 200 optimizer runs, disabled Yul optimization, `viaIR: false`, and the Shanghai target. Confirm **Source Code Verified (Exact Match)** on the contract's Code tab. Alternatively, set `ETHERSCAN_API_KEY` locally and run `npm run verify` to submit or confirm the verification through the API and save its result. Keep credentials in the shell environment.

The importer validates chain ID and canonical Sepolia genesis, creation/runtime bytecode, constructor admin and receipts. It checks matching and mismatching evidence at issuance block and revocation on-chain. It never accepts local chain 1337 as testnet evidence. RPC historical reads must be available for the issuance blocks.

Read-only verification does not require a wallet:

```sh
npm run inspect -- 0x31921A27D97B58E0EC7d9acfF4c128006681c8FF 1 BAL-001 examples/calibration-report-v2.pdf
```

Set `RPC_URL` locally first. Record, status, ownership and verification are queried at the same block. This sends hashes, not PDF contents, to the RPC service.

## Files

- `contracts/`: production contract and ERC-5192 interface.
- `tests/`: automated cases, helpers and adversarial receiver fixtures.
- `scripts/`: build, tests, demo, evidence hashing, audit, and status checks.
- `deployment/`: wallet helper, public evidence importer, verification tooling and local records.
- `audit/`: full tool outputs, interpreted findings, test records and source fingerprints.
- `screenshots/`: Sepolia deployment, source verification, and local test evidence.
- `examples/`: two synthetic calibration report PDFs.
- `vendor/`: unmodified OpenZeppelin source files used in the final Standard JSON build and license.

Roles, document truth, admin key security, account recovery, block-time uncertainty, file availability and public-data permanence remain limitations. The issuer chooses expiry; there is no regulatory calibration interval or contract-level maximum. Forced Ether can still arrive despite nonpayable functions and cannot be recovered. Review `THIRD_PARTY_NOTICES.md` for licenses and development provenance.
