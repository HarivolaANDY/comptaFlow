import React, { useState, useRef, useCallback } from "react";
import { createWorker } from "tesseract.js";
import * as pdfjsLib from "pdfjs-dist";
import {
  UploadCloud, FileText, CheckCircle2, AlertCircle, RefreshCw,
  X, Loader2, FileSearch, Eye, EyeOff
} from "lucide-react";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.mjs",
  import.meta.url
).toString();

function formatAmount(amount, devise = "MGA") {
  if (!amount && amount !== 0) return "—";
  const symbols = { MGA: "Ar", EUR: "€", USD: "$" };
  return (
    new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount) +
    " " + (symbols[devise] || devise)
  );
}

async function pdfPageToDataUrl(page, scale = 2.5) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas.toDataURL("image/png");
}

async function extractTextFromFile(file, onProgress) {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const worker = await createWorker("fra+eng", 1, {
    logger: (m) => {
      if (m.status === "recognizing text" && onProgress)
        onProgress(Math.round(m.progress * 100));
    },
  });
  let fullText = "";
  try {
    if (isPdf) {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdfDoc.numPages;
      for (let i = 1; i <= numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const dataUrl = await pdfPageToDataUrl(page);
        const { data: { text } } = await worker.recognize(dataUrl);
        fullText += text + "\n";
        if (onProgress) onProgress(Math.round((i / numPages) * 100));
      }
    } else {
      const { data: { text } } = await worker.recognize(file);
      fullText = text;
    }
  } finally {
    await worker.terminate();
  }
  return fullText.trim();
}

async function analyzeTextLocally(ocrText, typeForce = "vente") {
  await new Promise(r => setTimeout(r, 800));
  let dateStr = new Date().toISOString().split("T")[0];
  const dateMatch = ocrText.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{4})/);
  if (dateMatch) {
    const parts = dateMatch[1].split(/[\/\-]/);
    if (parts.length === 3) dateStr = `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  const textLower = ocrText.toLowerCase();
  const montantMatches = [...textLower.matchAll(/(?:total|ttc|montant|net a payer)[\s\S]{0,35}?([\d\s]+[,.]\d{2})/gi)];
  let montantTotal = 0;
  if (montantMatches.length > 0) {
    const raw = montantMatches[montantMatches.length - 1][1].replace(/\s/g, "").replace(",", ".");
    montantTotal = parseFloat(raw) || 0;
  } else {
    const allNumbers = [...textLower.matchAll(/([\d\s]+[,.]\d{2})/g)];
    if (allNumbers.length > 0) {
      const raw = allNumbers[allNumbers.length - 1][1].replace(/\s/g, "").replace(",", ".");
      montantTotal = parseFloat(raw) || 0;
    }
  }
  const isVente = typeForce === "vente";
  const typeDoc = textLower.includes("devis") ? "devis" : textLower.includes("reçu") ? "reçu" : "facture";
  const lignes = isVente
    ? [
        { compte: "411", nom_compte: "Client divers", debit: montantTotal, credit: 0 },
        { compte: "701", nom_compte: "Ventes", debit: 0, credit: montantTotal },
      ]
    : [
        { compte: "601", nom_compte: "Achats", debit: montantTotal, credit: 0 },
        { compte: "401", nom_compte: "Fournisseur divers", debit: 0, credit: montantTotal },
      ];
  return {
    document: {
      type: typeDoc,
      numero: "SCAN-" + Math.floor(Math.random() * 10000),
      date: dateStr,
      devise: "MGA",
      montant_total: montantTotal,
      montant_ht: montantTotal,
      tva: 0,
      description: isVente ? "Vente (Scan local)" : "Achat (Scan local)",
    },
    ecriture: {
      libelle: "Facture " + dateStr,
      nature: isVente ? "Vente" : "Achat",
      lignes,
    },
    confiance: "moyenne",
    notes: "Analyse locale Tesseract. Veuillez vérifier les montants et les comptes.",
  };
}

function DropZone({ onFile, loading }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFile(file);
  }, [onFile]);
  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onClick={() => !loading && inputRef.current?.click()}
      className={`relative overflow-hidden rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-300
        ${dragging ? "border-amber-500 bg-amber-500/10 shadow-[0_0_30px_rgba(245,158,11,0.2)]" : "border-gray-600 bg-gray-800/50 hover:border-amber-500/50 hover:bg-gray-800"}
        ${loading ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
    >
      <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden"
        onChange={(e) => { const f = e.target.files[0]; if (f) onFile(f); e.target.value = ""; }}
        disabled={loading} />
      <div className="flex flex-col items-center justify-center space-y-4">
        <div className={`p-4 rounded-full bg-amber-500/20 text-amber-500 transition-transform duration-300 ${dragging ? "scale-110" : ""}`}>
          <UploadCloud size={48} strokeWidth={1.5} />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-200">Déposez votre document ici</h3>
          <p className="text-sm text-gray-400 mt-1">ou cliquez pour parcourir vos fichiers</p>
        </div>
        <div className="flex gap-2 mt-4">
          {["PDF", "JPG", "PNG"].map(f => (
            <span key={f} className="px-2 py-1 rounded-md bg-gray-700/50 text-xs text-gray-400 font-medium">{f}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function LigneRow({ ligne, onEdit }) {
  const cls = "w-full bg-gray-900/50 border border-gray-700 rounded-md px-3 py-1.5 text-sm text-gray-200 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition-all";
  return (
    <tr className="border-b border-gray-700/50 hover:bg-gray-800/30 transition-colors">
      <td className="p-2"><input value={ligne.compte} onChange={e => onEdit("compte", e.target.value)} className={`${cls} font-mono text-amber-400 w-24`} placeholder="ex: 401" /></td>
      <td className="p-2"><input value={ligne.nom_compte} onChange={e => onEdit("nom_compte", e.target.value)} className={cls} placeholder="Intitulé du compte" /></td>
      <td className="p-2"><input type="number" value={ligne.debit || ""} onChange={e => onEdit("debit", parseFloat(e.target.value) || 0)} className={`${cls} text-right font-mono`} placeholder="0.00" /></td>
      <td className="p-2"><input type="number" value={ligne.credit || ""} onChange={e => onEdit("credit", parseFloat(e.target.value) || 0)} className={`${cls} text-right font-mono`} placeholder="0.00" /></td>
    </tr>
  );
}

export default function ScanDocumentModal({ isOpen, onClose, onConfirm }) {
  const [step, setStep]                 = useState("upload");
  const [ocrProgress, setOcrProgress]   = useState(0);
  const [error, setError]               = useState(null);
  const [result, setResult]             = useState(null);
  const [filename, setFilename]         = useState("");
  const [ocrText, setOcrText]           = useState("");
  const [showOcrText, setShowOcrText]   = useState(false);
  const [previewUrl, setPreviewUrl]     = useState(null);
  const [showPreview, setShowPreview]   = useState(false);
  const [previewIsPdf, setPreviewIsPdf] = useState(false);
  const [typeForce, setTypeForce]       = useState("vente");

  const reset = () => {
    setStep("upload"); setOcrProgress(0); setError(null); setResult(null);
    setFilename(""); setOcrText(""); setShowOcrText(false);
    setPreviewUrl(null); setShowPreview(false); setPreviewIsPdf(false);
    setTypeForce("vente");
  };

  const handleClose = () => { reset(); onClose(); };

  const handleFile = async (file) => {
    setFilename(file.name);
    setStep("processing_ocr");
    setOcrProgress(0);
    setError(null);
    try {
      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      setPreviewIsPdf(isPdf);
      if (isPdf) {
        const ab = await file.arrayBuffer();
        const pdfDoc = await pdfjsLib.getDocument({ data: ab }).promise;
        const firstPage = await pdfDoc.getPage(1);
        setPreviewUrl(await pdfPageToDataUrl(firstPage, 1.5));
      } else {
        setPreviewUrl(URL.createObjectURL(file));
      }
      const text = await extractTextFromFile(file, setOcrProgress);
      setOcrText(text);
      if (!text || text.length < 5)
        throw new Error("Le texte extrait est trop court ou illisible. Vérifiez la qualité de l'image.");
      setStep("processing_analysis");
      const parsed = await analyzeTextLocally(text, typeForce);
      setResult(parsed);
      setStep("preview");
    } catch (e) {
      setError(e.message || "Erreur lors de l'extraction OCR.");
      setStep("upload");
    }
  };

  const editLigne = (idx, field, value) => {
    setResult(prev => ({
      ...prev,
      ecriture: {
        ...prev.ecriture,
        lignes: prev.ecriture.lignes.map((l, i) => i === idx ? { ...l, [field]: value } : l),
      },
    }));
  };

  const handleConfirm = () => {
    if (!result) return;
    const { document: doc, ecriture } = result;
    const today = doc.date || new Date().toISOString().split("T")[0];
    const csvLines = ecriture.lignes.map(l => ({
      date: today, reference: doc.numero || "",
      numero_ecriture: doc.numero || `SCAN-${Date.now()}`,
      libelle: ecriture.libelle || doc.description || "Import scan",
      nature: ecriture.nature || "Import",
      compte: l.compte, nom_compte: l.nom_compte,
      debit: l.debit || 0, credit: l.credit || 0,
    }));
    onConfirm(csvLines);
    handleClose();
  };

  if (!isOpen) return null;

  const totalDebit  = result?.ecriture?.lignes?.reduce((s, l) => s + (l.debit  || 0), 0) || 0;
  const totalCredit = result?.ecriture?.lignes?.reduce((s, l) => s + (l.credit || 0), 0) || 0;
  const isBalanced  = Math.abs(totalDebit - totalCredit) < 0.01;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">

      {/* Panneau aperçu latéral — hors modale, ancré à droite */}
      {previewUrl && showPreview && (
        <div
          className="absolute right-6 top-1/2 -translate-y-1/2 z-[110] bg-gray-900 border border-gray-700/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right-4 duration-200"
          style={{ width: "38rem", maxHeight: "88vh" }}
        >
          <div className="flex items-center justify-between px-4 py-3 bg-gray-800/70 border-b border-gray-700/50 shrink-0">
            <span className="text-xs text-gray-300 font-medium flex items-center gap-1.5 min-w-0">
              <FileText size={13} className="shrink-0 text-amber-500" />
              <span className="truncate">{filename}</span>
            </span>
            <button onClick={() => setShowPreview(false)} className="ml-2 shrink-0 p-1 text-gray-500 hover:text-white hover:bg-gray-700 rounded-full transition-colors">
              <X size={14} />
            </button>
          </div>
          {/* PDF : scroll vertical — Image : contenue */}
          <div
            style={previewIsPdf
              ? { overflowY: "auto", padding: "12px", display: "flex", justifyContent: "center" }
              : { overflow: "hidden", padding: "12px", display: "flex", justifyContent: "center", alignItems: "center" }
            }
          >
            <img
              src={previewUrl}
              alt="Aperçu du document"
              style={previewIsPdf
                ? { width: "100%", borderRadius: "8px", boxShadow: "0 4px 24px rgba(0,0,0,0.5)" }
                : { maxHeight: "78vh", width: "100%", objectFit: "contain", borderRadius: "8px", boxShadow: "0 4px 24px rgba(0,0,0,0.5)" }
              }
            />
          </div>
        </div>
      )}

      {/* Modale principale — translateX vers la gauche quand aperçu ouvert */}
      <div
        className="bg-gray-900 border border-gray-700/50 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
        style={{
          transition: "transform 0.3s cubic-bezier(0.4,0,0.2,1)",
          transform: showPreview ? "translateX(-20rem)" : "translateX(0)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-gray-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 rounded-lg text-amber-500"><FileSearch size={20} /></div>
            <h2 className="text-lg font-semibold text-gray-100">Scanner un document</h2>
          </div>
          <div className="flex items-center bg-gray-800 rounded-lg p-1 gap-1">
            {[{ val: "achat", label: "Achats" }, { val: "vente", label: "Ventes" }].map(({ val, label }) => {
              const isActive = typeForce === val;
              const activeCls = val === "achat" ? "bg-blue-500/25 text-blue-300 shadow-inner" : "bg-emerald-500/25 text-emerald-300 shadow-inner";
              const disabled = step !== "upload";
              return (
                <button key={val} onClick={() => !disabled && setTypeForce(val)} disabled={disabled}
                  title={disabled ? "Impossible de changer pendant le traitement" : undefined}
                  className={`px-4 py-1.5 rounded-md text-sm font-semibold transition-all duration-200
                    ${isActive ? activeCls : "text-gray-500 hover:text-gray-200"}
                    ${disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}>
                  {label}
                </button>
              );
            })}
          </div>
          <button onClick={handleClose} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-full transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">

          {step === "upload" && (
            <div className="space-y-6">
              <DropZone onFile={handleFile} loading={false} />
              {error && (
                <div className="flex items-center gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
                  <AlertCircle size={20} className="shrink-0" />
                  <p className="text-sm font-medium">{error}</p>
                </div>
              )}
            </div>
          )}

          {(step === "processing_ocr" || step === "processing_analysis") && (
            <div className="py-12 flex flex-col items-center justify-center space-y-8 text-center">
              <div className="relative">
                <div className="absolute inset-0 bg-amber-500/20 blur-xl rounded-full" />
                <Loader2 size={64} className="text-amber-500 animate-spin relative z-10" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-gray-200">
                  {step === "processing_ocr" ? "Extraction OCR en cours..." : "Analyse locale des données..."}
                </h3>
                <p className="text-gray-400 text-sm max-w-sm mx-auto">
                  {step === "processing_ocr"
                    ? "Tesseract.js lit le contenu de l'image. Cela peut prendre quelques secondes hors-ligne."
                    : "Interprétation des montants et dates..."}
                </p>
              </div>
              {step === "processing_ocr" && (
                <div className="w-64 space-y-2">
                  <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 transition-all duration-300 ease-out" style={{ width: `${ocrProgress}%` }} />
                  </div>
                  <p className="text-xs text-amber-500/80 font-mono font-medium">{ocrProgress}%</p>
                </div>
              )}
            </div>
          )}

          {step === "preview" && result && (
            <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-300">

              {/* Bandeau info + bouton aperçu */}
              <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed flex-1">
                  <strong className="font-semibold text-blue-300">Analyse locale terminée.</strong><br />
                  Vérifiez les montants et adaptez les comptes avant validation.
                </p>
                {previewUrl && (
                  <button
                    onClick={() => setShowPreview(v => !v)}
                    className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-200 ${
                      showPreview
                        ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                        : "bg-gray-800 border-gray-700 text-gray-400 hover:text-amber-400 hover:border-amber-500/40"
                    }`}
                  >
                    {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>{showPreview ? "Masquer" : "Voir aperçu"}</span>
                  </button>
                )}
              </div>

              {/* Document Overview */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-5 rounded-xl bg-gray-800/40 border border-gray-700/50">
                <div className="col-span-2 md:col-span-4 flex items-center gap-2 mb-2 pb-3 border-b border-gray-700/50">
                  <FileText size={16} className="text-gray-400" />
                  <span className="text-sm font-medium text-gray-200">{filename}</span>
                  <span className={`ml-auto px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    typeForce === "vente" ? "bg-emerald-500/20 text-emerald-300" : "bg-blue-500/20 text-blue-300"
                  }`}>
                    {typeForce === "vente" ? "Vente" : "Achat"}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider mb-1">Date</p>
                  <input type="date" value={result.document?.date || ""}
                    onChange={e => setResult(p => ({ ...p, document: { ...p.document, date: e.target.value } }))}
                    className="w-full bg-gray-900 border border-gray-700 rounded p-1.5 text-sm text-gray-200 focus:border-amber-500 focus:outline-none" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider mb-1">Montant Total</p>
                  <p className="text-sm text-amber-400 font-mono font-bold">{formatAmount(result.document?.montant_total, result.document?.devise)}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider mb-1">Libellé</p>
                  <input value={result.ecriture?.libelle || ""}
                    onChange={e => setResult(p => ({ ...p, ecriture: { ...p.ecriture, libelle: e.target.value } }))}
                    className="w-full bg-gray-900 border border-gray-700 rounded p-1.5 text-sm text-gray-200 focus:border-amber-500 focus:outline-none" />
                </div>
              </div>

              {/* Accounting Lines */}
              <div className="rounded-xl border border-gray-700/50 overflow-hidden bg-gray-800/20">
                <div className="bg-gray-800/40 px-4 py-3 border-b border-gray-700/50">
                  <h4 className="text-sm font-semibold text-gray-200">Lignes d'écriture</h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-900/40">
                        <th className="p-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Compte</th>
                        <th className="p-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Intitulé</th>
                        <th className="p-3 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Débit</th>
                        <th className="p-3 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Crédit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.ecriture?.lignes?.map((ligne, idx) => (
                        <LigneRow key={idx} ligne={ligne} onEdit={(f, v) => editLigne(idx, f, v)} />
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-900/60">
                      <tr>
                        <td colSpan={2} className="p-3 text-sm font-semibold text-gray-400 text-right">Total</td>
                        <td className={`p-3 text-right font-mono text-sm font-medium ${isBalanced ? "text-gray-300" : "text-red-400"}`}>{formatAmount(totalDebit)}</td>
                        <td className={`p-3 text-right font-mono text-sm font-medium ${isBalanced ? "text-gray-300" : "text-red-400"}`}>{formatAmount(totalCredit)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <div className={`p-3 text-sm flex items-center justify-center gap-2 border-t border-gray-700/50 ${isBalanced ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"}`}>
                  {isBalanced
                    ? <><CheckCircle2 size={16} /> Écriture équilibrée</>
                    : <><AlertCircle size={16} /> Déséquilibre de {formatAmount(Math.abs(totalDebit - totalCredit))}</>}
                </div>
              </div>

              {/* Debug OCR */}
              <div>
                <button onClick={() => setShowOcrText(!showOcrText)}
                  className="text-xs text-gray-500 hover:text-amber-500 flex items-center gap-1 transition-colors">
                  <FileText size={14} />
                  {showOcrText ? "Masquer" : "Afficher"} le texte brut extrait par Tesseract
                </button>
                {showOcrText && (
                  <pre className="mt-3 p-4 bg-gray-950 border border-gray-800 rounded-xl text-xs text-gray-400 overflow-y-auto max-h-48 whitespace-pre-wrap font-mono">
                    {ocrText}
                  </pre>
                )}
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        {step === "preview" && (
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-800 bg-gray-900/80">
            <button onClick={reset} className="px-4 py-2 text-sm font-medium text-gray-300 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors flex items-center gap-2">
              <RefreshCw size={16} /> Nouveau Scan
            </button>
            <button onClick={handleConfirm} disabled={!isBalanced}
              className={`px-5 py-2 text-sm font-medium rounded-lg flex items-center gap-2 transition-all ${
                isBalanced
                  ? "bg-amber-500 text-gray-900 hover:bg-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.3)]"
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              }`}>
              <CheckCircle2 size={16} /> Valider l'écriture
            </button>
          </div>
        )}
      </div>
    </div>
  );
}