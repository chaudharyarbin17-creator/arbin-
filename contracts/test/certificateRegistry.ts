import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.connect();

describe("CertificateRegistry", function () {
  it("Should issue and verify a valid certificate", async function () {
    const [admin, student] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CertificateRegistry");
    const registry = await Registry.deploy();

    const docHash = ethers.keccak256(ethers.toUtf8Bytes("sample-diploma-pdf"));
    const ipfsCid = "QmTestCid123456789";
    const title = "B.Sc. Computer Science";

    const tx = await registry.issueCertificate(docHash, ipfsCid, student.address, title);
    const receipt = await tx.wait();

    const certId = await registry.allCertificateIds(0);
    const result = await registry.verifyCertificate(certId);

    expect(result[0]).to.equal(true); // isValid
    expect(result[1]).to.equal(docHash);
    expect(result[2]).to.equal(ipfsCid);
    expect(result[3]).to.equal(student.address);
    expect(result[4]).to.equal(admin.address);
    expect(result[5]).to.equal(title);
    expect(result[7]).to.equal(false); // revoked
  });

  it("Should prevent unauthorized users from issuing certificates", async function () {
    const [, student, attacker] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CertificateRegistry");
    const registry = await Registry.deploy();

    const docHash = ethers.keccak256(ethers.toUtf8Bytes("fake-diploma"));

    await expect(
      registry.connect(attacker).issueCertificate(docHash, "QmFake", student.address, "Fake Degree")
    ).to.be.revert(ethers);
  });

  it("Should allow an authorized issuer to revoke a certificate", async function () {
    const [, student] = await ethers.getSigners();
    const Registry = await ethers.getContractFactory("CertificateRegistry");
    const registry = await Registry.deploy();

    const docHash = ethers.keccak256(ethers.toUtf8Bytes("diploma-to-revoke"));
    await registry.issueCertificate(docHash, "QmRevokeCid", student.address, "Certificate");

    const certId = await registry.allCertificateIds(0);
    await registry.revokeCertificate(certId);

    const result = await registry.verifyCertificate(certId);
    expect(result[0]).to.equal(false); // isValid becomes false
    expect(result[7]).to.equal(true);  // revoked becomes true
  });
});
