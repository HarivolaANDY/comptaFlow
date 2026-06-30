import React, { useEffect, useState, useMemo } from 'react';
import { Plus, ArrowUpFromLine, Trash2, DollarSign, Edit2, Save, X, FileDown } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-toastify';
import Table, { TableColumn } from '../../components/UI/Table';
import Modal from '../../components/UI/Modal';
import Button from '../../components/UI/Button';
import { Invoice } from '../../types/accounting';
import { formatCurrency, formatDate, calculateLineTotal } from '../../utils/calculations';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import {
  setShowInvoiceModal,
  setEditingInvoice,
  setInvoiceFilters,
  selectFilteredInvoices,
} from './redux/invoiceSlice';
import {
  fetchInvoices,
  createInvoice,
  updateInvoice,
  payInvoice,
  exportInvoices,
  exportInvoiceToPdf,
} from './redux/invoiceAsyncThunk';
import { fetchClients } from './redux/clientAsyncThunk';

const invoiceSchema = z.object({
  reference: z.string().min(1, 'La référence est requise'),
  clientId: z.string().min(1, 'Le client est requis'),
  issueDate: z.string().min(1, "La date d'émission est requise"),
  dueDate: z.string().min(1, "La date d'échéance est requise"),
  currency: z.string().default('MGA'),
  notes: z.string().optional().default(''),
  paymentByInstallment: z.enum(['Oui', 'Non']).default('Non'),
});

type InvoiceFormData = z.infer<typeof invoiceSchema>;

interface InvoiceLineInput {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

// Inline editing row state
interface EditingRow {
  id: string;
  original: Invoice;
  current: Partial<Invoice>;
}

const InvoicesSection: React.FC = () => {
  const dispatch = useAppDispatch();
  const { invoices, showModal, editingInvoice, filters, loading } = useAppSelector(state => state.invoices);
  const { clients } = useAppSelector(state => state.clients);
  const filteredInvoices = useAppSelector(selectFilteredInvoices);

  // Form state (react-hook-form for header fields, useState for dynamic lines)
  const {
    register,
    handleSubmit: handleFormSubmit,
    reset,
    formState: { errors: formErrors },
  } = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      currency: 'MGA',
      notes: '',
      paymentByInstallment: 'Non',
    },
  });

  const [formLines, setFormLines] = useState<InvoiceLineInput[]>([
    { description: '', quantity: 1, unitPrice: 0, taxRate: 0 },
  ]);
  const [linesError, setLinesError] = useState('');

  // Inline editing
  const [editingRow, setEditingRow] = useState<EditingRow | null>(null);

  // Payment confirmation
  const [paymentConfirmId, setPaymentConfirmId] = useState<string | null>(null);

  // Local pagination
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    dispatch(fetchInvoices());
    dispatch(fetchClients());
  }, [dispatch]);

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filters]);

  // Reset form when modal opens
  useEffect(() => {
    if (showModal && !editingInvoice) {
      reset();
      setFormLines([{ description: '', quantity: 1, unitPrice: 0, taxRate: 0 }]);
      setLinesError('');
    }
  }, [showModal, editingInvoice, reset]);

  const invoiceTotal = useMemo(() => {
    return formLines.reduce((sum, line) => sum + calculateLineTotal(line.quantity, line.unitPrice, line.taxRate), 0);
  }, [formLines]);

  const addLine = () => {
    setFormLines([...formLines, { description: '', quantity: 1, unitPrice: 0, taxRate: 0 }]);
  };

  const removeLine = (index: number) => {
    if (formLines.length > 1) {
      setFormLines(formLines.filter((_, i) => i !== index));
    }
  };

  const updateLine = (index: number, field: keyof InvoiceLineInput, value: string) => {
    const newLines = [...formLines];
    (newLines[index] as any)[field] = field === 'description' ? value : Number(value) || 0;
    setFormLines(newLines);
  };

  const onSubmit = (data: InvoiceFormData) => {
    // Validate lines manually
    if (formLines.some(l => !l.description)) {
      setLinesError('Toutes les lignes doivent avoir une description');
      return;
    }
    if (formLines.some(l => l.quantity <= 0)) {
      setLinesError('Les quantités doivent être supérieures à 0');
      return;
    }
    setLinesError('');

    // Resolve client name
    const client = clients.find(c => c.id === data.clientId);

    dispatch(createInvoice({
      reference: data.reference,
      clientId: data.clientId,
      clientName: client?.partnerName || '',
      issueDate: data.issueDate,
      dueDate: data.dueDate,
      currency: data.currency,
      notes: data.notes || '',
      paymentByInstallment: data.paymentByInstallment === 'Oui',
      lines: formLines,
    }))
      .unwrap()
      .then(() => {
        toast.success('Facture créée avec succès');
        dispatch(setShowInvoiceModal(false));
      })
      .catch((err) => {
        toast.error(err || 'Erreur lors de la création de la facture');
      });
  };

  const handlePay = (id: string) => {
    dispatch(payInvoice(id))
      .unwrap()
      .then(() => {
        toast.success('Facture marquée comme payée');
        setPaymentConfirmId(null);
      })
      .catch((err) => {
        toast.error(err || 'Erreur lors du paiement');
        setPaymentConfirmId(null);
      });
  };

  const handleExport = () => {
    dispatch(exportInvoices(filteredInvoices));
  };

  // Inline editing helpers
  const startEditing = (invoice: Invoice) => {
    setEditingRow({
      id: invoice.id,
      original: invoice,
      current: { ...invoice },
    });
  };

  const cancelEditing = () => {
    setEditingRow(null);
  };

  const updateEditingField = (field: keyof Invoice, value: any) => {
    if (!editingRow) return;
    setEditingRow(prev => ({
      ...prev!,
      current: { ...prev!.current, [field]: value },
    }));
  };

  const saveEditing = () => {
    if (!editingRow) return;
    const changedFields: Partial<Invoice> = {};
    const keys = Object.keys(editingRow.current) as (keyof Invoice)[];
    keys.forEach(key => {
      if (String(editingRow.current[key]) !== String(editingRow.original[key])) {
        (changedFields as any)[key] = editingRow.current[key];
      }
    });
    if (Object.keys(changedFields).length > 0) {
      dispatch(updateInvoice({ id: editingRow.id, data: changedFields }))
        .unwrap()
        .then(() => {
          toast.success('Facture modifiée avec succès');
        })
        .catch((err) => {
          toast.error(err || 'Erreur lors de la modification de la facture');
        });
    }
    setEditingRow(null);
  };

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / ITEMS_PER_PAGE));
  const activePage = Math.min(currentPage, totalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (activePage - 1) * ITEMS_PER_PAGE;
    return filteredInvoices.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredInvoices, activePage]);

  const columns: TableColumn<Invoice>[] = [
    {
      key: 'reference',
      label: 'Référence',
      sortable: true,
      className: 'font-mono',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.reference || ''}
              onChange={(e) => updateEditingField('reference', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-amber-400 font-mono">{value}</span>;
      },
    },
    {
      key: 'clientName',
      label: 'Client',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <select
              value={editingRow.current.clientId || ''}
              onChange={(e) => {
                const client = clients.find(c => c.id === e.target.value);
                updateEditingField('clientId', e.target.value);
                updateEditingField('clientName', client?.partnerName || '');
              }}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            >
              {clients.map(c => (
                <option key={c.id} value={c.id} className="text-gray-900">{c.partnerName}</option>
              ))}
            </select>
          );
        }
        return <span className="text-gray-200">{value}</span>;
      },
    },
    {
      key: 'issueDate',
      label: 'Date émission',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="date"
              value={editingRow.current.issueDate || ''}
              onChange={(e) => updateEditingField('issueDate', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-300">{formatDate(value)}</span>;
      },
    },
    {
      key: 'dueDate',
      label: 'Date échéance',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="date"
              value={editingRow.current.dueDate || ''}
              onChange={(e) => updateEditingField('dueDate', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-300">{formatDate(value)}</span>;
      },
    },
    {
      key: 'currency',
      label: 'Devise',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.currency || 'MGA'}
              onChange={(e) => updateEditingField('currency', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-400">{value}</span>;
      },
    },
    {
      key: 'totalAmount',
      label: 'Montant total',
      sortable: true,
      className: 'text-right font-mono',
      render: (value) => <span className="text-gray-200">{formatCurrency(value)}</span>,
    },
    {
      key: 'paymentByInstallment',
      label: 'Paiement tranche',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <select
              value={editingRow.current.paymentByInstallment ? 'Oui' : 'Non'}
              onChange={(e) => updateEditingField('paymentByInstallment', e.target.value === 'Oui')}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            >
              <option value="Non" className="text-gray-900">Non</option>
              <option value="Oui" className="text-gray-900">Oui</option>
            </select>
          );
        }
        return (
          <span className={`px-2 py-1 rounded text-xs font-medium ${
            value
              ? 'bg-orange-900 bg-opacity-50 text-orange-300 border border-orange-700'
              : 'bg-gray-700 text-gray-400 border border-gray-600'
          }`}>
            {value ? 'Oui' : 'Non'}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'Statut',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <select
              value={editingRow.current.status || 'Impayé'}
              onChange={(e) => updateEditingField('status', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            >
              <option value="Impayé" className="text-gray-900">Impayé</option>
              <option value="Payée" className="text-gray-900">Payée</option>
              <option value="Partiellement payée" className="text-gray-900">Partiellement payée</option>
            </select>
          );
        }
        const statusStyles: Record<string, string> = {
          'Impayé': 'bg-red-900 bg-opacity-50 text-red-300 border border-red-700',
          'Payée': 'bg-emerald-900 bg-opacity-50 text-emerald-300 border border-emerald-700',
          'Partiellement payée': 'bg-orange-900 bg-opacity-50 text-orange-300 border border-orange-700',
        };
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusStyles[value as string] || 'bg-gray-700 text-gray-400'}`}>
            {value}
          </span>
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => {
        if (editingRow?.id === row.id) {
          return (
            <div className="flex space-x-2">
              <button
                onClick={saveEditing}
                className="text-emerald-400 hover:text-emerald-300 transition-colors"
                title="Enregistrer"
              >
                <Save size={16} />
              </button>
              <button
                onClick={cancelEditing}
                className="text-red-400 hover:text-red-300 transition-colors"
                title="Annuler"
              >
                <X size={16} />
              </button>
            </div>
          );
        }
        return (
          <div className="flex space-x-2">
            <button
              onClick={() => startEditing(row)}
              className="text-amber-400 hover:text-amber-300 transition-colors"
              title="Modifier"
            >
              <Edit2 size={16} />
            </button>
            <button
              onClick={() => dispatch(exportInvoiceToPdf(row))}
              className="text-blue-400 hover:text-blue-300 transition-colors"
              title="Export PDF"
            >
              <FileDown size={16} />
            </button>
            {row.status === 'Impayé' && (
              <button
                onClick={() => setPaymentConfirmId(row.id)}
                className="text-emerald-400 hover:text-emerald-300 transition-colors"
                title="Payer"
              >
                <DollarSign size={16} />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-gray-400 mt-1">
            {filteredInvoices.length} facture{filteredInvoices.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center space-x-3 mt-4 sm:mt-0">
          <Button variant="secondary" onClick={handleExport}>
            <ArrowUpFromLine size={16} className="mr-2" />
            Exporter
          </Button>
          <Button onClick={() => {
            dispatch(setEditingInvoice(null));
            dispatch(setShowInvoiceModal(true));
          }}>
            <Plus size={16} className="mr-2" />
            Nouvelle facture
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Client</label>
            <select
              value={filters.clientId}
              onChange={(e) => dispatch(setInvoiceFilters({ clientId: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
            >
              <option value="" className="text-gray-900">Tous les clients</option>
              {clients.map(c => (
                <option key={c.id} value={c.id} className="text-gray-900">{c.partnerName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Statut</label>
            <select
              value={filters.status}
              onChange={(e) => dispatch(setInvoiceFilters({ status: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
            >
              <option value="" className="text-gray-900">Tous les statuts</option>
              <option value="Impayé" className="text-gray-900">Impayé</option>
              <option value="Payée" className="text-gray-900">Payée</option>
              <option value="Partiellement payée" className="text-gray-900">Partiellement payée</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Du</label>
            <input
              type="date"
              value={filters.dateStart}
              onChange={(e) => dispatch(setInvoiceFilters({ dateStart: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Au</label>
            <input
              type="date"
              value={filters.dateEnd}
              onChange={(e) => dispatch(setInvoiceFilters({ dateEnd: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div>
        <Table
          data={paginatedInvoices}
          columns={columns}
          searchPlaceholder="Rechercher une facture..."
          itemsPerPage={ITEMS_PER_PAGE}
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between card px-6 py-4 space-y-4 sm:space-y-0 mt-4">
            <div className="text-sm text-gray-400">
              Affichage de <span className="font-semibold text-gray-200">{Math.min(filteredInvoices.length, (activePage - 1) * ITEMS_PER_PAGE + 1)}</span> à{' '}
              <span className="font-semibold text-gray-200">{Math.min(filteredInvoices.length, activePage * ITEMS_PER_PAGE)}</span> sur{' '}
              <span className="font-semibold text-gray-200">{filteredInvoices.length}</span> résultat{filteredInvoices.length !== 1 ? 's' : ''}
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={activePage === 1}
                className={activePage === 1 ? 'opacity-50 cursor-not-allowed' : ''}
              >
                Précédent
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    page === activePage
                      ? 'bg-amber-500 text-gray-900 shadow-md font-semibold'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600 hover:text-white'
                  }`}
                >
                  {page}
                </button>
              ))}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={activePage === totalPages}
                className={activePage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}
              >
                Suivant
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Invoice Summary */}
      <div className="card p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-sm text-gray-400">Total impayé</p>
            <p className="text-2xl font-bold text-red-400">
              {formatCurrency(filteredInvoices.filter(i => i.status === 'Impayé').reduce((s, i) => s + i.totalAmount, 0))}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Total payé</p>
            <p className="text-2xl font-bold text-emerald-400">
              {formatCurrency(filteredInvoices.filter(i => i.status === 'Payée').reduce((s, i) => s + i.totalAmount, 0))}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Total général</p>
            <p className="text-2xl font-bold text-amber-400">
              {formatCurrency(filteredInvoices.reduce((s, i) => s + i.totalAmount, 0))}
            </p>
          </div>
        </div>
      </div>

      {/* Payment Confirmation Modal */}
      <Modal
        isOpen={paymentConfirmId !== null}
        onClose={() => setPaymentConfirmId(null)}
        title="Confirmation de paiement"
        size="sm"
      >
        <div className="space-y-6">
          <div className="text-center">
            <DollarSign size={48} className="mx-auto text-emerald-400 mb-4" />
            <p className="text-lg text-gray-100 font-medium">
              Payer la facture ?
            </p>
            <p className="text-gray-400 mt-2">
              Cette action marquera la facture comme payée et la déplacera vers "Factures payées".
            </p>
          </div>
          <div className="flex justify-center space-x-4">
            <Button variant="secondary" onClick={() => setPaymentConfirmId(null)}>
              Non
            </Button>
            <Button variant="success" onClick={() => paymentConfirmId && handlePay(paymentConfirmId)}>
              Oui, payer
            </Button>
          </div>
        </div>
      </Modal>

      {/* New Invoice Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          dispatch(setShowInvoiceModal(false));
          dispatch(setEditingInvoice(null));
        }}
        title="Nouvelle facture"
        size="xl"
      >
        <form onSubmit={handleFormSubmit(onSubmit)} className="space-y-6">
          {/* Invoice Header */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Référence *</label>
              <input
                {...register('reference')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="Ex: FAC-001"
              />
              {formErrors.reference && <p className="text-red-400 text-sm mt-1">{formErrors.reference.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Client *</label>
              <select
                {...register('clientId')}
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              >
                <option value="" className="text-gray-900">Sélectionner un client</option>
                {clients
                  .filter(c => c.status === 'Actif')
                  .map(c => (
                    <option key={c.id} value={c.id} className="text-gray-900">{c.partnerName}</option>
                  ))
                }
              </select>
              {formErrors.clientId && <p className="text-red-400 text-sm mt-1">{formErrors.clientId.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Devise</label>
              <input
                {...register('currency')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="MGA"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Date d'émission *</label>
              <input
                {...register('issueDate')}
                type="date"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              />
              {formErrors.issueDate && <p className="text-red-400 text-sm mt-1">{formErrors.issueDate.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Date d'échéance *</label>
              <input
                {...register('dueDate')}
                type="date"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              />
              {formErrors.dueDate && <p className="text-red-400 text-sm mt-1">{formErrors.dueDate.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Paiement par tranche</label>
              <select
                {...register('paymentByInstallment')}
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              >
                <option value="Non" className="text-gray-900">Non</option>
                <option value="Oui" className="text-gray-900">Oui</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Notes</label>
            <textarea
              {...register('notes')}
              className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              rows={2}
              placeholder="Notes optionnelles..."
            />
          </div>

          {/* Invoice Lines */}
          <div className="border-t border-gray-700 pt-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-medium text-gray-200">Lignes de facture</h4>
              <Button type="button" variant="secondary" size="sm" onClick={addLine}>
                <Plus size={16} className="mr-2" />
                Ajouter une ligne
              </Button>
            </div>

            {linesError && (
              <p className="text-red-400 text-sm mb-3">{linesError}</p>
            )}

            <div className="space-y-3">
              {formLines.map((line, index) => (
                <div key={index} className="border border-gray-600 rounded-lg p-4 bg-gray-800">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-gray-300">Ligne {index + 1}</span>
                    {formLines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        className="text-red-400 hover:text-red-300 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-4">
                      <label className="block text-xs font-medium text-gray-400 mb-1">Description *</label>
                      <input
                        type="text"
                        value={line.description}
                        onChange={(e) => updateLine(index, 'description', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
                        placeholder="Description de la ligne"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Quantité</label>
                      <input
                        type="number"
                        min="1"
                        value={line.quantity || ''}
                        onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
                        placeholder="1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Prix unitaire</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice || ''}
                        onChange={(e) => updateLine(index, 'unitPrice', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
                        placeholder="0.00"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Taux taxe (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.1"
                        value={line.taxRate || ''}
                        onChange={(e) => updateLine(index, 'taxRate', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500 text-sm"
                        placeholder="20"
                      />
                    </div>
                    <div className="flex items-end">
                      <div className="w-full">
                        <label className="block text-xs font-medium text-gray-400 mb-1">Total ligne</label>
                        <div className="px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-amber-400 font-mono text-sm">
                          {formatCurrency(calculateLineTotal(line.quantity, line.unitPrice, line.taxRate))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Invoice Total */}
            <div className="flex justify-end mt-4 p-4 bg-gray-700 rounded-lg">
              <div className="text-right">
                <p className="text-sm text-gray-400">Montant total</p>
                <p className="text-2xl font-bold text-amber-400">{formatCurrency(invoiceTotal)}</p>
              </div>
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-700">
            <Button variant="secondary" onClick={() => {
              dispatch(setShowInvoiceModal(false));
              dispatch(setEditingInvoice(null));
            }}>
              Annuler
            </Button>
            <Button type="submit">
              Enregistrer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default InvoicesSection;
