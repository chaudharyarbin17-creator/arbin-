"use client";

import React, { useState, useEffect } from "react";
import { ethers } from "ethers";

const CONTRACT_ADDRESS = "0xdb54ADE496851C3CfA1C1C470Fc704414212992d";

const CONTRACT_ABI = [
  "function issueCertificate(bytes32 documentHash, string calldata ipfsCid, address recipient, string calldata title) external returns (bytes32)",
  "function verifyCertificate(bytes32 certId) external view returns (bool isValid, bytes32 documentHash, string memory ipfsCid, address recipient, address issuer, string memory title, uint256 issuedAt, bool revoked)",
  "function revokeCertificate(bytes32 certId) external",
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
  const [events, setEvents] = useState<any[]>([]);


    const connectWallet = async () => {
    const eth = (window as any).ethereum;
    if (!eth) return alert("Please install MetaMask!");
    await eth.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0xaa36a7" }], // Sepolia Chain ID
    });
    const provider = new ethers.BrowserProvider(eth);
    const accounts = await provider.send("eth_requestAccounts", []);
    setAccount(accounts[0]);
    fetchEvents(provider);
  };

   

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const hash = ethers.keccak256(new Uint8Array(buffer));
    setDocHash(hash);
    if (!ipfsCid) setIpfsCid("Qm" + hash.slice(2, 46));
  };

  const fetchEvents = async (customProvider?: any) => {
    try {
      const eth = (window as any).ethereum;
      const provider = customProvider || (eth ? new ethers.BrowserProvider(eth) : null);
      if (!provider) return;
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
      const logs = await contract.queryFilter(contract.filters.CertificateIssued(), -5000);
      setEvents(
        logs.map((l: any) => ({
          certId: l.args[0],
          recipient: l.args[2],
          ipfsCid: l.args[4],
          title: l.args[5],
        })).reverse()
      );
    } catch {}
  };

  useEffect(() => {
    fetchEvents();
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
      setStatus("Mining on Sepolia...");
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
    } catch (err: any) {
      setStatus("Error: " + (err.reason || err.message));
    } finally {
      setLoading(false);
    }
  };

  const verifyCert = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyResult(null);
    try {
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
      const res = await contract.verifyCertificate(verifyId.trim());
      setVerifyResult({
        isValid: res[0],
        documentHash: res[1],
        ipfsCid: res[2],
        recipient: res[3],
        issuer: res[4],
        title: res[5],
        issuedAt: new Date(Number(res[6]) * 1000).toLocaleString(),
      });
    } catch {
      alert("Certificate not found!");
    }
  };

  const revokeCert = async () => {
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider((window as any).ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      const tx = await contract.revokeCertificate(verifyId.trim());
      await tx.wait();
      setStatus("Certificate Revoked!");
      verifyCert({ preventDefault: () => {} } as any);
    } catch (err: any) {
      setStatus("Revoke failed: " + (err.reason || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-white p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex justify-between items-center border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-indigo-400">Verifiable Credential Registry</h1>
            <p className="text-xs text-slate-400 font-mono">Contract: {CONTRACT_ADDRESS}</p>
          </div>
          <button onClick={connectWallet} className="bg-indigo-600 px-4 py-2 rounded font-semibold">
            {account ? `${account.slice(0, 6)}...${account.slice(-4)}` : "Connect MetaMask"}
          </button>
        </header>

        {status && <p className="bg-indigo-950 border border-indigo-500 p-3 rounded text-sm">{status}</p>}

        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={issueCert} className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
            <h2 className="text-lg font-bold">1. Issue Certificate</h2>
            <input
              type="text"
              placeholder="Certificate Title (e.g. B.Sc. Diploma)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-800 p-2 rounded text-sm"
              required
            />
            <input
              type="text"
              placeholder="Recipient Address (0x...)"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full bg-slate-800 p-2 rounded text-sm font-mono"
              required
            />
            <input type="file" onChange={handleFile} className="w-full text-xs text-slate-300" required />
            {docHash && <p className="text-xs text-emerald-400 break-all font-mono">Hash: {docHash}</p>}
            <input
              type="text"
              placeholder="IPFS CID (Qm...)"
              value={ipfsCid}
              onChange={(e) => setIpfsCid(e.target.value)}
              className="w-full bg-slate-800 p-2 rounded text-sm font-mono"
              required
            />
            <button disabled={loading} className="w-full bg-emerald-600 py-2 rounded font-semibold">
              {loading ? "Processing..." : "Issue On-Chain Certificate"}
            </button>
            {lastIssuedId && (
              <p className="text-xs bg-slate-800 p-2 rounded break-all font-mono text-emerald-300">
                Issued ID: {lastIssuedId}
              </p>
            )}
          </form>

          <section className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
            <h2 className="text-lg font-bold">2. Public Verifier</h2>
            <form onSubmit={verifyCert} className="space-y-3">
              <input
                type="text"
                placeholder="Enter Certificate ID (0x...)"
                value={verifyId}
                onChange={(e) => setVerifyId(e.target.value)}
                className="w-full bg-slate-800 p-2 rounded text-sm font-mono"
                required
              />
              <button className="w-full bg-indigo-600 py-2 rounded font-semibold">Verify Authenticity</button>
            </form>

            {verifyResult && (
              <div className="bg-slate-800 p-3 rounded text-xs space-y-1.5 break-all">
                <p className="font-bold text-sm">
                  {verifyResult.title} —{" "}
                  <span className={verifyResult.isValid ? "text-emerald-400" : "text-red-400"}>
                    {verifyResult.isValid ? "VALID" : "REVOKED"}
                  </span>
                </p>
                <p>Recipient: {verifyResult.recipient}</p>
                <p>Issuer: {verifyResult.issuer}</p>
                <p>IPFS CID: {verifyResult.ipfsCid}</p>
                <p>Issued At: {verifyResult.issuedAt}</p>
                {verifyResult.isValid && account && (
                  <button onClick={revokeCert} className="mt-2 bg-red-600 px-3 py-1 rounded text-white">
                    Revoke Certificate
                  </button>
                )}
              </div>
            )}
          </section>
        </div>

        <section className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-2">
          <h2 className="text-lg font-bold">Live Sepolia Events ({events.length})</h2>
          {events.map((ev, i) => (
            <div
              key={i}
              onClick={() => setVerifyId(ev.certId)}
              className="bg-slate-800 p-2.5 rounded text-xs cursor-pointer hover:bg-slate-700 break-all"
            >
              <span className="font-bold text-indigo-300">{ev.title}</span> — ID: {ev.certId}
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
  