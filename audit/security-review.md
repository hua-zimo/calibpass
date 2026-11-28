# CalibPass security review

Scope: production contracts and transitive OpenZeppelin sources; no detector exclusions. Adversarial fixtures are tested separately, not presented as deployed application code. Slither 0.11.3 with pinned solc-js 0.8.26 Standard JSON; all 100 default detectors ran. Commands: `npm test`, `npm run audit:contracts`, `node scripts/interpret-audit.cjs`. Exact versions/source hashes are in tool-versions.json and build-info.json.

The retest has **52 passed, 0 failed**. Slither returned **44 results**, including High/Medium upstream prompts. These have not been hidden or relabeled as a zero-finding scan. No exploitable application defect was identified in this limited review; this is not a professional security guarantee.

## Tool-result summary

| Detector / tool severity | Count | Disposition |
|---|---:|---|
| incorrect-exp / High | 1 | Reviewed upstream false positive |
| divide-before-multiply / Medium | 9 | Reviewed upstream algorithm |
| timestamp / Low | 2 | Accepted project timing limitation |
| assembly / Informational | 16 | Reviewed upstream implementation |
| pragma / Informational | 1 | Not a mixed compiler build |
| dead-code / Informational | 9 | Benign inherited helper |
| solc-version / Informational | 5 | Range warning; manual advisory review required |
| too-many-digits / Informational | 1 | Intentional upstream lookup constant |

## Manual finding M01 — compiler optimizer exposure (potential low risk, mitigated and retested)

The official SOL-2026-7 advisory describes a Yul optimizer bookkeeping bug affecting the selected compiler range. No application exploit was reproduced. The initial build used the default Yul optimization; the final build explicitly sets `optimizer.details.yul: false`, with `viaIR: false`. This removes the the advisory optimization condition while retaining the pinned compiler and 200-run legacy optimizer. Initial build/test/analyzer records are under `audit/development/`; final tests and Slither were rerun. Both legacy and final builds remain identifiable by their source/build hashes.

Reference: official Solidity bug list, SOL-2026-7: https://github.com/ethereum/solidity/blob/develop/docs/bugs.json .

Other current compiler advisories were checked against https://github.com/ethereum/solidity/blob/develop/docs/bugs.json : IR-only custom-error and mutual-recursion cases do not apply with viaIR false; transient-storage cases introduced after 0.8.26 do not apply; no memory bytes-element delete or storage array straddling the storage boundary occurs in this project. This is a conditions review, not proof that the compiler has no other defects.

## Manual review and remaining risks

- **M02 — administrator/issuer trust (accepted design assumption).** Admin can authorize malicious issuers; keys may be compromised or the last admin role may be removed/renounced. No quorum, delayed admin transfer, pause or account recovery is implemented. Use a dedicated test wallet. Production use would require issuer identity vetting and stronger admin governance. Removing a role stops new mint/revocation by that issuer, but admin must explicitly revoke affected historical records. T04–T06, T09, T25–T28, T43.
- **Checks-effects-interactions/reentrancy.** IDs, immutable fields and used keys are committed before safe-mint callback; issue/revoke share nonReentrant. Accepting receivers see coherent state; rejecting or bubbling receivers roll back token, keys and counters. Role administration remains a privileged, trusted operation. T37–T41.
- **Input/arithmetic/duplication.** Zero recipient/hash, self-recipient and non-future expiry rejected. No timestamp casts or duration additions on-chain. A uint256 maximum expiry is deliberately allowed: institutional expiry policy is off-chain, not a regulatory guarantee. Checked ID increment would revert on overflow, practically unreachable. Keys stay used after revocation/expiry; renewal uses a new report. T10–T18, T27, T30.
- **NFT authorization/state.** Transfer checks are centralized in _update, covering both safe overloads and approved/operator paths. Approvals themselves remain inherited, but confer no ability to transfer. There is no burn/unlock. Status precedence is Revoked then Expired then Valid. Recipient ownership is not ownership of the physical equipment. T21–T36, T44–T45.
- **Denial of service.** No unbounded issuer/record loops are used in production. A rejecting receiver blocks only its own mint transaction; atomic rollback and independent users are tested (T39/T41). Block inclusion and RPC availability remain external constraints.
- **Ether.** All application entry points are nonpayable and ordinary direct transfers fail (T42). Forced Ether can still arrive and is not recoverable; there is no custody/withdrawal feature or balance-equals-zero security assumption.
- **M03 — evidence privacy, identity and availability (accepted scope limitation).** Hashes are not encryption; low-entropy device identifiers are guessable. Data and addresses are public permanently. Demonstrations use synthetic PDFs; actual documents remain privately held and must be available to verifiers. A hash match does not prove truthful calibration or physical device identity. Normalization is an off-chain convention; a trusted issuer can submit any nonzero hash. T19, T46–T49.
- **Public evidence/tooling.** The helper serves only an allowlist on loopback, has no secret input and uses a CSP. Import checks canonical Sepolia genesis, constructor/runtime, transaction receipts and current/historical calls. Source/test fingerprints and runner exit status prevent stale/incomplete results from satisfying the local gates. T50–T52. The completed public deployment and verification evidence is recorded under deployment/.

## Per-result interpretation

### ST01 — incorrect-exp (High)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:257. Complete mappings: findings.json.
- Disposition: Reviewed upstream false positive.
- Reason/impact: The XOR in OpenZeppelin Math.mulDiv seeds a modular inverse; it is intentional, not exponentiation. The certificate application does not call mulDiv. Keep upstream source unchanged.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07, T19, T37–T41; source inspection.

### ST02 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:265. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST03 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:261. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST04 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:264. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST05 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:266. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST06 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:315; node_modules/@openzeppelin/contracts/utils/math/Math.sol:337; node_modules/@openzeppelin/contracts/utils/math/Math.sol:339. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST07 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:262. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST08 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:257. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST09 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:242; node_modules/@openzeppelin/contracts/utils/math/Math.sol:263. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST10 — divide-before-multiply (Medium)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:245; node_modules/@openzeppelin/contracts/utils/math/Math.sol:272. Complete mappings: findings.json.
- Disposition: Reviewed upstream algorithm.
- Reason/impact: The flagged operations are in exact modular-division / Euclidean algorithms in unmodified Math.sol, not certificate balance/price calculations. CalibPass introduces no such arithmetic.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned upstream source inspection; full application suite.

### ST11 — timestamp (Low)

- Location: contracts/CalibPass.sol:91; contracts/CalibPass.sol:95. Complete mappings: findings.json.
- Disposition: Accepted project timing limitation.
- Reason/impact: Expiry and future-expiry validation intentionally use block time. Revocation takes precedence; boundary tests verify the inequalities. Inclusion delays and coarse wall-clock precision remain.
- Remediation/status: No code change; timing limitation accepted. M01 is separately mitigated in build settings.
- Validation/retest: T13–T15, T21–T23, T29.

### ST12 — timestamp (Low)

- Location: contracts/CalibPass.sol:54; contracts/CalibPass.sol:59. Complete mappings: findings.json.
- Disposition: Accepted project timing limitation.
- Reason/impact: Expiry and future-expiry validation intentionally use block time. Revocation takes precedence; boundary tests verify the inequalities. Inclusion delays and coarse wall-clock precision remain.
- Remediation/status: No code change; timing limitation accepted. M01 is separately mitigated in build settings.
- Validation/retest: T13–T15, T21–T23, T29.

### ST13 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/SafeCast.sol:1157; node_modules/@openzeppelin/contracts/utils/math/SafeCast.sol:1158. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST14 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Strings.sol:446; node_modules/@openzeppelin/contracts/utils/Strings.sol:470. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST15 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/utils/ERC721Utils.sol:25; node_modules/@openzeppelin/contracts/token/ERC721/utils/ERC721Utils.sol:43. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST16 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:449; node_modules/@openzeppelin/contracts/utils/math/Math.sol:461. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST17 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:204; node_modules/@openzeppelin/contracts/utils/math/Math.sol:227; node_modules/@openzeppelin/contracts/utils/math/Math.sol:240. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST18 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Panic.sol:50; node_modules/@openzeppelin/contracts/utils/Panic.sol:51. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST19 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Strings.sol:111; node_modules/@openzeppelin/contracts/utils/Strings.sol:116. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST20 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Strings.sol:45; node_modules/@openzeppelin/contracts/utils/Strings.sol:50; node_modules/@openzeppelin/contracts/utils/Strings.sol:55. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST21 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:37; node_modules/@openzeppelin/contracts/utils/math/Math.sol:41. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST22 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Strings.sol:484; node_modules/@openzeppelin/contracts/utils/Strings.sol:486. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST23 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:612; node_modules/@openzeppelin/contracts/utils/math/Math.sol:648. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST24 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:73; node_modules/@openzeppelin/contracts/utils/math/Math.sol:76. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST25 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:102; node_modules/@openzeppelin/contracts/utils/math/Math.sol:105. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST26 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:409; node_modules/@openzeppelin/contracts/utils/math/Math.sol:411. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST27 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:89; node_modules/@openzeppelin/contracts/utils/math/Math.sol:92. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST28 — assembly (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:25; node_modules/@openzeppelin/contracts/utils/math/Math.sol:26. Complete mappings: findings.json.
- Disposition: Reviewed upstream implementation.
- Reason/impact: Assembly is inside imported OpenZeppelin utilities. CalibPass adds no inline assembly. Keep upstream code unchanged; receiver error bubbling and token state are exercised. This is not a proof of all upstream assembly.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T07–T08, T37–T41; source inspection.

### ST29 — pragma (Informational)

- Location: node_modules/@openzeppelin/contracts/access/AccessControl.sol:4; node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:4; node_modules/@openzeppelin/contracts/token/ERC721/utils/ERC721Utils.sol:4. Complete mappings: findings.json.
- Disposition: Not a mixed compiler build.
- Reason/impact: Dependencies have compatible ranges; application/interface use exact 0.8.26. One pinned compiler and embedded Standard JSON are used.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Build-info compiler/source fingerprints.

### ST30 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/access/AccessControl.sol:168. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST31 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Context.sol:25. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST32 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:360. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST33 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:321. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST34 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:303. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST35 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/Context.sol:21. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST36 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:352. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST37 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/ReentrancyGuard.sol:84. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST38 — dead-code (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:199. Complete mappings: findings.json.
- Disposition: Benign inherited helper.
- Reason/impact: Unused internal upstream helpers expose no extra public operation; optimizer can omit unreachable code. No public burn/unlock exists, and the common hook rejects existing-token updates.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: T31–T36; ABI/source inspection.

### ST39 — solc-version (Informational)

- Location: node_modules/@openzeppelin/contracts/access/AccessControl.sol:4; node_modules/@openzeppelin/contracts/token/ERC721/ERC721.sol:4; node_modules/@openzeppelin/contracts/token/ERC721/utils/ERC721Utils.sol:4. Complete mappings: findings.json.
- Disposition: Range warning; manual advisory review required.
- Reason/impact: Broad upstream pragma ranges include old affected versions. Actual compiler is pinned. Newer advisories were separately reviewed; Yul optimization is disabled (M01). No blanket compiler-safety claim is made.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: M01; compiler-conditions review; full retest.

### ST40 — solc-version (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol:4. Complete mappings: findings.json.
- Disposition: Range warning; manual advisory review required.
- Reason/impact: Broad upstream pragma ranges include old affected versions. Actual compiler is pinned. Newer advisories were separately reviewed; Yul optimization is disabled (M01). No blanket compiler-safety claim is made.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: M01; compiler-conditions review; full retest.

### ST41 — solc-version (Informational)

- Location: node_modules/@openzeppelin/contracts/access/IAccessControl.sol:4; node_modules/@openzeppelin/contracts/interfaces/draft-IERC6093.sol:3. Complete mappings: findings.json.
- Disposition: Range warning; manual advisory review required.
- Reason/impact: Broad upstream pragma ranges include old affected versions. Actual compiler is pinned. Newer advisories were separately reviewed; Yul optimization is disabled (M01). No blanket compiler-safety claim is made.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: M01; compiler-conditions review; full retest.

### ST42 — solc-version (Informational)

- Location: node_modules/@openzeppelin/contracts/token/ERC721/IERC721.sol:4; node_modules/@openzeppelin/contracts/token/ERC721/extensions/IERC721Metadata.sol:4. Complete mappings: findings.json.
- Disposition: Range warning; manual advisory review required.
- Reason/impact: Broad upstream pragma ranges include old affected versions. Actual compiler is pinned. Newer advisories were separately reviewed; Yul optimization is disabled (M01). No blanket compiler-safety claim is made.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: M01; compiler-conditions review; full retest.

### ST43 — solc-version (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/introspection/IERC165.sol:4. Complete mappings: findings.json.
- Disposition: Range warning; manual advisory review required.
- Reason/impact: Broad upstream pragma ranges include old affected versions. Actual compiler is pinned. Newer advisories were separately reviewed; Yul optimization is disabled (M01). No blanket compiler-safety claim is made.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: M01; compiler-conditions review; full retest.

### ST44 — too-many-digits (Informational)

- Location: node_modules/@openzeppelin/contracts/utils/math/Math.sol:612; node_modules/@openzeppelin/contracts/utils/math/Math.sol:649. Complete mappings: findings.json.
- Disposition: Intentional upstream lookup constant.
- Reason/impact: The long literal is a compact lookup table in OpenZeppelin Math.log2, not an application amount or deadline typo. Keep upstream code unchanged.
- Remediation/status: Upstream code unchanged; applicability reviewed. M01 is separately mitigated in build settings.
- Validation/retest: Pinned Math.sol source inspection.

