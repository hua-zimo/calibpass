// SPDX-License-Identifier: CC0-1.0
pragma solidity 0.8.26;

/// @notice Minimal soulbound interface from ERC-5192 (Tim Daubenschuetz and Anders).
/// @dev https://eips.ethereum.org/EIPS/eip-5192
interface IERC5192 {
    event Locked(uint256 tokenId);
    event Unlocked(uint256 tokenId);
    function locked(uint256 tokenId) external view returns (bool);
}
