// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;
import {CalibPass} from "../../contracts/CalibPass.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

/// @dev Test-only adversarial recipient. Never deploy as the production certificate contract.
contract ProbeReceiver is IERC721Receiver {
    CalibPass public immutable target;
    uint8 public mode; // 0 accept; 1 reject; 2 catch reentry; 3 bubble reentry failure
    address public observedOwner;
    address public observedIssuer;
    bool public observedLocked;
    bool public mintReentrySucceeded;
    bool public revokeReentrySucceeded;
    bytes4 public mintError;
    bytes4 public revokeError;
    constructor(CalibPass contract_, uint8 mode_) { target = contract_; mode = mode_; }
    function configure(uint8 mode_) external { mode = mode_; }
    function start(bytes32 equipmentHash, bytes32 reportHash, uint256 expiry) external returns (uint256) {
        return target.issue(address(this), equipmentHash, reportHash, expiry);
    }
    function onERC721Received(address, address, uint256 id, bytes calldata) external returns (bytes4) {
        require(msg.sender == address(target), "Wrong NFT contract");
        observedOwner = target.ownerOf(id);
        observedIssuer = target.getCertificate(id).issuer;
        observedLocked = target.locked(id);
        if (mode == 1) return bytes4(0);
        if (mode >= 2) {
            bytes memory reason;
            (mintReentrySucceeded, reason) = address(target).call(abi.encodeCall(
                target.issue, (address(this), bytes32(uint256(99)), bytes32(uint256(100)), block.timestamp + 3600)));
            if (reason.length >= 4) mintError = bytes4(reason);
            (revokeReentrySucceeded, reason) = address(target).call(abi.encodeCall(target.revoke, (id)));
            if (reason.length >= 4) revokeError = bytes4(reason);
            if (mode == 3) require(mintReentrySucceeded, "Reentry blocked");
        }
        return IERC721Receiver.onERC721Received.selector;
    }
}
contract NoReceiver {}
