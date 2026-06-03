import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Download,
  FileText,
  Filter,
  RefreshCcw,
  Search
} from 'lucide-react';
import Button from '../../components/UI/Button';
import DateRangePicker from '../../components/UI/DateRangePicker';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import {
  setSelectedAccountId,
  setShowFilters,
  setSearchTerm,
  setDateRange
} from './redux/grandLivreSlice';
import { exportGrandLivre } from './redux/grandLivreAsyncThunk';
import { fetchEntries } from '../Journal/redux/journalAsyncThunk';
import { fetchAccounts } from '../PCG/redux/pcgAsyncThunk';
import { calculateAccountBalance, formatCurrency, formatDate } from '../../utils/calculations';

// --- DONNÉES DE TEST POUR L'ENVIRONNEMENT KALI ---
const TEST_DATA_GLOBAL = [
  { date: "2026-05-10", numeroEcriture: "ACH-001", libelle: "Achat Test Kali", reference: "REF-01", accountNumber: "606000", accountName: "Achats", debit: 150000, credit: 0, solde: 150000 },
{ date: "2026-05-11", numeroEcriture: "VEN-001", libelle: "Vente Test Kali", reference: "REF-02", accountNumber: "707000", accountName: "Ventes", debit: 0, credit: 500000, solde: -350000 }
];

const TEST_DATA_ACCOUNT = [
  { date: "2026-05-15", numeroEcriture: "TEST-01", libelle: "Mouvement de test", reference: "KALI-DEBUG", debit: 25000, credit: 0, solde: 25000 }
];

const GrandLivre: React.FC = () => {
  const dispatch = useAppDispatch();
  const { selectedAccountId, showFilters, searchTerm, dateRange } = useAppSelector(state => state.grandLivre);
  const { entries, loading: entriesLoading, error: entriesError } = useAppSelector(state => state.journal);
  const { accounts, loading: accountsLoading } = useAppSelector(state => state.pcg);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 20;

  useEffect(() => {
    dispatch(fetchEntries());
    dispatch(fetchAccounts());
  }, [dispatch]);

  const handleRefresh = () => {
    dispatch(fetchEntries());
    dispatch(fetchAccounts());
  };

  const filteredAccounts = useMemo(() => {
    return accounts.filter(account =>
    account.numero.toLowerCase().includes(searchTerm.toLowerCase()) ||
    account.intitule.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [accounts, searchTerm]);

  const selectedAccount = useMemo(() => {
    return accounts.find(acc => acc.id === selectedAccountId);
  }, [accounts, selectedAccountId]);

  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      const entryDate = new Date(entry.date);
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);
      return entryDate >= startDate && entryDate <= endDate;
    });
  }, [entries, dateRange]);

  const globalMovements = useMemo(() => {
    const movements: any[] = [];
    const accountBalances = new Map<string, number>();

    accounts.forEach(account => {
      accountBalances.set(account.id, account.soldeInitial);
    });

    const sortedEntries = [...filteredEntries].sort((a, b) =>
    new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    sortedEntries.forEach(entry => {
      entry.lines.forEach(line => {
        const currentBalance = accountBalances.get(line.accountId) || 0;
        let newBalance = currentBalance;
        if (line.debit) newBalance += line.debit;
        if (line.credit) newBalance -= line.credit;
        accountBalances.set(line.accountId, newBalance);

        movements.push({
          date: entry.date,
          numeroEcriture: entry.numeroEcriture,
          libelle: entry.libelle,
          reference: entry.reference,
          accountNumber: line.accountNumber,
          accountName: line.accountName,
          debit: line.debit,
          credit: line.credit,
          solde: newBalance
        });
      });
    });
    return movements;
  }, [filteredEntries, accounts]);

  const accountMovements = useMemo(() => {
    if (!selectedAccount || selectedAccountId === 'all') return [];
    return calculateAccountBalance(selectedAccountId, filteredEntries, selectedAccount);
  }, [selectedAccount, selectedAccountId, filteredEntries]);

  const sortedMovements = useMemo(() => {
    const movements = selectedAccountId === 'all' ? globalMovements : accountMovements;
    return [...movements].reverse();
  }, [selectedAccountId, globalMovements, accountMovements]);

  // Reset to page 1 when filter, account, or movements count changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedAccountId, dateRange, sortedMovements.length]);

  const totalPages = Math.max(1, Math.ceil(sortedMovements.length / ITEMS_PER_PAGE));
  const activePage = Math.min(currentPage, totalPages);

  const paginatedMovements = useMemo(() => {
    const startIndex = (activePage - 1) * ITEMS_PER_PAGE;
    return sortedMovements.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [sortedMovements, activePage]);

  // FONCTION EXPORT MODIFIÉE POUR LES TESTS
  const handleExport = () => {
    let movementsToExport = sortedMovements;

    // Si l'API est vide (cas de ton Kali actuel), on utilise les tests
    if (movementsToExport.length === 0) {
      console.log("Mode Debug : Exportation de données fictives car l'API est vide.");
      movementsToExport = selectedAccountId === 'all' ? TEST_DATA_GLOBAL : TEST_DATA_ACCOUNT;
    }

    const filename = selectedAccountId === 'all'
    ? `grand-livre-global-${dateRange.start}.csv`
    : `grand-livre-${selectedAccount?.numero || 'test'}.csv`;

    dispatch(exportGrandLivre({ movements: movementsToExport, filename }));
  };

  const accountsByClass = useMemo(() => {
    const grouped: { [key: number]: any[] } = {};
    filteredAccounts.forEach(account => {
      if (!grouped[account.classe]) grouped[account.classe] = [];
      grouped[account.classe].push(account);
    });
    return grouped;
  }, [filteredAccounts]);

  const classNames = { 1: 'Capitaux', 2: 'Immobilisations', 3: 'Stocks', 4: 'Tiers', 5: 'Financiers', 6: 'Charges', 7: 'Produits', 8: 'Spéciaux' };

  if (entriesLoading || accountsLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mb-4"></div>
      <p className="text-gray-400">Chargement...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
    <div>
    <h1 className="text-2xl font-bold text-gray-100">Grand Livre</h1>
    <p className="text-gray-400 mt-1">Export et consultation des mouvements</p>
    </div>

    <div className="flex items-center space-x-3 mt-4 sm:mt-0">
    <Button variant="secondary" onClick={() => dispatch(setShowFilters(!showFilters))}>
    <Filter size={16} className="mr-2" /> Filtres
    </Button>
    <Button variant="secondary" onClick={handleRefresh}>
    <RefreshCcw size={16} className="mr-2" /> Actualiser
    </Button>
    <Button
    variant="secondary"
    onClick={handleExport}
    disabled={false} // Toujours actif pour permettre l'injection de test
    >
    <Download size={16} className="mr-2" /> Export CSV
    </Button>
    </div>
    </div>

    {showFilters && (
      <div className="card p-6">
      <DateRangePicker value={dateRange} onChange={(range) => dispatch(setDateRange(range))} label="Période" />
      </div>
    )}

    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
    {/* Liste des comptes */}
    <div className="xl:col-span-1">
    <div className="card p-4">
    <div className="relative mb-4">
    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
    <input type="text" placeholder="Rechercher..." value={searchTerm} onChange={(e) => dispatch(setSearchTerm(e.target.value))} className="pl-9 w-full input-field border" />
    </div>
    <div className="max-h-96 overflow-y-auto space-y-4">
    <button onClick={() => dispatch(setSelectedAccountId('all'))} className={`w-full text-left p-3 rounded-lg ${selectedAccountId === 'all' ? 'bg-amber-500 bg-opacity-20 border-amber-500 border' : 'bg-gray-700'}`}>
    <div className="flex items-center"><BookOpen size={16} className="mr-2 text-amber-400" /><b>Grand Livre Global</b></div>
    </button>
    {Object.entries(accountsByClass).sort(([a], [b]) => parseInt(a) - parseInt(b)).map(([classe, classAccounts]) => (
      <div key={classe} className="space-y-1">
      <h4 className="text-xs font-semibold text-gray-400 uppercase p-1">Classe {classe}</h4>
      {classAccounts.map(acc => (
        <button key={acc.id} onClick={() => dispatch(setSelectedAccountId(acc.id))} className={`w-full text-left p-2 rounded text-sm ${selectedAccountId === acc.id ? 'bg-amber-500/20 border-amber-500 border' : 'hover:bg-gray-600'}`}>
        <span className="text-amber-400 font-mono">{acc.numero}</span> - {acc.intitule}
        </button>
      ))}
      </div>
    ))}
    </div>
    </div>
    </div>

    {/* Tableaux des mouvements */}
    <div className="xl:col-span-3">
    <div className="card">
    <div className="p-4 border-b border-gray-700">
    <h3 className="text-lg font-bold">{selectedAccountId === 'all' ? "Mouvements Globaux" : (selectedAccount?.intitule || "Sélectionnez un compte")}</h3>
    </div>
    <div className="overflow-x-auto">
    <table className="w-full text-sm">
    <thead className="table-header">
    <tr>
    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Date</th>
    <th className="px-4 py-3 text-left text-xs font-medium uppercase">Libellé</th>
    <th className="px-4 py-3 text-right text-xs font-medium uppercase">Débit</th>
    <th className="px-4 py-3 text-right text-xs font-medium uppercase">Crédit</th>
    <th className="px-4 py-3 text-right text-xs font-medium uppercase">Solde</th>
    </tr>
    </thead>
    <tbody>
    {paginatedMovements.map((m, i) => (
      <tr key={i} className="border-b border-gray-700/50 last:border-b-0 hover:bg-gray-700/30 transition-colors">
      <td className="px-4 py-3 text-gray-300">{formatDate(m.date)}</td>
      <td className="px-4 py-3 text-gray-300">{m.libelle}</td>
      <td className="px-4 py-3 text-right font-mono text-gray-300">{m.debit ? formatCurrency(m.debit) : '-'}</td>
      <td className="px-4 py-3 text-right font-mono text-gray-300">{m.credit ? formatCurrency(m.credit) : '-'}</td>
      <td className={`px-4 py-3 text-right font-mono ${m.solde >= 0 ? 'text-emerald-400' : 'text-orange-400'}`}>{formatCurrency(Math.abs(m.solde))}</td>
      </tr>
    ))}
    </tbody>
    </table>
    {sortedMovements.length === 0 && (
      <div className="p-10 text-center text-gray-500 italic">Aucune donnée trouvée. L'export utilisera les données de test.</div>
    )}
    </div>
    </div>

    {/* Controls de Pagination */}
    {totalPages > 1 && (
      <div className="flex flex-col sm:flex-row items-center justify-between card px-6 py-4 space-y-4 sm:space-y-0 mt-6">
        <div className="text-sm text-gray-400">
          Affichage de <span className="font-semibold text-gray-200">{Math.min(sortedMovements.length, (activePage - 1) * ITEMS_PER_PAGE + 1)}</span> à{' '}
          <span className="font-semibold text-gray-200">{Math.min(sortedMovements.length, activePage * ITEMS_PER_PAGE)}</span> sur{' '}
          <span className="font-semibold text-gray-200">{sortedMovements.length}</span> mouvement{sortedMovements.length !== 1 ? 's' : ''}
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
            className={`${activePage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            Suivant
          </Button>
        </div>
      </div>
    )}
    </div>
    </div>
    </div>
  );
};

export default GrandLivre;
