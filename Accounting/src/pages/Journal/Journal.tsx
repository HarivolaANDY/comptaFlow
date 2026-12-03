import React, { useEffect } from 'react';
import { Plus, Filter, ArrowUpFromLine, ArrowDownToLine, ScanLine } from 'lucide-react';
import Papa from 'papaparse';
import ScanDocumentModal from '../../components/Modals/ScanDocumentModal';
import Button from '../../components/UI/Button';
import Modal from '../../components/UI/Modal';
import DateRangePicker from '../../components/UI/DateRangePicker';
import ErrorBanner from '../../components/UI/ErrorBanner';
import EntryForm from '../../components/Forms/EntryForm';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import api from '../../api';
import axios from 'axios';
import { AccountPayload, EntryPayload, JournalEntry } from '../../types/accounting';
import {
  setShowModal,
  setShowFilters,
  setEditingEntry,
  setDateRange,
  selectFilteredEntries,
  selectTotals,
  addImportedEntries
} from './redux/journalSlice';
import {
  fetchEntries,
  createEntry,
  updateEntry,
  exportEntries,
  normalizeApiEntry,
} from './redux/journalAsyncThunk';
import { fetchAccounts, createAccount } from '../PCG/redux/pcgAsyncThunk';
import { formatCurrency, formatDate } from '../../utils/calculations';
import { selectDataError } from '../../store';

// Message d'échec d'import : la cause utile d'abord, le détail technique axios en dernier.
const IMPORT_FAILED = "Erreur lors de l'importation";
const importFailureMessage = (error: unknown): string => {
  if (!axios.isAxiosError(error)) {
    const message = error instanceof Error && error.message;
    return `${IMPORT_FAILED} : ${message || 'erreur inconnue'}`;
  }
  const data = error.response?.data;
  const body = (data && typeof data === 'object' ? data : {}) as {
    warnings?: string[];
    detail?: string;
    message?: string;
  };
  const detail = body.detail || body.message || error.message;
  const warnings = body.warnings?.join('\n');
  return warnings
    ? `Avertissements :\n${warnings}\n\nDétail technique : ${detail}`
    : `${IMPORT_FAILED} : ${detail}`;
};

const Journal: React.FC = () => {
  const dispatch = useAppDispatch();
  const {
    showModal,
    showFilters,
    editingEntry,
    dateRange,
    loading
  } = useAppSelector(state => state.journal);

  const { accounts } = useAppSelector(state => state.pcg);
  const error = useAppSelector(selectDataError);
  const filteredEntries = useAppSelector(selectFilteredEntries);
  const totals = useAppSelector(selectTotals);

  const [showScanModal, setShowScanModal] = React.useState(false);

  useEffect(() => {
    dispatch(fetchEntries());
    dispatch(fetchAccounts());
  }, [dispatch]);

  const [currentPage, setCurrentPage] = React.useState(1);
  const ITEMS_PER_PAGE = 5;

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / ITEMS_PER_PAGE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedEntries = React.useMemo(() => {
    const startIndex = (activePage - 1) * ITEMS_PER_PAGE;
    return filteredEntries.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredEntries, activePage]);

  const groupedEntries = React.useMemo(() => {
    const groups: { date: string; entries: JournalEntry[] }[] = [];
    paginatedEntries.forEach(entry => {
      const existingGroup = groups.find(g => g.date === entry.date);
      if (existingGroup) {
        existingGroup.entries.push(entry);
      } else {
        groups.push({ date: entry.date, entries: [entry] });
      }
    });
    return groups;
  }, [paginatedEntries]);

  const handleAdd = () => {
    dispatch(setEditingEntry(null));
    dispatch(setShowModal(true));
  };

  const handleEdit = (entry: JournalEntry) => {
    dispatch(setEditingEntry(entry));
    dispatch(setShowModal(true));
  };

  const handleSubmit = (formData: EntryPayload) => {
    if (editingEntry) {
      dispatch(updateEntry({ id: editingEntry.id, data: formData }));
    } else {
      dispatch(createEntry(formData));
    }
    dispatch(setShowModal(false));
    dispatch(setEditingEntry(null));
  };

  const handleAccountCreate = (accountData: AccountPayload) => {
    dispatch(createAccount(accountData));
  };

  const handleExport = () => {
    dispatch(exportEntries({ entries: filteredEntries, dateRange }));
  };

  // Import des écritures au format CSV — envoi direct au backend
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      alert("Le fichier doit être au format CSV (.csv).");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const csvText = e.target?.result as string;
        const result = Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          delimiter: ';',
        });

        if (result.errors && result.errors.length > 0) {
          console.warn("CSV parse warnings/errors:", result.errors);
        }

        const parsed = result.data;

        if (!Array.isArray(parsed) || parsed.length === 0) {
          alert("Le fichier CSV est vide ou invalide.");
          return;
        }

        const res = await api.post('/entries/import-json/', parsed);
        const data = res.data;

        if (data.warnings?.length) {
          alert(
            `Import partiel : ${data.created} écriture(s) importée(s).\n\nAvertissements :\n${data.warnings.join('\n')}`
          );
        } else {
          alert(`${data.created} écriture(s) importée(s) avec succès.`);
        }

        if (data.entries && Array.isArray(data.entries)) {
          const normalized = data.entries.map(normalizeApiEntry);
          dispatch(addImportedEntries(normalized));
        }

      } catch (err) {
        console.error("Import error:", err);
        alert(importFailureMessage(err));
      }
    };

    reader.readAsText(file);
    event.target.value = '';
  };

  // Import depuis un scan PDF/image via IA
  const handleScanConfirm = async (csvLines: unknown[]) => {
    try {
      const res = await api.post('/entries/import-json/', csvLines);
      const data = res.data;

      if (data.warnings?.length) {
        alert(
          `Import partiel : ${data.created} écriture(s) importée(s).\n\nAvertissements :\n${data.warnings.join('\n')}`
        );
      } else {
        alert(`${data.created} écriture(s) importée(s) avec succès.`);
      }

      if (data.entries && Array.isArray(data.entries)) {
        const normalized = data.entries.map(normalizeApiEntry);
        dispatch(addImportedEntries(normalized));
      }
    } catch (err) {
      console.error("Erreur import scan:", err);
      alert(importFailureMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <ErrorBanner
        message={error}
        onRetry={() => {
          dispatch(fetchEntries());
          dispatch(fetchAccounts());
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-100">Journal Général</h1>
          <p className="text-gray-400 mt-1">
            {filteredEntries.length} écriture{filteredEntries.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center space-x-3 mt-4 sm:mt-0">
          <Button variant="secondary" onClick={() => dispatch(setShowFilters(!showFilters))}>
            <Filter size={16} className="mr-2" />
            Filtres
          </Button>

          <label className="cursor-pointer">
            <input
              type="file"
              accept=".csv"
              onChange={handleImport}
              className="hidden"
            />
            <div className="btn-secondary flex items-center text-sm">
              <ArrowDownToLine size={16} className="mr-2" />
              Importer CSV
            </div>
          </label>

          <Button variant="secondary" onClick={handleExport}>
            <ArrowUpFromLine size={16} className="mr-2" />
            Exporter CSV
          </Button>

          <Button variant="secondary" onClick={() => setShowScanModal(true)}>
            <ScanLine size={16} className="mr-2" />
            Scanner
          </Button>

          <Button onClick={handleAdd}>
            <Plus size={16} className="mr-2" />
            Nouvelle écriture
          </Button>
        </div>
      </div>

      {showFilters && (
        <div className="card p-6">
          <DateRangePicker
            value={dateRange}
            onChange={(range) => {
              dispatch(setDateRange(range));
              setCurrentPage(1);
            }}
            label="Filtrer par période"
          />
        </div>
      )}

      <div className="space-y-6">
        {groupedEntries.map(({ date, entries: dateEntries }) => (
          <div key={date} className="card overflow-hidden">
            <div className="bg-amber-500 bg-opacity-10 border-b border-amber-500 border-opacity-20 px-6 py-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-amber-400">
                  {formatDate(date)}
                </h3>
                <span className="text-sm text-amber-300">
                  {dateEntries.length} écriture{dateEntries.length !== 1 ? 's' : ''}
                </span>
              </div>
              {dateEntries[0]?.nature && (
                <p className="text-amber-200 text-sm mt-1 italic">
                  {dateEntries[0].nature}
                </p>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="table-header">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Réf.</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase">N° Écriture</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Libellé</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Compte</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase">Débit</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase">Crédit</th>
                    <th className="px-4 py-3 text-center text-xs font-medium uppercase">Actions</th>
                  </tr>
                </thead>
                {dateEntries.map(entry => (
                  <tbody key={entry.id} className="group border-b border-gray-700 last:border-b-0">
                    {entry.lines.map((line, lineIndex) => (
                      <tr key={`${entry.id}-${lineIndex}`} className="bg-gray-800 group-hover:bg-gray-700/30 transition-colors">
                        {lineIndex === 0 && (
                          <>
                            <td rowSpan={entry.lines.length} className="px-4 py-3 text-sm text-gray-300 border-r border-gray-700 border-b border-gray-700/50 group-last:border-b-0 bg-gray-800/40 group-hover:bg-gray-700/20 transition-colors">
                              {entry.reference || '-'}
                            </td>
                            <td rowSpan={entry.lines.length} className="px-4 py-3 text-sm font-mono text-gray-300 border-r border-gray-700 border-b border-gray-700/50 group-last:border-b-0 bg-gray-800/40 group-hover:bg-gray-700/20 transition-colors">
                              {entry.numeroEcriture}
                            </td>
                            <td rowSpan={entry.lines.length} className="px-4 py-3 text-sm text-gray-300 border-r border-gray-700 border-b border-gray-700/50 group-last:border-b-0 bg-gray-800/40 group-hover:bg-gray-700/20 transition-colors">
                              {entry.libelle}
                            </td>
                          </>
                        )}
                        <td className={`px-4 py-3 text-sm transition-colors ${lineIndex === entry.lines.length - 1 ? 'border-b border-gray-700/50 group-last:border-b-0' : ''}`}>
                          <div className="font-mono text-amber-400">{line.accountNumber}</div>
                          <div className="text-gray-400 text-xs">{line.accountName}</div>
                        </td>
                        <td className={`px-4 py-3 text-sm text-right font-mono text-gray-300 transition-colors ${lineIndex === entry.lines.length - 1 ? 'border-b border-gray-700/50 group-last:border-b-0' : ''}`}>
                          {line.debit ? formatCurrency(line.debit) : '-'}
                        </td>
                        <td className={`px-4 py-3 text-sm text-right font-mono text-gray-300 transition-colors ${lineIndex === entry.lines.length - 1 ? 'border-b border-gray-700/50 group-last:border-b-0' : ''}`}>
                          {line.credit ? formatCurrency(line.credit) : '-'}
                        </td>
                        {lineIndex === 0 && (
                          <td rowSpan={entry.lines.length} className="px-4 py-3 text-center border-l border-gray-700 border-b border-gray-700/50 group-last:border-b-0 bg-gray-800/40 group-hover:bg-gray-700/20 transition-colors">
                            <button
                              onClick={() => handleEdit(entry)}
                              className="text-amber-400 hover:text-amber-300 text-sm transition-colors"
                            >
                              Modifier
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Controls de Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between card px-6 py-4 space-y-4 sm:space-y-0 mt-6">
          <div className="text-sm text-gray-400">
            Affichage de <span className="font-semibold text-gray-200">{Math.min(filteredEntries.length, (activePage - 1) * ITEMS_PER_PAGE + 1)}</span> à{' '}
            <span className="font-semibold text-gray-200">{Math.min(filteredEntries.length, activePage * ITEMS_PER_PAGE)}</span> sur{' '}
            <span className="font-semibold text-gray-200">{filteredEntries.length}</span> écriture{filteredEntries.length !== 1 ? 's' : ''}
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
              disabled={activePage === 1}
              className={`${activePage === 1 ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Précédent
            </Button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${page === activePage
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
              className={`${activePage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              Suivant
            </Button>
          </div>
        </div>
      )}

      {/* Totals Footer */}
      <div className="card p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-sm text-gray-400">Total Débit</p>
            <p className="text-2xl font-bold text-emerald-400">
              {formatCurrency(totals.totalDebit)}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Total Crédit</p>
            <p className="text-2xl font-bold text-orange-400">
              {formatCurrency(totals.totalCredit)}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-400">Solde</p>
            <p className={`text-2xl font-bold ${Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
              ? 'text-emerald-400'
              : 'text-red-400'
              }`}>
              {Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
                ? 'Équilibré ✓'
                : formatCurrency(Math.abs(totals.totalDebit - totals.totalCredit))
              }
            </p>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => {
          dispatch(setShowModal(false));
          dispatch(setEditingEntry(null));
        }}
        title={editingEntry ? 'Modifier l\'écriture' : 'Nouvelle écriture'}
        size="xl"
      >
        <EntryForm
          accounts={accounts}
          entry={editingEntry || undefined}
          onSubmit={handleSubmit}
          onAccountCreate={handleAccountCreate}
          onCancel={() => {
            dispatch(setShowModal(false));
            dispatch(setEditingEntry(null));
          }}
        />
      </Modal>

      <ScanDocumentModal
        isOpen={showScanModal}
        onClose={() => setShowScanModal(false)}
        onConfirm={handleScanConfirm}
      />
    </div>
  );
};

export default Journal;