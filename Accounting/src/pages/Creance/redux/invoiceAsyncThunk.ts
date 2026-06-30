import { createAsyncThunk } from "@reduxjs/toolkit";
import { Invoice } from "../../../types/accounting";
import { exportToCSV, calculateLineTotal } from "../../../utils/calculations";
import api from "../../../api";

const INVOICES_ENDPOINT = "/invoices/";

const INVOICES_STORAGE_KEY = "comptaflow_invoices";

const loadFromStorage = (): Invoice[] => {
  try {
    const data = localStorage.getItem(INVOICES_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

const saveToStorage = (invoices: Invoice[]) => {
  try {
    localStorage.setItem(INVOICES_STORAGE_KEY, JSON.stringify(invoices));
  } catch (e) {
    console.error("Error saving invoices to localStorage:", e);
  }
};

const normalizeInvoice = (data: any): Invoice => {
  const lines = (data.lines || []).map((line: any, idx: number) => ({
    id: String(line.id || `line-${idx}-${Date.now()}`),
    description: line.description || "",
    quantity: Number(line.quantity) || 0,
    unitPrice: Number(line.unitPrice) || Number(line.unit_price) || 0,
    taxRate: Number(line.taxRate) || Number(line.tax_rate) || 0,
    total: Number(line.total) || 0,
  }));

  const totalAmount = data.totalAmount || data.total_amount || lines.reduce((sum: number, l: any) => sum + l.total, 0);

  return {
    id: String(data.id || data.pk || `invoice-${Date.now()}`),
    reference: data.reference || "",
    clientId: data.clientId || data.client_id || "",
    clientName: data.clientName || data.client_name || "",
    issueDate: data.issueDate || data.issue_date || new Date().toISOString().split("T")[0],
    dueDate: data.dueDate || data.due_date || "",
    currency: data.currency || "MGA",
    notes: data.notes || "",
    paymentByInstallment: Boolean(data.paymentByInstallment || data.payment_by_installment || false),
    lines,
    totalAmount: Number(totalAmount),
    status: data.status || "Impayé",
    lastPaymentDate: data.lastPaymentDate || data.last_payment_date || undefined,
    remainingAmount: data.remainingAmount || data.remaining_amount || Number(totalAmount),
    createdAt: data.createdAt || data.created_at || new Date().toISOString(),
    updatedAt: data.updatedAt || data.updated_at || new Date().toISOString(),
  };
};



export const fetchInvoices = createAsyncThunk(
  "creance/fetchInvoices",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get(INVOICES_ENDPOINT);
      const data = response.data || [];
      if (Array.isArray(data)) {
        const normalized = data.map(normalizeInvoice);
        saveToStorage(normalized);
        return normalized;
      }
      if (data.results && Array.isArray(data.results)) {
        const normalized = data.results.map(normalizeInvoice);
        saveToStorage(normalized);
        return normalized;
      }
      throw new Error("Format de réponse inattendu");
    } catch (error: any) {
      console.warn("[API] Fallback localStorage pour les factures", error?.message || error);
      return loadFromStorage();
    }
  }
);

export const createInvoice = createAsyncThunk(
  "creance/createInvoice",
  async (
    invoiceData: {
      reference: string;
      clientId: string;
      clientName: string;
      issueDate: string;
      dueDate: string;
      currency: string;
      notes: string;
      paymentByInstallment: boolean;
      lines: Array<{
        description: string;
        quantity: number;
        unitPrice: number;
        taxRate: number;
      }>;
    },
    { rejectWithValue }
  ) => {
    const computedLines = invoiceData.lines.map((line, idx) => {
      const total = calculateLineTotal(line.quantity, line.unitPrice, line.taxRate);
      return {
        id: `line-${idx}-${Date.now()}`,
        description: line.description,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        taxRate: line.taxRate,
        total,
      };
    });

    const totalAmount = computedLines.reduce((sum, l) => sum + l.total, 0);

    const newInvoice: Invoice = {
      id: `invoice-${Date.now()}`,
      ...invoiceData,
      lines: computedLines,
      totalAmount,
      status: "Impayé",
      remainingAmount: totalAmount,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const response = await api.post(INVOICES_ENDPOINT, newInvoice);
      return normalizeInvoice(response.data);
    } catch (error: any) {
      // Fallback: save locally
      const invoices = loadFromStorage();
      invoices.push(newInvoice);
      saveToStorage(invoices);
      return newInvoice;
    }
  }
);

export const updateInvoice = createAsyncThunk(
  "creance/updateInvoice",
  async ({ id, data }: { id: string; data: Partial<Invoice> }, { rejectWithValue }) => {
    try {
      const response = await api.put(`${INVOICES_ENDPOINT}${id}/`, data);
      return normalizeInvoice(response.data);
    } catch (error: any) {
      // Fallback: update locally
      const invoices = loadFromStorage();
      const index = invoices.findIndex(inv => inv.id === id);
      if (index !== -1) {
        invoices[index] = { ...invoices[index], ...data, updatedAt: new Date().toISOString() };
        saveToStorage(invoices);
        return invoices[index];
      }
      return rejectWithValue("Facture non trouvée");
    }
  }
);

export const payInvoice = createAsyncThunk(
  "creance/payInvoice",
  async (id: string, { rejectWithValue }) => {
    try {
      const response = await api.post(`${INVOICES_ENDPOINT}${id}/pay/`);
      return normalizeInvoice(response.data);
    } catch (error: any) {
      // Fallback: update locally
      const invoices = loadFromStorage();
      const index = invoices.findIndex(inv => inv.id === id);
      if (index !== -1) {
        invoices[index] = {
          ...invoices[index],
          status: "Payée",
          remainingAmount: 0,
          lastPaymentDate: new Date().toISOString().split("T")[0],
          updatedAt: new Date().toISOString(),
        };
        saveToStorage(invoices);
        return invoices[index];
      }
      return rejectWithValue("Facture non trouvée");
    }
  }
);

export const deleteInvoice = createAsyncThunk(
  "creance/deleteInvoice",
  async (id: string, { rejectWithValue }) => {
    try {
      await api.delete(`${INVOICES_ENDPOINT}${id}/`);
      return id;
    } catch (error: any) {
      // Fallback: delete locally
      const invoices = loadFromStorage();
      const filtered = invoices.filter(inv => inv.id !== id);
      saveToStorage(filtered);
      return id;
    }
  }
);

export const exportInvoices = createAsyncThunk(
  "creance/exportInvoices",
  async (invoices: Invoice[]) => {
    const exportData = invoices.map((inv) => ({
      référence: inv.reference,
      client: inv.clientName,
      date_emission: inv.issueDate,
      date_echeance: inv.dueDate,
      devise: inv.currency,
      montant_total: inv.totalAmount,
      paiement_par_tranche: inv.paymentByInstallment ? "Oui" : "Non",
      statut: inv.status,
      notes: inv.notes,
    }));

    const filename = `factures-${new Date().toISOString().split("T")[0]}.csv`;
    exportToCSV(exportData, filename);
  }
);

export const exportInvoiceToPdf = createAsyncThunk(
  "creance/exportInvoiceToPdf",
  async (invoice: Invoice) => {
    const { default: jsPDF } = await import("jspdf");

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Couleurs
    const primaryColor: [number, number, number] = [245, 158, 11]; // amber-500
    const darkBg: [number, number, number] = [31, 41, 55]; // gray-800
    const textColor: [number, number, number] = [243, 244, 246]; // gray-100
    const mutedColor: [number, number, number] = [156, 163, 175]; // gray-400

    const drawHeader = () => {
      // Barre supérieure couleur
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, pageWidth, 12, "F");

      // Titre
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(22);
      doc.setFont("helvetica", "bold");
      doc.text("COMPTAFLOW", 20, 9);

      // Sous-titre
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(107, 114, 128);
      doc.text("Gestion comptable simplifiée", 20, 15);

      // Trait de séparation
      doc.setDrawColor(...primaryColor);
      doc.setLineWidth(0.5);
      doc.line(20, 18, pageWidth - 20, 18);
    };

    const drawInvoiceInfo = () => {
      doc.setTextColor(...textColor);
      doc.setFontSize(16);
      doc.setFont("helvetica", "bold");
      doc.text(`FACTURE ${invoice.reference}`, 20, 28);

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");

      let y = 36;
      const labelX = 20;
      const valueX = 80;

      doc.setTextColor(...mutedColor);
      doc.text("Client :", labelX, y);
      doc.setTextColor(...textColor);
      doc.text(invoice.clientName, valueX, y);

      y += 6;
      doc.setTextColor(...mutedColor);
      doc.text("Date d'émission :", labelX, y);
      doc.setTextColor(...textColor);
      doc.text(formatDateSimple(invoice.issueDate), valueX, y);

      y += 6;
      doc.setTextColor(...mutedColor);
      doc.text("Date d'échéance :", labelX, y);
      doc.setTextColor(...textColor);
      doc.text(formatDateSimple(invoice.dueDate), valueX, y);

      y += 6;
      doc.setTextColor(...mutedColor);
      doc.text("Devise :", labelX, y);
      doc.setTextColor(...textColor);
      doc.text(invoice.currency, valueX, y);

      y += 6;
      doc.setTextColor(...mutedColor);
      doc.text("Statut :", labelX, y);
      doc.setTextColor(invoice.status === "Impayé" ? 239 : invoice.status === "Payée" ? 16 : 251, 68, 68);
      doc.setFont("helvetica", "bold");
      doc.text(invoice.status, valueX, y);

      if (invoice.notes) {
        y += 8;
        doc.setTextColor(...mutedColor);
        doc.setFont("helvetica", "normal");
        doc.text("Notes :", labelX, y);
        doc.setTextColor(...textColor);
        y += 5;
        const splitNotes = doc.splitTextToSize(invoice.notes, pageWidth - 40);
        doc.text(splitNotes, labelX, y);
      }
    };

    const drawLinesTable = () => {
      let y = invoice.notes ? 72 : 62;

      // En-tête du tableau
      doc.setFillColor(...darkBg);
      doc.setTextColor(243, 244, 246);
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");

      const cols = [
        { x: 20, w: 70, label: "Description" },
        { x: 90, w: 25, label: "Qté", align: "center" as const },
        { x: 115, w: 30, label: "Prix unit.", align: "right" as const },
        { x: 145, w: 20, label: "TVA %", align: "center" as const },
        { x: 165, w: 30, label: "Total", align: "right" as const },
      ];

      doc.rect(20, y - 4, pageWidth - 40, 8, "F");
      cols.forEach((col) => {
        doc.text(col.label, col.x, y, { align: col.align });
      });

      // Lignes
      y += 8;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);

      invoice.lines.forEach((line, i) => {
        if (i % 2 === 0) {
          doc.setFillColor(31, 41, 55); // Fond alterné
          doc.rect(20, y - 3, pageWidth - 40, 7, "F");
        }

        doc.setTextColor(...textColor);
        const desc = doc.splitTextToSize(line.description, 68);
        doc.text(desc[0], cols[0].x, y);
        doc.text(String(line.quantity), cols[1].x, y, { align: cols[1].align });
        doc.text(formatCurrencyPlain(line.unitPrice), cols[2].x, y, { align: cols[2].align });
        doc.text(`${line.taxRate}%`, cols[3].x, y, { align: cols[3].align });
        doc.text(formatCurrencyPlain(line.total), cols[4].x, y, { align: cols[4].align });

        y += 7;
      });

      // Total
      y += 3;
      doc.setFillColor(...primaryColor);
      doc.rect(20, y - 4, pageWidth - 40, 8, "F");
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("TOTAL", 135, y + 1);
      doc.text(formatCurrencyPlain(invoice.totalAmount), 165, y + 1, { align: "right" });

      // Infos paiement par tranche
      if (invoice.paymentByInstallment) {
        y += 10;
        doc.setTextColor(...mutedColor);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text("* Paiement par tranche activé", 20, y);
      }

      if (invoice.remainingAmount != null && invoice.remainingAmount > 0) {
        y += 5;
        doc.setTextColor(251, 146, 60);
        doc.text(`Reste à payer : ${formatCurrencyPlain(invoice.remainingAmount)}`, 20, y);
      }
    };

    const drawFooter = () => {
      const pageHeight = doc.internal.pageSize.getHeight();

      doc.setDrawColor(...mutedColor);
      doc.setLineWidth(0.3);
      doc.line(20, pageHeight - 20, pageWidth - 20, pageHeight - 20);

      doc.setTextColor(...mutedColor);
      doc.setFontSize(7);
      doc.setFont("helvetica", "normal");
      doc.text("ComptaFlow - Document généré automatiquement", 20, pageHeight - 14);
      doc.text(`Réf: ${invoice.reference} | ${new Date().toLocaleDateString("fr-FR")}`, 20, pageHeight - 8);
    };

    drawHeader();
    drawInvoiceInfo();
    drawLinesTable();
    drawFooter();

    doc.save(`facture-${invoice.reference}.pdf`);
  }
);

// Helper pour formater les dates sans Intl (compatible jsPDF)
function formatDateSimple(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("fr-FR");
}

// Helper pour formater les montants sans symbole monétaire (pour jsPDF)
function formatCurrencyPlain(amount: number): string {
  return `${amount.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} Ar`;
}
