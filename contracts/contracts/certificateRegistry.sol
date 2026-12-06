// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract CertificateRegistry is AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    struct Certificate {
        bytes32 documentHash;   // SHA-256 hash of the PDF document
        string ipfsCid;         // Off-chain IPFS link/CID for the file
        address recipient;      // Wallet address of the student/recipient
        address issuer;         // Wallet address of the authorized issuer
        string title;           // Certificate title (e.g., "Blockchain Course")
        uint256 issuedAt;       // Timestamp when issued
        bool revoked;           // Revocation status
    }

    mapping(bytes32 => Certificate) private certificates;
    bytes32[] public allCertificateIds;

    event CertificateIssued(
        bytes32 indexed certId,
        bytes32 indexed documentHash,
        address indexed recipient,
        address issuer,
        string ipfsCid,
        string title
    );

    event CertificateRevoked(bytes32 indexed certId, address indexed revokedBy);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ISSUER_ROLE, msg.sender);
    }

    function addIssuer(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        grantRole(ISSUER_ROLE, account);
    }

    function issueCertificate(
        bytes32 documentHash,
        string calldata ipfsCid,
        address recipient,
        string calldata title
    ) external onlyRole(ISSUER_ROLE) returns (bytes32) {
        require(documentHash != bytes32(0), "Invalid document hash");
        require(recipient != address(0), "Invalid recipient address");
        require(bytes(ipfsCid).length > 0, "IPFS CID required");

        bytes32 certId = keccak256(
            abi.encodePacked(documentHash, recipient, block.timestamp, msg.sender)
        );
        require(certificates[certId].issuedAt == 0, "Certificate already exists");

        certificates[certId] = Certificate({
            documentHash: documentHash,
            ipfsCid: ipfsCid,
            recipient: recipient,
            issuer: msg.sender,
            title: title,
            issuedAt: block.timestamp,
            revoked: false
        });

        allCertificateIds.push(certId);

        emit CertificateIssued(
            certId,
            documentHash,
            recipient,
            msg.sender,
            ipfsCid,
            title
        );

        return certId;
    }

    function verifyCertificate(bytes32 certId)
        external
        view
        returns (
            bool isValid,
            bytes32 documentHash,
            string memory ipfsCid,
            address recipient,
            address issuer,
            string memory title,
            uint256 issuedAt,
            bool revoked
        )
    {
        Certificate memory cert = certificates[certId];
        require(cert.issuedAt != 0, "Certificate not found");

        return (
            !cert.revoked,
            cert.documentHash,
            cert.ipfsCid,
            cert.recipient,
            cert.issuer,
            cert.title,
            cert.issuedAt,
            cert.revoked
        );
    }

    function revokeCertificate(bytes32 certId) external onlyRole(ISSUER_ROLE) {
        require(certificates[certId].issuedAt != 0, "Certificate not found");
        require(!certificates[certId].revoked, "Already revoked");

        certificates[certId].revoked = true;
        emit CertificateRevoked(certId, msg.sender);
    }

    function getTotalCertificates() external view returns (uint256) {
        return allCertificateIds.length;
    }
}
