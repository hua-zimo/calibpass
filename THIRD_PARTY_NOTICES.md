# Third-party sources and development provenance

## OpenZeppelin Contracts 5.4.0 — MIT

CalibPass inherits ERC721, AccessControl and ReentrancyGuard; their transitive imports are included unchanged in `build/standard-input.json` and mirrored under `vendor/` for inspection. They provide token storage/interfaces, role management and a storage-based reentrancy guard. Application-specific certificate lifecycle and the common `_update` locking override are in `contracts/CalibPass.sol`. Upstream functionality is not claimed as original project work. Source: https://github.com/OpenZeppelin/openzeppelin-contracts/tree/v5.4.0 . The upstream license is included in `vendor/OPENZEPPELIN_LICENSE`.

## ERC-5192 — CC0-1.0

The minimal interface in `contracts/interfaces/IERC5192.sol` follows the published interface by Tim Daubenschütz and Anders, July 2022: https://eips.ethereum.org/EIPS/eip-5192 . It declares locked status and Locked/Unlocked events; this implementation never unlocks.

## Other dependencies and references

- ethers 6.13.4 (MIT): https://github.com/ethers-io/ethers.js
- Ganache 7.9.2 (MIT): https://github.com/trufflesuite/ganache
- solc-js 0.8.26 (MIT wrapper; compiler licensing as distributed): https://github.com/ethereum/solc-js . The compiler is installed as a development dependency.
- Slither 0.11.3 (AGPL-3.0 analysis tooling): https://github.com/crytic/slither . Its tool output and version are included; its executable is not bundled.
- Solidity security/compiler advisories: https://docs.soliditylang.org/en/v0.8.26/security-considerations.html and https://github.com/ethereum/solidity/blob/develop/docs/bugs.json .
- Sepolia genesis constant is checked against go-ethereum chain configuration: https://github.com/ethereum/go-ethereum/blob/master/params/config.go .
- Generic build/test/audit tooling was adapted from the earlier local ServiceEscrow workspace, then revised for this project. There is no runtime dependency on that project.

AI tools assisted with implementation, tests, and documentation.
