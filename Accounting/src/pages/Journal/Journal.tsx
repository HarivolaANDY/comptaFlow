import React, { useEffect } from 'react';
import { Plus, Filter, Download, Upload } from 'lucide-react';
import Button from '../../components/UI/Button';
import Modal from '../../components/UI/Modal';
import DateRangePicker from '../../components/UI/DateRangePicker';
import EntryForm from '../../components/Forms/EntryForm';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import {
  setShowModal,
  setShowFilters,
  setEditingEntry,
  setDateRange,
  selectFilteredEntries,
  selectTotals
} from './redux/journalSlice';
import {
  fetchEntries,
  createEntry,
  updateEntry,
  exportEntries
} from './redux/journalAsyncThunk';
import { fetchAccounts, createAccount } from '../PCG/redux/pcgAsyncThunk';
import { formatCurrency, formatDate } from '../../utils/calculations';

const Journal: React.FC = () => {
  const dispatch = useAppDispatch();
  const {
    showModal,
    showFilters,
    editingEntry,
    dateRange,
    loading,
    error
  } = useAppSelector(state => state.journal);

  const { accounts } = useAppSelector(state => state.pcg);
  const filteredEntries = useAppSelector(selectFilteredEntries);
  const totals = useAppSelector(selectTotals);

  useEffect(() => {
    dispatch(fetchEntries());
    dispatch(fetchAccounts());
  }, [dispatch]);

  const groupedEntries = React.useMemo(() => {
    const groups: { [date: string]: any[] } = {};
    filteredEntries.forEach(entry => {
      const date = entry.date;
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(entry);
    });
    return groups;
  }, [filteredEntries]);

  const handleAdd = () => {
    dispatch(setEditingEntry(null));
    dispatch(setShowModal(true));
  };

  const handleEdit = (entry: any) => {
    dispatch(setEditingEntry(entry));
    dispatch(setShowModal(true));
  };

  const handleSubmit = (formData: any) => {
    if (editingEntry) {
      dispatch(updateEntry({ id: editingEntry.id, data: formData }));
    } else {
      dispatch(createEntry(formData));
    }
    dispatch(setShowModal(false));
    dispatch(setEditingEntry(null));
  };

  const handleAccountCreate = (accountData: any) => {
    dispatch(createAccount(accountData));
  };

  const handleExport = () => {
    dispatch(exportEntries({ entries: filteredEntries, dateRange }));
  };

  // IMPORTE TEST
  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const importedAccounts = JSON.parse(e.target?.result as string);
        localStorage.setItem('accounts', JSON.stringify(importedAccounts));
        dispatch(fetchAccounts());
        alert('Plan comptable importé avec succès !');
      } catch (error) {
        alert('Erreur lors de l\'importation du fichier');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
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
      <div className="bg-red-900 border border-red-700 text-red-100 px-4 py-3 rounded-lg">
        Erreur: {error}
      </div>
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

          {/* Button Import TEST */}
          <label className="cursor-pointer">
            <input
              type="file"
              accept=".json"
              onChange={handleImport}
              className="hidden"
            />
            <div className="btn-secondary flex items-center text-sm">
              <Upload size={16} className="mr-2" />
              Importer
            </div>
          </label>

          <Button variant="secondary" onClick={handleExport}>
            <Download size={16} className="mr-2" />
            Export CSV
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
            onChange={(range) => dispatch(setDateRange(range))}
            label="Filtrer par période"
          />
        </div>
      )}

      <div className="space-y-6">
        {Object.entries(groupedEntries).map(([date, dateEntries]) => (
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
                <tbody className="divide-y divide-gray-700">
                  {dateEntries.flatMap(entry =>
                    entry.lines.map((line: any, lineIndex: number) => (
                      <tr key={`${entry.id}-${lineIndex}`} className="table-row">
                        {lineIndex === 0 && (
                          <>
                            <td rowSpan={entry.lines.length} className="px-4 py-3 text-sm text-gray-300 border-r border-gray-700">
                              {entry.reference || '-'}
                            </td>
                            <td rowSpan={entry.lines.length} className="px-4 py-3 text-sm font-mono text-gray-300 border-r border-gray-700">
                              {entry.numeroEcriture}
                            </td>
                            <td rowSpan={entry.lines.length} className="px-4 py-3 text-sm text-gray-300 border-r border-gray-700">
                              {entry.libelle}
                            </td>
                          </>
                        )}
                        <td className="px-4 py-3 text-sm">
                          <div className="font-mono text-amber-400">{line.accountNumber}</div>
                          <div className="text-gray-400 text-xs">{line.accountName}</div>
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                          {line.debit ? formatCurrency(line.debit) : '-'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                          {line.credit ? formatCurrency(line.credit) : '-'}
                        </td>
                        {lineIndex === 0 && (
                          <td rowSpan={entry.lines.length} className="px-4 py-3 text-center border-l border-gray-700">
                            <button
                              onClick={() => handleEdit(entry)}
                              className="text-amber-400 hover:text-amber-300 text-sm transition-colors"
                            >
                              Modifier
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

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
    </div>
  );
};

export default Journal;