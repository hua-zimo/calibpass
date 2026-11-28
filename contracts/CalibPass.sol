// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IERC5192} from "./interfaces/IERC5192.sol";

/// @title CalibPass — permanently locked equipment calibration certificates
/// @notice Records issuer attestations, not proof of physical calibration or accreditation.
/// @dev OpenZeppelin Contracts 5.4.0; SHA-256 report hashes are computed off-chain.
contract CalibPass is ERC721, AccessControl, ReentrancyGuard, IERC5192 {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");
    enum Status { Valid, Expired, Revoked }
    struct Certificate {
        address issuer;
        bytes32 equipmentHash;
        bytes32 reportHash;
        uint256 issuedAt;
        uint256 validUntil;
        bool revoked;
    }
    uint256 public nextTokenId = 1;
    mapping(uint256 tokenId => Certificate) private _certificates;
    mapping(bytes32 key => bool) public usedCertificateKeys;

    error InvalidAdmin();
    error InvalidRoleAccount();
    error InvalidRecipient();
    error InvalidHash();
    error InvalidExpiry(uint256 validUntil);
    error DuplicateCertificate(bytes32 key);
    error UnauthorizedRevocation(uint256 tokenId, address caller);
    error AlreadyRevoked(uint256 tokenId);
    error TokenLocked(uint256 tokenId);

    event Issued(uint256 indexed tokenId, address indexed issuer, address indexed recipient,
        bytes32 equipmentHash, bytes32 reportHash, uint256 validUntil);
    event Revoked(uint256 indexed tokenId, address indexed caller);

    constructor(address admin) ERC721("CalibPass Calibration Certificate", "CALIB") {
        if (admin == address(0)) revert InvalidAdmin();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    /// @notice Admin authorization is enforced by AccessControl; reject unusable zero accounts.
    function grantRole(bytes32 role, address account) public override {
        if (account == address(0)) revert InvalidRoleAccount();
        super.grantRole(role, account);
    }

    /// @notice Issue a new, permanently locked NFT; exact evidence cannot be reissued by this issuer.
    /// @dev All storage effects precede _safeMint's external receiver callback; reverts roll them back.
    function issue(address recipient, bytes32 equipmentHash, bytes32 reportHash, uint256 validUntil)
        external onlyRole(ISSUER_ROLE) nonReentrant returns (uint256 tokenId)
    {
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        if (equipmentHash == bytes32(0) || reportHash == bytes32(0)) revert InvalidHash();
        if (validUntil <= block.timestamp) revert InvalidExpiry(validUntil);
        bytes32 key = certificateKey(msg.sender, equipmentHash, reportHash);
        if (usedCertificateKeys[key]) revert DuplicateCertificate(key);
        tokenId = nextTokenId++;
        usedCertificateKeys[key] = true;
        _certificates[tokenId] = Certificate(msg.sender, equipmentHash, reportHash,
            block.timestamp, validUntil, false);
        _safeMint(recipient, tokenId);
        emit Issued(tokenId, msg.sender, recipient, equipmentHash, reportHash, validUntil);
        emit Locked(tokenId);
    }

    /// @notice Only the active original issuer or an admin can revoke; records and ownership remain.
    /// @dev Removing an issuer role alone does not revoke existing certificates.
    function revoke(uint256 tokenId) external nonReentrant {
        _requireOwned(tokenId);
        Certificate storage certificate = _certificates[tokenId];
        if (!hasRole(DEFAULT_ADMIN_ROLE, msg.sender) &&
            !(certificate.issuer == msg.sender && hasRole(ISSUER_ROLE, msg.sender))) {
            revert UnauthorizedRevocation(tokenId, msg.sender);
        }
        if (certificate.revoked) revert AlreadyRevoked(tokenId);
        certificate.revoked = true;
        emit Revoked(tokenId, msg.sender);
    }

    function getCertificate(uint256 tokenId) public view returns (Certificate memory) {
        _requireOwned(tokenId);
        return _certificates[tokenId];
    }

    /// @notice Revocation takes precedence over computed expiry; unknown IDs revert.
    function status(uint256 tokenId) public view returns (Status) {
        _requireOwned(tokenId);
        Certificate storage certificate = _certificates[tokenId];
        if (certificate.revoked) return Status.Revoked;
        if (block.timestamp >= certificate.validUntil) return Status.Expired;
        return Status.Valid;
    }

    /// @notice True means matching evidence AND current validity, not proof of physical calibration.
    /// @dev Use getCertificate/status for historical evidence matching; unknown IDs revert.
    function verify(uint256 tokenId, bytes32 equipmentHash, bytes32 reportHash) external view returns (bool) {
        return status(tokenId) == Status.Valid &&
            _certificates[tokenId].equipmentHash == equipmentHash &&
            _certificates[tokenId].reportHash == reportHash;
    }

    function certificateKey(address issuer, bytes32 equipmentHash, bytes32 reportHash)
        public pure returns (bytes32)
    {
        return keccak256(abi.encode(issuer, equipmentHash, reportHash));
    }

    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, AccessControl) returns (bool) {
        return interfaceId == type(IERC5192).interfaceId || super.supportsInterface(interfaceId);
    }

    /// @dev Common OpenZeppelin v5 hook covers transferFrom, both safeTransferFrom overloads and burns.
    /// No public burn or unlock function exists. Approvals cannot bypass this check.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        if (_ownerOf(tokenId) != address(0)) revert TokenLocked(tokenId);
        return super._update(to, tokenId, auth);
    }
}
