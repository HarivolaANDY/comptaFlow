import React, { useEffect, useMemo } from 'react';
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

const GrandLivre: React.FC = () => {
  const dispatch = useAppDispatch();
  const { selectedAccountId, showFilters, searchTerm, dateRange } = useAppSelector(state => state.grandLivre);
  const { entries, loading: entriesLoading, error: entriesError } = useAppSelector(state => state.journal);
  const { accounts, loading: accountsLoading } = useAppSelector(state => state.pcg);

  // Fetch data on mount
  useEffect(() => {
    dispatch(fetchEntries());
    dispatch(fetchAccounts());
  }, [dispatch]);

  // Handle refresh when needed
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

  // Global general ledger - all movements
  const globalMovements = useMemo(() => {
    const movements: Array<{
      date: string;
      numeroEcriture: string;
      libelle: string;
      reference?: string;
      accountNumber: string;
      accountName: string;
      debit?: number;
      credit?: number;
      solde: number;
    }> = [];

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

  const handleExport = () => {
    const movementsToExport = selectedAccountId === 'all' ? globalMovements : accountMovements;
    
    if (movementsToExport.length === 0) return;

    const filename = selectedAccountId === 'all' 
      ? `grand-livre-global-${dateRange.start}-${dateRange.end}.csv`
      : `grand-livre-${selectedAccount?.numero}-${dateRange.start}-${dateRange.end}.csv`;

    dispatch(exportGrandLivre({ movements: movementsToExport, filename }));
  };

  const accountsByClass = useMemo(() => {
    const grouped: { [key: number]: any[] } = {};
    filteredAccounts.forEach(account => {
      if (!grouped[account.classe]) {
        grouped[account.classe] = [];
      }
      grouped[account.classe].push(account);
    });
    return grouped;
  }, [filteredAccounts]);

  const classNames = {
    1: 'Comptes de capitaux',
    2: 'Comptes d\'immobilisations',
    3: 'Comptes de stocks',
    4: 'Comptes de tiers',
    5: 'Comptes financiers',
    6: 'Comptes de charges',
    7: 'Comptes de produits',
    8: 'Comptes spéciaux'
  };

  // Loading states
  if (entriesLoading || accountsLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mb-4"></div>
        <p className="text-gray-400">Chargement du grand livre...</p>
      </div>
    );
  }

  // Error states with retry button
  if (entriesError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8">
        <div className="text-red-500 mb-4">
          <AlertCircle size={48} />
        </div>
        <h3 className="text-lg font-medium text-gray-200 mb-2">
          Erreur lors du chargement des données
        </h3>
        <p className="text-gray-400 mb-4 text-center max-w-md">
          {entriesError}
        </p>
        <Button onClick={handleRefresh}>
          Réessayer
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-100">Grand Livre</h1>
          <p className="text-gray-400 mt-1">
            {selectedAccountId === 'all' 
              ? `Grand livre global - ${globalMovements.length} mouvements`
              : 'Consultation des mouvements par compte'
            }
          </p>
        </div>

        <div className="flex items-center space-x-3 mt-4 sm:mt-0">
          <Button variant="secondary" onClick={() => dispatch(setShowFilters(!showFilters))}>
            <Filter size={16} className="mr-2" />
            Filtres
          </Button>

          <Button
            variant="secondary"
            onClick={handleRefresh}
            className="mr-2"
          >
            <RefreshCcw size={16} className="mr-2" />
            Actualiser
          </Button>

          <Button 
            variant="secondary" 
            onClick={handleExport}
            disabled={selectedAccountId === 'all' ? globalMovements.length === 0 : accountMovements.length === 0}
          >
            <Download size={16} className="mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {showFilters && (
        <div className="card p-6">
          <DateRangePicker
            value={dateRange}
            onChange={(range) => dispatch(setDateRange(range))}
            label="Période d'analyse"
          />
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Account Selection */}
        <div className="xl:col-span-1">
          <div className="card p-4">
            <h3 className="text-lg font-semibold text-gray-100 mb-4">
              Sélection du Compte
            </h3>
            
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Rechercher un compte"
                  value={searchTerm}
                  onChange={(e) => dispatch(setSearchTerm(e.target.value))}
                  className="pl-9 w-full input-field border"
                />
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto space-y-4">
              {/* Global view option */}
              <button
                onClick={() => dispatch(setSelectedAccountId('all'))}
                className={`w-full text-left p-3 rounded-lg transition-colors ${
                  selectedAccountId === 'all'
                    ? 'bg-amber-500 bg-opacity-20 border-amber-500 border'
                    : 'bg-gray-700 hover:bg-gray-600 border border-transparent'
                }`}
              >
                <div className="flex items-center">
                  <BookOpen size={16} className="mr-2 text-amber-400" />
                  <div>
                    <div className="font-medium text-gray-100">Grand Livre Global</div>
                    <div className="text-xs text-gray-400">Tous les mouvements</div>
                  </div>
                </div>
              </button>

              {Object.entries(accountsByClass)
                .sort(([a], [b]) => parseInt(a) - parseInt(b))
                .map(([classe, classAccounts]) => (
                <div key={classe} className="space-y-2">
                  <h4 className="text-sm font-semibold text-gray-300 px-2 py-1 bg-gray-700 rounded">
                    Classe {classe} - {classNames[parseInt(classe) as keyof typeof classNames]}
                  </h4>
                  {classAccounts.map(account => (
                    <button
                      key={account.id}
                      onClick={() => dispatch(setSelectedAccountId(account.id))}
                      className={`w-full text-left p-3 rounded-lg transition-colors ${
                        selectedAccountId === account.id
                          ? 'bg-amber-500 bg-opacity-20 border-amber-500 border'
                          : 'bg-gray-700 hover:bg-gray-600 border border-transparent'
                      }`}
                    >
                      <div className="font-mono text-sm text-amber-400">
                        {account.numero}
                      </div>
                      <div className="text-sm text-gray-100 font-medium">
                        {account.intitule}
                      </div>
                      <div className="text-xs text-gray-400">
                        {account.type} • Solde: {formatCurrency(account.soldeInitial)}
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Movements Display */}
        <div className="xl:col-span-3">
          {selectedAccountId === 'all' ? (
            // Global General Ledger View
            <div className="card">
              <div className="p-6 border-b border-gray-700">
                <h3 className="text-xl font-semibold text-gray-100">Grand Livre Global</h3>
                <p className="text-gray-400 mt-1">Tous les mouvements comptables</p>
              </div>

              {globalMovements.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="table-header">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Date</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">N° Écriture</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Libellé</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Réf.</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Compte</th>
                        <th className="px-4 py-3 text-right text-xs font-medium uppercase">Débit</th>
                        <th className="px-4 py-3 text-right text-xs font-medium uppercase">Crédit</th>
                        <th className="px-4 py-3 text-right text-xs font-medium uppercase">Solde</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                      {globalMovements.map((movement, index) => (
                        <tr key={index} className="table-row">
                          <td className="px-4 py-3 text-sm text-gray-300">
                            {formatDate(movement.date)}
                          </td>
                          <td className="px-4 py-3 text-sm font-mono text-gray-300">
                            {movement.numeroEcriture}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-300">
                            {movement.libelle}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-400 font-mono">
                            {movement.reference || '-'}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <div className="font-mono text-amber-400">{movement.accountNumber}</div>
                            <div className="text-gray-400 text-xs">{movement.accountName}</div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                            {movement.debit ? formatCurrency(movement.debit) : '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                            {movement.credit ? formatCurrency(movement.credit) : '-'}
                          </td>
                          <td className={`px-4 py-3 text-sm text-right font-mono font-semibold ${
                            movement.solde >= 0 ? 'text-emerald-400' : 'text-orange-400'
                          }`}>
                            {formatCurrency(Math.abs(movement.solde))}
                            {movement.solde >= 0 ? ' D' : ' C'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center">
                  <FileText size={48} className="mx-auto text-gray-500 mb-4" />
                  <p className="text-gray-400">Aucun mouvement sur la période sélectionnée</p>
                </div>
              )}
            </div>
          ) : selectedAccount ? (
            // Individual Account View
            <div className="card">
              <div className="p-6 border-b border-gray-700">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-100">
                      {selectedAccount.numero} - {selectedAccount.intitule}
                    </h3>
                    <div className="flex items-center space-x-6 mt-2">
                      <span className="text-sm text-gray-400">
                        Type: <span className="font-medium text-gray-300">{selectedAccount.type}</span>
                      </span>
                      <span className="text-sm text-gray-400">
                        Classe: <span className="font-medium text-gray-300">{selectedAccount.classe}</span>
                      </span>
                      <span className="text-sm text-gray-400">
                        Solde initial: <span className="font-medium text-gray-300">{formatCurrency(selectedAccount.soldeInitial)}</span>
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-400">Solde actuel</div>
                    <div className={`text-2xl font-bold ${
                      accountMovements.length > 0 && accountMovements[accountMovements.length - 1]?.solde >= 0 
                        ? 'text-emerald-400' 
                        : 'text-orange-400'
                    }`}>
                      {accountMovements.length > 0 ? (
                        <>
                          {formatCurrency(Math.abs(accountMovements[accountMovements.length - 1].solde))}
                          <span className="text-sm ml-1">
                            {accountMovements[accountMovements.length - 1].solde >= 0 ? 'D' : 'C'}
                          </span>
                        </>
                      ) : (
                        formatCurrency(selectedAccount.soldeInitial)
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {accountMovements.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="table-header">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Date</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">N° Écriture</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Libellé</th>
                        <th className="px-4 py-3 text-left text-xs font-medium uppercase">Réf.</th>
                        <th className="px-4 py-3 text-right text-xs font-medium uppercase">Débit</th>
                        <th className="px-4 py-3 text-right text-xs font-medium uppercase">Crédit</th>
                        <th className="px-4 py-3 text-right text-xs font-medium uppercase">Solde</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                      {/* Initial balance row */}
                      <tr className="bg-amber-500 bg-opacity-10">
                        <td className="px-4 py-3 text-sm text-gray-400">-</td>
                        <td className="px-4 py-3 text-sm text-gray-400">-</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-200">Solde d'ouverture</td>
                        <td className="px-4 py-3 text-sm text-gray-400">-</td>
                        <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                          {selectedAccount.soldeInitial > 0 ? formatCurrency(selectedAccount.soldeInitial) : '-'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                          {selectedAccount.soldeInitial < 0 ? formatCurrency(Math.abs(selectedAccount.soldeInitial)) : '-'}
                        </td>
                        <td className={`px-4 py-3 text-sm text-right font-mono font-semibold ${
                          selectedAccount.soldeInitial >= 0 ? 'text-emerald-400' : 'text-orange-400'
                        }`}>
                          {formatCurrency(Math.abs(selectedAccount.soldeInitial))}
                          {selectedAccount.soldeInitial >= 0 ? ' D' : ' C'}
                        </td>
                      </tr>
                      
                      {accountMovements.map((movement, index) => (
                        <tr key={index} className="table-row">
                          <td className="px-4 py-3 text-sm text-gray-300">
                            {formatDate(movement.date)}
                          </td>
                          <td className="px-4 py-3 text-sm font-mono text-gray-300">
                            {movement.numeroEcriture}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-300">
                            {movement.libelle}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-400 font-mono">
                            {movement.reference || '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                            {movement.debit ? formatCurrency(movement.debit) : '-'}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-mono text-gray-300">
                            {movement.credit ? formatCurrency(movement.credit) : '-'}
                          </td>
                          <td className={`px-4 py-3 text-sm text-right font-mono font-semibold ${
                            movement.solde >= 0 ? 'text-emerald-400' : 'text-orange-400'
                          }`}>
                            {formatCurrency(Math.abs(movement.solde))}
                            {movement.solde >= 0 ? ' D' : ' C'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center">
                  <FileText size={48} className="mx-auto text-gray-500 mb-4" />
                  <p className="text-gray-400">Aucun mouvement pour ce compte sur la période sélectionnée</p>
                </div>
              )}

              {accountMovements.length > 0 && (
                <div className="p-4 bg-gray-700 bg-opacity-50 border-t border-gray-700">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center">
                      <div className="text-sm text-gray-400">Total Débit</div>
                      <div className="text-lg font-bold text-emerald-400">
                        {formatCurrency(
                          (selectedAccount.soldeInitial > 0 ? selectedAccount.soldeInitial : 0) +
                          accountMovements.reduce((sum, mov) => sum + (mov.debit || 0), 0)
                        )}
                      </div>
                    </div>
                    
                    <div className="text-center">
                      <div className="text-sm text-gray-400">Total Crédit</div>
                      <div className="text-lg font-bold text-orange-400">
                        {formatCurrency(
                          (selectedAccount.soldeInitial < 0 ? Math.abs(selectedAccount.soldeInitial) : 0) +
                          accountMovements.reduce((sum, mov) => sum + (mov.credit || 0), 0)
                        )}
                      </div>
                    </div>

                    <div className="text-center">
                      <div className="text-sm text-gray-400">Solde Final</div>
                      <div className={`text-lg font-bold ${
                        accountMovements.length > 0 && accountMovements[accountMovements.length - 1]?.solde >= 0 
                          ? 'text-emerald-400' 
                          : 'text-orange-400'
                      }`}>
                        {accountMovements.length > 0 ? (
                          <>
                            {formatCurrency(Math.abs(accountMovements[accountMovements.length - 1].solde))}
                            <span className="text-sm ml-1">
                              {accountMovements[accountMovements.length - 1].solde >= 0 ? 'Débiteur' : 'Créditeur'}
                            </span>
                          </>
                        ) : (
                          <>
                            {formatCurrency(Math.abs(selectedAccount.soldeInitial))}
                            <span className="text-sm ml-1">
                              {selectedAccount.soldeInitial >= 0 ? 'Débiteur' : 'Créditeur'}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="card p-8 text-center">
              <Search size={48} className="mx-auto text-gray-500 mb-4" />
              <h3 className="text-lg font-medium text-gray-200 mb-2">
                Sélectionnez un compte
              </h3>
              <p className="text-gray-400">
                Choisissez un compte dans la liste de gauche pour afficher ses mouvements ou consultez le grand livre global
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GrandLivre;