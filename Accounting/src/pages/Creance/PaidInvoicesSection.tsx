import React, { useMemo, useState } from 'react';
import { FileDown } from 'lucide-react';
import Table, { TableColumn } from '../../components/UI/Table';
import Button from '../../components/UI/Button';
import { Invoice } from '../../types/accounting';
import { formatCurrency, formatDate } from '../../utils/calculations';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { selectPaidInvoices } from './redux/invoiceSlice';
import { exportInvoiceToPdf } from './redux/invoiceAsyncThunk';

const PaidInvoicesSection: React.FC = () => {
  const dispatch = useAppDispatch();
  const paidInvoices = useAppSelector(selectPaidInvoices);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const totalPages = Math.max(1, Math.ceil(paidInvoices.length / ITEMS_PER_PAGE));
  const activePage = Math.min(currentPage, totalPages);
  const paginatedInvoices = useMemo(() => {
    const start = (activePage - 1) * ITEMS_PER_PAGE;
    return paidInvoices.slice(start, start + ITEMS_PER_PAGE);
  }, [paidInvoices, activePage]);

  const columns: TableColumn<Invoice>[] = [
    {
      key: 'reference',
      label: 'Référence',
      sortable: true,
      className: 'font-mono',
      render: (value) => <span className="text-amber-400 font-mono">{value}</span>,
    },
    {
      key: 'issueDate',
      label: 'Date émission',
      sortable: true,
      render: (value) => <span className="text-gray-300">{formatDate(value)}</span>,
    },
    {
      key: 'dueDate',
      label: 'Date échéance',
      sortable: true,
      render: (value) => <span className="text-gray-300">{formatDate(value)}</span>,
    },
    {
      key: 'currency',
      label: 'Devise',
      render: (value) => <span className="text-gray-400">{value}</span>,
    },
    {
      key: 'notes',
      label: 'Notes',
      render: (value) => (
        <span className="text-gray-400 text-xs max-w-[200px] block truncate" title={value || ''}>
          {value || '-'}
        </span>
      ),
    },
    {
      key: 'remainingAmount',
      label: 'Reste à payer',
      sortable: true,
      className: 'text-right font-mono',
      render: (value) => (
        <span className={value && value > 0 ? 'text-orange-400 font-semibold' : 'text-emerald-400'}>
          {value && value > 0 ? formatCurrency(value) : '0 Ar'}
        </span>
      ),
    },
    {
      key: 'lastPaymentDate',
      label: 'Dernier paiement',
      render: (value) => (
        <span className="text-gray-300">{value ? formatDate(value) : '-'}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div className="flex space-x-2">
          <button
            onClick={() => dispatch(exportInvoiceToPdf(row))}
            className="text-blue-400 hover:text-blue-300 transition-colors"
            title="Export PDF"
          >
            <FileDown size={16} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-gray-400 mt-1">
            {paidInvoices.length} facture{paidInvoices.length !== 1 ? 's' : ''} payée{paidInvoices.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Total payé</h3>
          <p className="text-2xl font-bold text-emerald-400 mt-2">
            {formatCurrency(paidInvoices.reduce((s, i) => s + i.totalAmount, 0))}
          </p>
        </div>
        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Reste à payer</h3>
          <p className="text-2xl font-bold text-orange-400 mt-2">
            {formatCurrency(paidInvoices.reduce((s, i) => s + (i.remainingAmount || 0), 0))}
          </p>
        </div>
        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Paiement par tranche</h3>
          <p className="text-2xl font-bold text-amber-400 mt-2">
            {paidInvoices.filter(i => i.paymentByInstallment).length}
          </p>
        </div>
      </div>

      {/* Paid Invoices Table */}
      <div>
        <Table
          data={paginatedInvoices}
          columns={columns}
          searchPlaceholder="Rechercher..."
          itemsPerPage={ITEMS_PER_PAGE}
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between card px-6 py-4 space-y-4 sm:space-y-0 mt-4">
            <div className="text-sm text-gray-400">
              Affichage de <span className="font-semibold text-gray-200">{Math.min(paidInvoices.length, (activePage - 1) * ITEMS_PER_PAGE + 1)}</span> à{' '}
              <span className="font-semibold text-gray-200">{Math.min(paidInvoices.length, activePage * ITEMS_PER_PAGE)}</span> sur{' '}
              <span className="font-semibold text-gray-200">{paidInvoices.length}</span> résultat{paidInvoices.length !== 1 ? 's' : ''}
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
    </div>
  );
};

export default PaidInvoicesSection;
