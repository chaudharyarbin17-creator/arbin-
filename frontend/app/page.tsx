"use client";
import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import VerifierPanel from "./VerifierPanel";


const CONTRACT_ADDRESS = "0xdb54ADE496851C3CfA1C1C470Fc704414212992d";
const SEPOLIA_RPC = "https://publicnode.com";

const CONTRACT_ABI = [
  "function issueCertificate(bytes32 documentHash, string calldata ipfsCid, address recipient, string calldata title) external returns (bytes32)",
  "function verifyCertificate(bytes32 certId) external view returns (bool isValid, bytes32 documentHash, string memory ipfsCid, address recipient, address issuer, string memory title, uint256 issuedAt, bool revoked)",
  "function revokeCertificate(bytes32 certId) external",
  "function grantRole(bytes32 role, address account) external",
  "function ISSUER_ROLE() external view returns (bytes32)",
  "event CertificateIssued(bytes32 indexed certId, bytes32 indexed documentHash, address indexed recipient, address issuer, string ipfsCid, string title)"
];

export default function Home() {
  const [account, setAccount] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const [title, setTitle] = useState("");
  const [recipient, setRecipient] = useState("");
  const [ipfsCid, setIpfsCid] = useState("");
  const [docHash, setDocHash] = useState("");
  const [lastIssuedId, setLastIssuedId] = useState("");

  const [verifyId, setVerifyId] = useState("");
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [uploadedHash, setUploadedHash] = useState("");
  const [copied, setCopied] = useState(false);

  const [newIssuer, setNewIssuer] = useState("");
  const [events, setEvents] = useState<any[]>([]);

  const getProvider = () => {
    const eth = typeof window !== "undefined" ? (window as any).ethereum : null;
    return eth ? new ethers.BrowserProvider(eth) : new ethers.JsonRpcProvider(SEPOLIA_RPC);
  };

  const connectWallet = async () => {
    const eth = (window as any).ethereum;
    if (!eth) return alert("Please install MetaMask!");
    await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xaa36a7" }] });
    const provider = new ethers.BrowserProvider(eth);
    const accounts = await provider.send("eth_requestAccounts", []);
    setAccount(accounts[0]);
    fetchEvents(provider);
  };

  const hashFile = async (file: File) => {
    const buffer = await file.arrayBuffer();
    return ethers.keccak256(new Uint8Array(buffer));
  };

  const onIssueFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const h = await hashFile(file);
    setDocHash(h);
    if (!ipfsCid) setIpfsCid("Qm" + h.slice(2, 46));
  };

  const onVerifyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedHash(await hashFile(file));
  };

  const fetchEvents = async (customProvider?: any) => {
    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, customProvider || getProvider());
      const logs = await contract.queryFilter(contract.filters.CertificateIssued(), -50000);
      setEvents(
        logs.map((l: any) => ({
          certId: l.args[0],
          ipfsCid: l.args[4],
          title: l.args[5],
          txHash: l.transactionHash,
        })).reverse()
      );
    } catch {}
  };

  const verifyById = async (id: string) => {
    if (!id.trim()) return;
    setVerifyResult(null);
    setUploadedHash("");
    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, getProvider());
      const res = await contract.verifyCertificate(id.trim());
      setVerifyResult({
        certId: id.trim(),
        isValid: res[0],
        documentHash: res[1],
        ipfsCid: res[2],
        recipient: res[3],
        issuer: res[4],
        title: res[5],
        issuedAt: new Date(Number(res[6]) * 1000).toLocaleString(),
      });
    } catch {
      alert("Certificate not found on Sepolia!");
    }
  };

  useEffect(() => {
    fetchEvents();
    if (typeof window !== "undefined") {
      const id = new URLSearchParams(window.location.search).get("id");
      if (id) {
        setVerifyId(id);
        verifyById(id);
      }
    }
  }, []);

  const issueCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return alert("Connect MetaMask first!");
    try {
      setLoading(true);
      setStatus("Confirm transaction in MetaMask...");
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await contract.issueCertificate(docHash, ipfsCid, recipient, title);
      setStatus("Mining on Ethereum Sepolia...");
      const receipt = await tx.wait();
      let id = "";
      for (const log of receipt.logs) {
        try {
          const parsed = contract.interface.parseLog(log);
          if (parsed?.name === "CertificateIssued") id = parsed.args[0];
        } catch {}
      }
      setLastIssuedId(id);
      setVerifyId(id);
      setStatus("Certificate Issued On-Chain!");
      fetchEvents(provider);
      verifyById(id);
    } catch (err: any) {
      setStatus("Error: " + (err.reason || err.message));
    } finally {
      setLoading(false);
    }
  };

  const revokeCert = async () => {
    try {
      setLoading(true);
      const signer = await new ethers.BrowserProvider((window as any).ethereum).getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await contract.revokeCertificate(verifyId.trim());
      await tx.wait();
      setStatus("Certificate Revoked On-Chain!");
      verifyById(verifyId);
    } catch (err: any) {
      setStatus("Revoke failed: " + (err.reason || err.message));
    } finally {
      setLoading(false);
    }
  };

  const grantIssuer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return alert("Connect Admin MetaMask first!");
    try {
      setLoading(true);
      const signer = await new ethers.BrowserProvider((window as any).ethereum).getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const role = await contract.ISSUER_ROLE();
      const tx = await contract.grantRole(role, newIssuer.trim());
      await tx.wait();
      setStatus(`Granted ISSUER_ROLE to ${newIssuer}`);
      setNewIssuer("");
    } catch (err: any) {
      setStatus("Grant failed: " + (err.reason || err.message));
    } finally {
      setLoading(false);
    }
  };

  const shareUrl = typeof window !== "undefined" && verifyResult ? `${window.location.origin}/?id=${verifyResult.certId}` : "";

  const downloadProof = () => {
    if (!verifyResult) return;
    const text = `VERIFIABLE CREDENTIAL PROOF\nTitle: ${verifyResult.title}\nStatus: ${verifyResult.isValid ? "VALID" : "REVOKED"}\nID: ${verifyResult.certId}\nRecipient: ${verifyResult.recipient}\nIssuer: ${verifyResult.issuer}\nHash: ${verifyResult.documentHash}\nIPFS: ${verifyResult.ipfsCid}\nIssued: ${verifyResult.issuedAt}\nVerify Link: ${shareUrl}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = `credential-${verifyResult.certId.slice(0, 10)}.txt`;
    a.click();
  };

  const hashMatch = verifyResult && uploadedHash ? verifyResult.documentHash.toLowerCase() === uploadedHash.toLowerCase() : null;

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6 md:p-8 font-sans">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-indigo-400">Verifiable Credential Registry</h1>
            <p className="text-xs text-slate-400 font-mono">Sepolia Contract: {CONTRACT_ADDRESS}</p>
          </div>
          <button onClick={connectWallet} className="bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-lg font-semibold text-sm">
            {account ? `Connected: ${account.slice(0, 6)}...${account.slice(-4)}` : "Connect MetaMask"}
          </button>
        </header>

        {status && <p className="bg-indigo-950 border border-indigo-500 p-3 rounded-lg text-sm">{status}</p>}

        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={issueCert} className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
            <h2 className="text-lg font-bold">1. Issue Tamper-Proof Certificate</h2>
            <input type="text" placeholder="Certificate Title" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-slate-800 p-2.5 rounded text-sm" required />
            <input type="text" placeholder="Recipient Address (0x...)" value={recipient} onChange={(e) => setRecipient(e.target.value)} className="w-full bg-slate-800 p-2.5 rounded text-sm font-mono" required />
            <input type="file" onChange={onIssueFile} className="w-full text-xs text-slate-300" required />
            {docHash && <p className="text-xs text-emerald-400 break-all font-mono">Hash: {docHash}</p>}
            <input type="text" placeholder="IPFS CID (Qm...)" value={ipfsCid} onChange={(e) => setIpfsCid(e.target.value)} className="w-full bg-slate-800 p-2.5 rounded text-sm font-mono" required />
            <button disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 py-2.5 rounded font-semibold">
              {loading ? "Processing..." : "Issue On-Chain Certificate"}
            </button>
            {lastIssuedId && <p className="text-xs bg-slate-800 p-2 rounded break-all font-mono text-emerald-300">Issued ID: {lastIssuedId}</p>}
          </form>
          <VerifierPanel
            verifyId={verifyId} setVerifyId={setVerifyId} verifyById={verifyById}
            verifyResult={verifyResult} uploadedHash={uploadedHash} onVerifyFile={onVerifyFile}
            shareUrl={shareUrl} downloadProof={downloadProof} revokeCert={revokeCert}
            account={account} newIssuer={newIssuer} setNewIssuer={setNewIssuer}
            grantIssuer={grantIssuer} events={events} fetchEvents={fetchEvents}
          />
        </div>
      </div>
    </main>
  );
}

