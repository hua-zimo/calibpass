# Automated test-case records

52 passed, 0 failed. Command: `npm test`. Run ended: 2026-11-28T06:20:36.533Z (UTC).

Actual observations summarize assertions confirmed during this run. The TAP log is in [test-output.txt](test-output.txt), and the source and build fingerprints are in [test-results.json](test-results.json).

## T01: Constructor roles and empty collection

- Preconditions: Fresh contract deployed with administrator A; the recipient holds no NFTs.
- Input/steps: Query A’s admin and issuer roles, nextTokenId, recipient balance, name, and symbol.
- Expected: Admin is not automatically an issuer; IDs start at 1; zero NFT balances.
- Actual: A held the admin role but not the issuer role. nextTokenId was 1, the recipient balance was 0, and token metadata was CalibPass Calibration Certificate / CALIB.
- Status: Pass; 301 ms

## T02: Reject zero admin

- Preconditions: An administrator signer can deploy the compiled contract.
- Input/steps: Deploy with the zero address as the constructor argument.
- Expected: Constructor reverts with InvalidAdmin.
- Actual: The constructor returned InvalidAdmin.
- Status: Pass; 112 ms

## T03: Interface detection

- Preconditions: The deployed contract has an ERC-721 and ERC-5192 interface.
- Input/steps: Query the five supported interface IDs, 0xffffffff, and 0x00000000.
- Expected: ERC-165, ERC-721, metadata, AccessControl and ERC-5192 supported; invalid IDs false.
- Actual: ERC-165, ERC-721, ERC-721 metadata, AccessControl, and ERC-5192 returned true. Both unsupported values returned false.
- Status: Pass; 121 ms

## T04: Admin grants and revokes issuer role

- Preconditions: A manages the issuer role; the outsider initially has no issuer role.
- Input/steps: A grants and then revokes the outsider’s issuer role; inspect both receipts and query membership.
- Expected: RoleGranted/RoleRevoked identify account, role and sender.
- Actual: RoleGranted identified the requested account, role, and A. RoleRevoked identified the account, and the final membership check was false.
- Status: Pass; 137 ms

## T05: Reject unauthorized role changes

- Preconditions: Issuer J has the issuer role; the outsider lacks role administration permission.
- Input/steps: Call grantRole and revokeRole from the outsider account for J.
- Expected: AccessControlUnauthorizedAccount; no role changes.
- Actual: Both transactions reverted with AccessControlUnauthorizedAccount (receipt status 0), and tested state was unchanged.
- Status: Pass; 259 ms

## T06: Reject role grant to zero address

- Preconditions: A holds role administration permission.
- Input/steps: A calls grantRole for the issuer role with the zero address.
- Expected: InvalidRoleAccount; usable permissions remain unchanged.
- Actual: InvalidRoleAccount; receipt status 0 and the recorded state snapshot was unchanged.
- Status: Pass; 171 ms

## T07: Issue certificate and inspect exact state

- Preconditions: Issuer I is authorized; the recipient has no certificate in a fresh deployment.
- Input/steps: Issue one certificate with the fixture hashes and deadline now + 3600 seconds; query its owner, record, key, and status.
- Expected: ID, owner, hashes, issuer, timestamps, key and balance match; Valid and locked.
- Actual: Token 1 was locked and Valid. The recipient owned it and had balance 1; nextTokenId was 2. Issuer, hashes, receipt block time, expiry, and used key matched the fixture.
- Status: Pass; 249 ms

## T08: Mint event arguments and indexed topics

- Preconditions: Issuer I can mint to the recipient.
- Input/steps: Issue a certificate and decode the Transfer, Issued, and Locked logs.
- Expected: One Transfer, Issued, Locked; exact recipient/evidence; three indexed Issued fields.
- Actual: Each event occurred once. Transfer was from zero to the recipient; the issuer and hashes matched, Locked named the minted ID, and Issued had four topics including the signature.
- Status: Pass; 219 ms

## T09: Reject issuance by outsider and unprivileged admin

- Preconditions: A has only the admin role; the outsider has no issuer role.
- Input/steps: Submit valid issue inputs from A and from the outsider.
- Expected: Both require ISSUER_ROLE; no token, key or balance change.
- Actual: Both calls reverted with AccessControlUnauthorizedAccount (status 0). The tested record, roles, token counter, and balances matched their initial snapshot.
- Status: Pass; 257 ms

## T10: Reject zero recipient

- Preconditions: Issuer I is authorized; hashes and deadline are valid.
- Input/steps: Call issue with the zero recipient address.
- Expected: InvalidRecipient; ID/key/balances preserved.
- Actual: InvalidRecipient; receipt status 0 and the recorded state snapshot was unchanged.
- Status: Pass; 174 ms

## T11: Reject contract itself

- Preconditions: Issuer I is authorized; hashes and deadline are valid.
- Input/steps: Call issue with CalibPass itself as the recipient.
- Expected: InvalidRecipient; ID/key/balances preserved.
- Actual: InvalidRecipient; receipt status 0 and the recorded state snapshot was unchanged.
- Status: Pass; 168 ms

## T12: Reject zero equipment or report hash

- Preconditions: Issuer I, a usable recipient, and a future deadline are available.
- Input/steps: Issue with a zero equipment hash, then with a zero report hash.
- Expected: InvalidHash for each zero hash.
- Actual: Both calls reverted with InvalidHash (status 0); the recorded state snapshot was unchanged.
- Status: Pass; 249 ms

## T13: Reject expiry at or before current time

- Preconditions: Issuer I and nonzero hashes are available; current block time is t.
- Input/steps: Submit deadlines 0, t−1, and t with otherwise valid inputs.
- Expected: InvalidExpiry for zero, now minus one and now.
- Actual: All three calls reverted with InvalidExpiry (status 0), with no change in the recorded state snapshot.
- Status: Pass; 348 ms

## T14: Minimum future expiry

- Preconditions: Issuer I can mint; the clock can be controlled at block time t.
- Input/steps: Issue with deadline t+1 second; query immediately and at t+1.
- Expected: Issuance at now plus one second succeeds, then expires exactly at deadline.
- Actual: The token was Valid after issuance and Expired at t+1.
- Status: Pass; 226 ms

## T15: Maximum uint256 expiry

- Preconditions: Issuer I and valid evidence are available.
- Input/steps: Use 2^256−1 as validUntil, then inspect the stored timestamp and status.
- Expected: Accepted without casting/overflow; no policy maximum beyond a future timestamp.
- Actual: The full maximum uint256 value was stored and status was Valid.
- Status: Pass; 217 ms

## T16: Duplicate evidence cannot be reminted to another recipient or expiry

- Preconditions: Issuer I has already issued a certificate using both fixture hashes.
- Input/steps: Repeat the same hash pair from I with a changed recipient and deadline.
- Expected: DuplicateCertificate; original ownership and key remain.
- Actual: DuplicateCertificate; receipt status 0 and the original record and recipient balances remained unchanged.
- Status: Pass; 328 ms

## T17: Different report creates a new certificate

- Preconditions: The recipient holds token 1 for the first report.
- Input/steps: Issue a second certificate for the same equipment with a distinct report hash.
- Expected: Renewal has a new ID; old record remains unchanged.
- Actual: The new ID was 2 and the recipient balance was 2. Every stored field of token 1 matched its pre-renewal record.
- Status: Pass; 353 ms

## T18: Different equipment or issuer has an independent key

- Preconditions: Both I and J have issuer rights; the first certificate uses BAL-001.
- Input/steps: Issue again with BAL-002; issue the original hash pair under J.
- Expected: Same report may describe another device; another issuer attests independently.
- Actual: The three IDs were 1, 2, and 3. The third record named J, showing that issuer and equipment contribute to distinct keys.
- Status: Pass; 490 ms

## T19: Matching evidence verifies; either mismatch fails

- Preconditions: A valid certificate records both fixture hashes.
- Input/steps: Verify the matching pair, then substitute zero or a different value for each hash in turn.
- Expected: True only for both exact hashes on a Valid certificate.
- Actual: The matching pair returned true; all four mismatching pairs returned false.
- Status: Pass; 242 ms

## T20: Reject unknown IDs in every certificate query

- Preconditions: The collection is empty and IDs 0, 1, and 2^256−1 are absent.
- Input/steps: Use each ID for getCertificate, status, locked, ownerOf, tokenURI, and verify.
- Expected: ERC721NonexistentToken for 0, next ID and uint256 maximum.
- Actual: All 18 read calls reverted with ERC721NonexistentToken. The recorded state snapshot stayed the same.
- Status: Pass; 1376 ms

## T21: Computed expiry at deadline -1

- Preconditions: A valid certificate expires at d; Ganache block time is controllable.
- Input/steps: Set the block time to d−1 and read status, verify, owner, lock, and report hash.
- Expected: Exact complementary time boundary; NFT ownership and locked status unchanged.
- Actual: Status was Valid and verify returned true. The original recipient, locked flag, and report hash matched.
- Status: Pass; 243 ms

## T22: Computed expiry at deadline 0

- Preconditions: A valid certificate expires at d; Ganache block time is controllable.
- Input/steps: Set the block time to d and read status, verify, owner, lock, and report hash.
- Expected: Exact complementary time boundary; NFT ownership and locked status unchanged.
- Actual: Status was Expired and verify returned false. The original recipient, locked flag, and report hash matched.
- Status: Pass; 244 ms

## T23: Computed expiry at deadline 1

- Preconditions: A valid certificate expires at d; Ganache block time is controllable.
- Input/steps: Set the block time to d+1 and read status, verify, owner, lock, and report hash.
- Expected: Exact complementary time boundary; NFT ownership and locked status unchanged.
- Actual: Status was Expired and verify returned false. The original recipient, locked flag, and report hash matched.
- Status: Pass; 243 ms

## T24: Original issuer revokes once

- Preconditions: Issuer I minted a valid token and retains the issuer role.
- Input/steps: I revokes the token; inspect Revoked, status, verification, balance, and record fields.
- Expected: Revoked event; false verification; record, owner and NFT balance retained.
- Actual: Revoked named the token and I; status was Revoked and verify returned false. The recipient’s balance was 1 and the other certificate fields matched the original.
- Status: Pass; 294 ms

## T25: Admin emergency revocation

- Preconditions: Two issuers I and J can each mint a certificate; A is administrator.
- Input/steps: Mint once under each issuer and revoke each resulting certificate from A.
- Expected: Admin can revoke certificates issued by either institution.
- Actual: Both transactions succeeded and each certificate read as Revoked.
- Status: Pass; 476 ms

## T26: Reject revocation by another issuer, lab or outsider

- Preconditions: Issuer I minted a token; J, the recipient, and an outsider have no authority over it.
- Input/steps: Attempt revocation from J, then from the recipient and outsider.
- Expected: UnauthorizedRevocation; live certificate unchanged.
- Actual: All three calls reverted with UnauthorizedRevocation (status 0), and the recorded snapshots matched.
- Status: Pass; 581 ms

## T27: Reject repeated revocation

- Preconditions: Issuer I has already revoked the token.
- Input/steps: Repeat revoke as I and then as A.
- Expected: AlreadyRevoked; no second mutation or token deletion.
- Actual: Both calls reverted with AlreadyRevoked (status 0); neither changed the record or balances.
- Status: Pass; 479 ms

## T28: Issuer removal preserves history and blocks issuance/revocation

- Preconditions: Token is valid and was issued by I; A can modify roles.
- Input/steps: A removes I’s role, verify the token, attempt mint and revoke from I, then revoke from A.
- Expected: Certificate remains Valid; removed issuer loses both mutation permissions; admin recovers.
- Actual: Matching evidence gave true after role removal; I’s mint and revoke reverted with AccessControlUnauthorizedAccount and UnauthorizedRevocation. A’s revocation set status to Revoked.
- Status: Pass; 508 ms

## T29: Revocation precedence and revocation after expiry

- Preconditions: Certificate has reached its expiry deadline; I retains the issuer role.
- Input/steps: Read its status at d, revoke from I, then read again at d+1.
- Expected: Expired can become Revoked; later reads stay Revoked.
- Actual: Status read Expired at d and Revoked at d+1, confirming revocation takes precedence.
- Status: Pass; 289 ms

## T30: Duplicate key persists after expiry and revocation

- Preconditions: I has already minted the relevant hash pair; the clock is controllable.
- Input/steps: Try the same hash pair after expiry, revoke the token, and retry again.
- Expected: Neither state frees the used key; new report required.
- Actual: Both attempts reverted with DuplicateCertificate (status 0), and the tested snapshots were unchanged.
- Status: Pass; 490 ms

## T31: Reject transferFrom

- Preconditions: Issued, locked NFT is owned by the recipient.
- Input/steps: Use transferFrom from the owner to the outsider.
- Expected: TokenLocked even for owner; state and balances unchanged.
- Actual: TokenLocked; receipt status 0 and the owner and balances were unchanged.
- Status: Pass; 321 ms

## T32: Reject safeTransferFrom(address,address,uint256)

- Preconditions: Issued, locked NFT is owned by the recipient.
- Input/steps: Use the three-argument safeTransferFrom from the owner to the outsider.
- Expected: TokenLocked even for owner; state and balances unchanged.
- Actual: TokenLocked; receipt status 0 and the owner and balances were unchanged.
- Status: Pass; 323 ms

## T33: Reject safeTransferFrom(address,address,uint256,bytes)

- Preconditions: Issued, locked NFT is owned by the recipient.
- Input/steps: Use the four-argument safeTransferFrom with payload 0x1234.
- Expected: TokenLocked even for owner; state and balances unchanged.
- Actual: TokenLocked; receipt status 0 and the owner and balances were unchanged.
- Status: Pass; 326 ms

## T34: Per-token approval cannot bypass locking

- Preconditions: Recipient holds a locked NFT and can assign a per-token approval.
- Input/steps: Approve the operator, query getApproved, then transfer as the approved operator.
- Expected: Approval works as inherited; approved transfer still reverts.
- Actual: Approval emitted and getApproved returned the operator. Transfer reverted with TokenLocked (status 0), preserving ownership.
- Status: Pass; 345 ms

## T35: Operator approval cannot bypass locking

- Preconditions: Recipient holds a locked NFT and can approve an operator for all tokens.
- Input/steps: Set operator approval, query isApprovedForAll, then safe-transfer as that operator.
- Expected: ApprovalForAll is preserved; operator transfer still reverts.
- Actual: ApprovalForAll emitted and the approval query returned true. Transfer reverted with TokenLocked (status 0), preserving ownership.
- Status: Pass; 333 ms

## T36: Locked for self-transfers, burns and terminal states

- Preconditions: Recipient owns a locked certificate with a controlled deadline.
- Input/steps: Try transfers to self or zero, then transfers to another account after expiry and after revocation.
- Expected: Transfer to self/zero, expired and revoked transfers all revert.
- Actual: Self, expired, and revoked transfers reverted with TokenLocked. The zero recipient reverted with ERC721InvalidReceiver. All receipt statuses were 0.
- Status: Pass; 689 ms

## T37: Safe-mint callback sees complete state

- Preconditions: An accepting receiver can inspect state inside its safe-mint callback.
- Input/steps: Mint to the accepting receiver; read its observations and ownerOf.
- Expected: Recipient observes its ownership, original issuer and locked status.
- Actual: The receiver observed itself as owner, I as issuer, and locked=true. The recorded owner also matched the receiver.
- Status: Pass; 371 ms

## T38: Reject receiver without ERC721Receiver

- Preconditions: A recipient contract lacks ERC721Receiver support.
- Input/steps: Try to mint to the contract; check the used-key flag and NFT balance after rejection.
- Expected: ERC721InvalidReceiver; ID, records, key and recipient balance roll back.
- Actual: ERC721InvalidReceiver with receipt status 0. The key remained unused, balance remained 0, and the state snapshot matched.
- Status: Pass; 212 ms

## T39: Rejected safe mint can be retried with the same evidence

- Preconditions: A receiver is initially configured to reject the mint.
- Input/steps: Attempt mint, configure the receiver to accept, and retry from I with the same evidence.
- Expected: Failed receipt status 0; no key leak; accepting retry gets ID 1.
- Actual: The first mint reverted with ERC721InvalidReceiver (status 0). The successful retry used ID 1 and receiver balance was 1.
- Status: Pass; 499 ms

## T40: Authorized receiver cannot reenter issue or revoke

- Preconditions: The receiver is authorized as an issuer and attempts callbacks during mint.
- Input/steps: Execute issuance through the receiver and inspect both callback results and final state.
- Expected: Both callbacks return ReentrancyGuardReentrantCall; outer issue remains Valid with one token.
- Actual: Both nested calls failed with ReentrancyGuardReentrantCall. The successful outer issuance left one Valid token, balance 1, and nextTokenId 2.
- Status: Pass; 466 ms

## T41: Bubbled callback failure rolls back every mint effect

- Preconditions: An authorized receiver lets a rejected callback propagate to the mint.
- Input/steps: Attempt issuance through the receiver; inspect the counter, evidence key, balance, and a later mint.
- Expected: No token, increment or used key; later unrelated user can mint.
- Actual: The receipt had status 0, nextTokenId was 1, the key was unused, and receiver balance was 0. A separate issuer then minted ID 1.
- Status: Pass; 327 ms

## T42: Ordinary Ether and payable issue are rejected

- Preconditions: A and I have test Ether; no NFT has been minted yet.
- Input/steps: Send 1 wei directly and attach 1 wei to an issue call.
- Expected: Contract holds no Ether from plain transfers or nonpayable calls.
- Actual: Both receipts had status 0. The contract Ether balance was 0 and nextTokenId remained 1.
- Status: Pass; 134 ms

## T43: Issuer voluntarily renounces role and can be reauthorized

- Preconditions: I has an issuer role and has issued a valid certificate.
- Input/steps: I renounces the role and attempts revoke. A restores the role and I retries.
- Expected: History survives; renunciation blocks changes; regrant restores original-issuer revocation.
- Actual: The first revoke returned UnauthorizedRevocation and the certificate stayed Valid. After reauthorization, I’s revoke succeeded and status was Revoked.
- Status: Pass; 423 ms

## T44: Unknown revocation and transfer cannot create records

- Preconditions: No certificate exists and token ID 1 is unissued.
- Input/steps: Attempt revoke and transferFrom for token 1.
- Expected: ERC721NonexistentToken; no new tokens.
- Actual: Both calls reverted with ERC721NonexistentToken (status 0), with no new records or tokens.
- Status: Pass; 249 ms

## T45: Multiple issuers and certificates remain isolated

- Preconditions: I and J can mint independently to two distinct recipients.
- Input/steps: Mint both certificates and revoke I’s certificate; verify J’s certificate and query both balances.
- Expected: Revoking one certificate cannot alter another issuer record or aggregate NFT balances.
- Actual: J’s status was Valid and verification returned true. Each recipient still held one NFT.
- Status: Pass; 424 ms

## T46: Canonical equipment normalization

- Preconditions: Hash helper is loaded; use fixed synthetic bytes.
- Input/steps: Normalize and hash the lower-case, space-padded equipment ID and its canonical form.
- Expected: Trim/case aliases map to the same hash, preserving the documented device convention.
- Actual: Normalization returned BAL-001. Both evidence objects matched exactly.
- Status: Pass; 83 ms

## T47: Reject ambiguous equipment identifiers

- Preconditions: Hash helper is loaded with the documented ASCII identifier policy.
- Input/steps: Normalize empty/blank text, two forms of embedded whitespace, two non-ASCII strings, and a leading hyphen.
- Expected: Empty strings, embedded whitespace, non-ASCII and leading punctuation rejected.
- Actual: All seven rejected inputs threw errors.
- Status: Pass; 84 ms

## T48: Equipment identifier length boundary

- Preconditions: Hash helper is loaded with the 64-character identifier limit.
- Input/steps: Normalize strings of 64 and 65 lowercase ASCII letters.
- Expected: 64 ASCII characters accepted; 65 rejected.
- Actual: 64 letters normalized to uppercase. The 65-character string threw.
- Status: Pass; 81 ms

## T49: Exact raw report bytes are hashed with SHA-256

- Preconditions: Use the exact bytes REPORT with a trailing LF and an independent Node SHA-256 implementation.
- Input/steps: Compare the reported digest with Node SHA-256, a CRLF variant, and Keccak-256.
- Expected: Known independent SHA-256 matches; line-ending or content changes change report hash.
- Actual: The reported hash matched independent SHA-256. The CRLF hash and Keccak-256 digest both differed.
- Status: Pass; 82 ms

## T50: Deployment helper serves only public allowlisted files

- Preconditions: Loopback deployment helper is running and serves the compiled public artifact.
- Input/steps: GET the home and artifact routes; request four disallowed paths, an invalid Host or Origin, and a POST.
- Expected: CSP enabled; unknown files, wrong Host/Origin and POST denied; malformed Origin cannot crash server.
- Actual: Home and artifact gave 200; home declared CSP frame-ancestors none. Four routes gave 404, Host/Origin gave 403, and POST gave 405.
- Status: Pass; 101 ms

## T51: Public evidence rejects local chain IDs

- Preconditions: Provider is attached to local Ganache chain 1337.
- Input/steps: Run the public Sepolia-network validation on this provider.
- Expected: Ganache chain 1337 cannot satisfy public deployment validation.
- Actual: Validation rejected the provider with the Only Sepolia message.
- Status: Pass; 93 ms

## T52: Chain ID alone cannot mislabel a local chain as Sepolia

- Preconditions: Mock provider reports chain ID 11155111 but a zero genesis hash.
- Input/steps: Run public-network validation against the mock.
- Expected: A provider claiming 11155111 with another genesis block is rejected.
- Actual: Validation rejected the provider because its genesis is not canonical Sepolia.
- Status: Pass; 80 ms
