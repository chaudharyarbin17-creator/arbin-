"use client";
import React, { useState, useEffect } from "react";
import QRCode from "qrcode";

export default function VerifierPanel({
  verifyId, setVerifyId, verifyById, verifyResult, uploadedHash, onVerifyFile,
  shareUrl, downloadProof, revokeCert, account, newIssuer, setNewIssuer, grantIssuer, events, fetchEvents
}: any) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const hashMatch = verifyResult && uploadedHash ? verifyResult.documentHash.toLowerCase() === uploadedHash.toLowerCase() : null;

  useEffect(() => {
    if (shareUrl) {
      QRCode.toDataURL(shareUrl, { width: 96, margin: 1 }).then(setQrDataUrl).catch(() => {});
    }
  }, [shareUrl]);

  return (
    <div className="space-y-6">
      <section className="bg-slate-900 p-5 rounded-xl border border-slate-800 space-y-3">
        <h2 className="text-lg font-bold">2. Public Verifier & Tamper Check</h2>
        <form onSubmit={(e) => { e.preventDefault(); verifyById(verifyId); }} className="space-y-3">
          <input type="text" placeholder="Enter Certificate ID (0x...)" value={verifyId} onChange={(e) => setVerifyId(e.target.value)} className="w-full bg-slate-800 p-2.5 rounded text-sm font-mono" required />
          <button className="w-full bg-indigo-600 hover:bg-indigo-500 py-2.5 rounded font-semibold">Verify Authenticity</button>
        </form>

        {verifyResult && (
          <div className="bg-slate-800 p-3.5 rounded-lg text-xs space-y-2 break-all">
            <p className="font-bold text-sm">
              {verifyResult.title} — <span className={verifyResult.isValid ? "text-emerald-400" : "text-red-400"}>{verifyResult.isValid ? "VALID ON-CHAIN" : "REVOKED"}</span>
            </p>
            <p>Recipient: {verifyResult.recipient}</p>
            <p>Issuer: {verifyResult.issuer}</p>
            <p>IPFS CID: {verifyResult.ipfsCid}</p>
            <p>Issued At: {verifyResult.issuedAt}</p>

            <div className="pt-2 border-t border-slate-700 space-y-1">
              <p className="text-slate-300 font-semibold">Re-upload File to Check for Tampering:</p>
              <input type="file" onChange={onVerifyFile} className="w-full text-slate-300" />
              {hashMatch === true && <p className="text-emerald-400 font-bold">MATCH: 100% Authentic File!</p>}
              {hashMatch === false && <p className="text-red-400 font-bold">TAMPER ALERT: Hash Mismatch!</p>}
            </div>

            <div className="pt-2 border-t border-slate-700 flex items-center gap-3">
              {qrDataUrl && <img src={qrDataUrl} alt="QR Code" className="bg-white p-1 rounded w-20 h-20" />}
              <div className="space-y-1.5">
                <button type="button" onClick={() => { navigator.clipboard.writeText(shareUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="block bg-slate-700 px-2.5 py-1 rounded">
                  {copied ? "Copied!" : "Copy Share Link"}
                </button>
                <button type="button" onClick={downloadProof} className="block bg-emerald-700 px-2.5 py-1 rounded">Download Proof</button>
                {verifyResult.isValid && account && <button type="button" onClick={revokeCert} className="block bg-red-600 px-2.5 py-1 rounded">Revoke</button>}
              </div>
            </div>
          </div>
        )}
      </section>

      <form onSubmit={grantIssuer} className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex gap-2">
        <input type="text" placeholder="Grant ISSUER_ROLE (0x...)" value={newIssuer} onChange={(e) => setNewIssuer(e.target.value)} className="flex-1 bg-slate-800 p-2 rounded text-xs font-mono" required />
        <button className="bg-amber-600 hover:bg-amber-500 px-3 py-2 rounded text-xs font-semibold">Authorize</button>
      </form>

      <section className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2">
        <div className="flex justify-between items-center">
          <h3 className="text-sm font-bold">Live Sepolia Events ({events.length})</h3>
          <button onClick={() => fetchEvents()} className="text-xs text-indigo-400 hover:underline">Refresh</button>
        </div>
        {events.map((ev: any, i: number) => (
          <div key={i} onClick={() => { setVerifyId(ev.certId); verifyById(ev.certId); }} className="bg-slate-800 p-2 rounded text-xs cursor-pointer hover:bg-slate-700 break-all">
            {ev.title} — ID: {ev.certId}
          </div>
        ))}
      </section>
    </div>
  );
}
