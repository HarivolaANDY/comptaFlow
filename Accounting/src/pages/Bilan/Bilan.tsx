import React, { useEffect, useMemo } from 'react';
import { ArrowUpFromLine, Filter, BarChart3, PieChart } from 'lucide-react';
import Button from '../../components/UI/Button';
import ErrorBanner from '../../components/UI/ErrorBanner';
import DateRangePicker from '../../components/UI/DateRangePicker';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { setShowFilters, setViewMode, setDateRange } from './redux/bilanSlice';
import { exportBilan } from './redux/bilanAsyncThunk';
import { fetchEntries } from '../Journal/redux/journalAsyncThunk';
import { fetchAccounts } from '../PCG/redux/pcgAsyncThunk';
import { calculateBalance, formatCurrency, formatDate, isActifAccount, isPassifAccount } from '../../utils/calculations';
import { selectDataError } from '../../store';

const Bilan: React.FC = () => {
  const dispatch = useAppDispatch();
  const { showFilters, viewMode, dateRange } = useAppSelector(state => state.bilan);
  const { entries } = useAppSelector(state => state.journal);
  const { accounts } = useAppSelector(state => state.pcg);
  const error = useAppSelector(selectDataError);

  useEffect(() => {
    dispatch(fetchEntries());
    dispatch(fetchAccounts());
  }, [dispatch]);

  const filteredEntries = useMemo(() => {
    return entries.filter(entry => {
      const entryDate = new Date(entry.date);
      const startDate = new Date(dateRange.start);
      const endDate = new Date(dateRange.end);
      return entryDate >= startDate && entryDate <= endDate;
    });
  }, [entries, dateRange]);

  const balanceData = useMemo(() => {
    return calculateBalance(filteredEntries, accounts);
  }, [filteredEntries, accounts]);

  const calculateGroupTotal = (accountNumbers: string[]) => {
    return balanceData
      .filter(item => accountNumbers.some(num => item.accountNumber.startsWith(num)))
      .reduce((sum, item) => sum + Math.abs(item.solde), 0);
  };

  const handleExport = () => {
    dispatch(exportBilan({ type: viewMode, data: { source: 'balance', items: balanceData } }));
  };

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
          <h1 className="text-2xl font-bold text-gray-100">États Financiers</h1>
          <p className="text-gray-400 mt-1">
            Bilan comptable et compte de résultat
          </p>
        </div>

        <div className="flex items-center space-x-3 mt-4 sm:mt-0">
          <div className="flex bg-gray-700 rounded-lg p-1">
            <button
              onClick={() => dispatch(setViewMode('resultat'))}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                viewMode === 'resultat' 
                  ? 'bg-amber-500 text-gray-900 shadow-sm' 
                  : 'text-gray-300 hover:text-gray-100'
              }`}
            >
              <PieChart size={16} className="mr-2 inline" />
              Compte de Résultat
            </button>
            <button
              onClick={() => dispatch(setViewMode('bilan'))}
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                viewMode === 'bilan' 
                  ? 'bg-amber-500 text-gray-900 shadow-sm' 
                  : 'text-gray-300 hover:text-gray-100'
              }`}
            >
              <BarChart3 size={16} className="mr-2 inline" />
              Bilan
            </button>
          </div>

          <Button variant="secondary" onClick={() => dispatch(setShowFilters(!showFilters))}>
            <Filter size={16} className="mr-2" />
            Filtres
          </Button>

          <Button variant="secondary" onClick={handleExport}>
            <ArrowUpFromLine size={16} className="mr-2" />
            Export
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

      {/* Compte de Résultat - Simplified with 2 columns */}
      {viewMode === 'resultat' && (
        <div className="card overflow-hidden">
          <div className="p-6">
            <div className="text-center mb-6">
              <h2 className="text-xl font-bold text-gray-100">Compte de Résultat</h2>
              <h3 className="text-lg text-gray-300">Unité monétaire : Ariary</h3>
              <div className="flex justify-center items-center space-x-4 mt-2">
                <span className="text-sm text-gray-400">Période du</span>
                <span className="font-medium text-gray-200">{formatDate(dateRange.start)}</span>
                <span className="text-sm text-gray-400">au</span>
                <span className="font-medium text-gray-200">{formatDate(dateRange.end)}</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-600">
                <thead>
                  <tr className="bg-gray-700">
                    <th className="border border-gray-600 px-4 py-2 text-left font-semibold text-gray-200">POSTES</th>
                    <th className="border border-gray-600 px-4 py-2 text-center font-semibold text-gray-200">MONTANT</th>
                  </tr>
                </thead>
                <tbody className="text-gray-300">
                  <tr>
                    <td className="border border-gray-600 px-4 py-2 font-medium">Chiffres d'affaires</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['700', '701', '702', '703', '704', '705', '706', '707', '708']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Production stockée</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['713']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Production immobilisée</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['721', '722']))}
                    </td>
                  </tr>

                  <tr className="bg-amber-500 bg-opacity-10">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-amber-400">I — Production de l'exercice</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-amber-400">
                      {formatCurrency(
                        calculateGroupTotal(['700', '701', '702', '703', '704', '705', '706', '707', '708']) +
                        calculateGroupTotal(['713']) +
                        calculateGroupTotal(['721', '722'])
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">Achats consommés</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['600', '601', '602', '603', '604', '605', '606', '607', '608']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Services extérieurs et autres consommations</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['611', '612', '613', '614', '615', '616', '617', '618']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Autres charges externes</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['621', '622', '623', '624', '625', '626', '627', '628']))}
                    </td>
                  </tr>

                  <tr className="bg-orange-500 bg-opacity-10">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-orange-400">II — Consommation de l'exercice</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-orange-400">
                      {formatCurrency(
                        calculateGroupTotal(['600', '601', '602', '603', '604', '605', '606', '607', '608']) +
                        calculateGroupTotal(['611', '612', '613', '614', '615', '616', '617', '618']) +
                        calculateGroupTotal(['621', '622', '623', '624', '625', '626', '627', '628'])
                      )}
                    </td>
                  </tr>

                  <tr className="bg-emerald-500 bg-opacity-10">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-emerald-400">III — Valeur ajoutée d'exploitation (I) — (II)</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-emerald-400">
                      {formatCurrency(
                        (calculateGroupTotal(['700', '701', '702', '703', '704', '705', '706', '707', '708']) +
                         calculateGroupTotal(['713']) +
                         calculateGroupTotal(['721', '722'])) -
                        (calculateGroupTotal(['600', '601', '602', '603', '604', '605', '606', '607', '608']) +
                         calculateGroupTotal(['611', '612', '613', '614', '615', '616', '617', '618']) +
                         calculateGroupTotal(['621', '622', '623', '624', '625', '626', '627', '628']))
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Subventions d'exploitation</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['741', '748']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">- Charges de personnel</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['641', '644', '645', '646', '647', '648']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">- Impôts, taxes et versements assimilés</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['631', '635', '638']))}
                    </td>
                  </tr>

                  <tr className="bg-yellow-500 bg-opacity-10">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-yellow-400">IV — Excédent Brut d'Exploitation</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-yellow-400">
                      {formatCurrency(
                        (calculateGroupTotal(['700', '701', '702', '703', '704', '705', '706', '707', '708']) +
                         calculateGroupTotal(['713']) +
                         calculateGroupTotal(['721', '722']) +
                         calculateGroupTotal(['741', '748'])) -
                        (calculateGroupTotal(['600', '601', '602', '603', '604', '605', '606', '607', '608']) +
                         calculateGroupTotal(['611', '612', '613', '614', '615', '616', '617', '618']) +
                         calculateGroupTotal(['621', '622', '623', '624', '625', '626', '627', '628']) +
                         calculateGroupTotal(['641', '644', '645', '646', '647', '648']) +
                         calculateGroupTotal(['631', '635', '638']))
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Autres produits opérationnels</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['751', '752', '753', '754', '755', '756', '757', '758']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">- Autres charges opérationnelles</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['651', '652', '653', '654', '655', '656', '657', '658']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">- Dotations aux amortissements, aux provisions et pertes de valeur</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['681', '685']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Reprises sur provisions et pertes de valeurs</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['781', '785']))}
                    </td>
                  </tr>

                  <tr className="bg-purple-500 bg-opacity-10">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-purple-400">V — Résultat Opérationnel</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-purple-400">
                      {formatCurrency(
                        (calculateGroupTotal(['700', '701', '702', '703', '704', '705', '706', '707', '708']) +
                         calculateGroupTotal(['713']) +
                         calculateGroupTotal(['721', '722']) +
                         calculateGroupTotal(['741', '748']) +
                         calculateGroupTotal(['751', '752', '753', '754', '755', '756', '757', '758']) +
                         calculateGroupTotal(['781', '785'])) -
                        (calculateGroupTotal(['600', '601', '602', '603', '604', '605', '606', '607', '608']) +
                         calculateGroupTotal(['611', '612', '613', '614', '615', '616', '617', '618']) +
                         calculateGroupTotal(['621', '622', '623', '624', '625', '626', '627', '628']) +
                         calculateGroupTotal(['641', '644', '645', '646', '647', '648']) +
                         calculateGroupTotal(['631', '635', '638']) +
                         calculateGroupTotal(['651', '652', '653', '654', '655', '656', '657', '658']) +
                         calculateGroupTotal(['681', '685']))
                      )}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">+ Produits Financiers</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['761', '762', '763', '764', '765', '766', '767', '768', '786']))}
                    </td>
                  </tr>

                  <tr>
                    <td className="border border-gray-600 px-4 py-2">- Charges Financières</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono">
                      {formatCurrency(calculateGroupTotal(['661', '663', '664', '665', '666', '667', '668', '686']))}
                    </td>
                  </tr>

                  <tr className="bg-indigo-500 bg-opacity-10">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-indigo-400">VI — Résultat Financier</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-indigo-400">
                      {formatCurrency(
                        calculateGroupTotal(['761', '762', '763', '764', '765', '766', '767', '768', '786']) -
                        calculateGroupTotal(['661', '663', '664', '665', '666', '667', '668', '686'])
                      )}
                    </td>
                  </tr>

                  <tr className="bg-amber-500 bg-opacity-20">
                    <td className="border border-gray-600 px-4 py-2 font-bold text-lg text-amber-300">RÉSULTAT NET DE L'EXERCICE</td>
                    <td className="border border-gray-600 px-4 py-2 text-center font-mono font-bold text-lg text-amber-300">
                      {formatCurrency(
                        (calculateGroupTotal(['700', '701', '702', '703', '704', '705', '706', '707', '708']) +
                         calculateGroupTotal(['713']) +
                         calculateGroupTotal(['721', '722']) +
                         calculateGroupTotal(['741', '748']) +
                         calculateGroupTotal(['751', '752', '753', '754', '755', '756', '757', '758']) +
                         calculateGroupTotal(['781', '785']) +
                         calculateGroupTotal(['761', '762', '763', '764', '765', '766', '767', '768', '786'])) -
                        (calculateGroupTotal(['600', '601', '602', '603', '604', '605', '606', '607', '608']) +
                         calculateGroupTotal(['611', '612', '613', '614', '615', '616', '617', '618']) +
                         calculateGroupTotal(['621', '622', '623', '624', '625', '626', '627', '628']) +
                         calculateGroupTotal(['641', '644', '645', '646', '647', '648']) +
                         calculateGroupTotal(['631', '635', '638']) +
                         calculateGroupTotal(['651', '652', '653', '654', '655', '656', '657', '658']) +
                         calculateGroupTotal(['681', '685']) +
                         calculateGroupTotal(['661', '663', '664', '665', '666', '667', '668', '686']))
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Bilan Comptable */}
      {viewMode === 'bilan' && (
        <div className="card p-6">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-gray-100">Bilan Comptable</h2>
            <p className="text-gray-400">Au {formatDate(dateRange.end)}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* ACTIF */}
            <div>
              <h3 className="text-lg font-semibold text-gray-100 mb-6 pb-3 border-b-2 border-emerald-500 text-center">
                ACTIF
              </h3>
              
              <div className="space-y-4">
                <div className="border border-gray-600 rounded-lg overflow-hidden">
                  <div className="bg-gray-700 px-4 py-2 font-semibold text-gray-200">
                    Immobilisations (Classe 2)
                  </div>
                  <div className="p-4 space-y-2">
                    {balanceData
                      .filter(item => {
                        const account = accounts.find(acc => acc.id === item.accountId);
                        return account?.classe === 2 && isActifAccount(account);
                      })
                      .map(item => (
                        <div key={item.accountId} className="flex justify-between text-gray-300">
                          <span className="text-sm">{item.accountNumber} - {item.accountName}</span>
                          <span className="font-mono text-sm">{formatCurrency(Math.abs(item.solde))}</span>
                        </div>
                      ))
                    }
                    <div className="border-t border-gray-600 pt-2 mt-2">
                      <div className="flex justify-between font-semibold text-gray-200">
                        <span>Total Immobilisations</span>
                        <span className="font-mono">
                          {formatCurrency(
                            balanceData
                              .filter(item => {
                                const account = accounts.find(acc => acc.id === item.accountId);
                                return account?.classe === 2 && isActifAccount(account);
                              })
                              .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border border-gray-600 rounded-lg overflow-hidden">
                  <div className="bg-gray-700 px-4 py-2 font-semibold text-gray-200">
                    Actif Circulant (Classes 3, 4, 5)
                  </div>
                  <div className="p-4 space-y-2">
                    {balanceData
                      .filter(item => {
                        const account = accounts.find(acc => acc.id === item.accountId);
                        return (account?.classe === 3 || account?.classe === 4 || account?.classe === 5) && isActifAccount(account);
                      })
                      .map(item => (
                        <div key={item.accountId} className="flex justify-between text-gray-300">
                          <span className="text-sm">{item.accountNumber} - {item.accountName}</span>
                          <span className="font-mono text-sm">{formatCurrency(Math.abs(item.solde))}</span>
                        </div>
                      ))
                    }
                    <div className="border-t border-gray-600 pt-2 mt-2">
                      <div className="flex justify-between font-semibold text-gray-200">
                        <span>Total Actif Circulant</span>
                        <span className="font-mono">
                          {formatCurrency(
                            balanceData
                              .filter(item => {
                                const account = accounts.find(acc => acc.id === item.accountId);
                                return (account?.classe === 3 || account?.classe === 4 || account?.classe === 5) && isActifAccount(account);
                              })
                              .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-emerald-500 bg-opacity-10 border border-emerald-500 p-4 rounded-lg">
                  <div className="flex justify-between text-lg font-bold text-emerald-400">
                    <span>TOTAL ACTIF</span>
                    <span className="font-mono">
                      {formatCurrency(
                        balanceData
                          .filter(item => {
                            const account = accounts.find(acc => acc.id === item.accountId);
                            return isActifAccount(account);
                          })
                          .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* PASSIF */}
            <div>
              <h3 className="text-lg font-semibold text-gray-100 mb-6 pb-3 border-b-2 border-orange-500 text-center">
                PASSIF
              </h3>
              
              <div className="space-y-4">
                <div className="border border-gray-600 rounded-lg overflow-hidden">
                  <div className="bg-gray-700 px-4 py-2 font-semibold text-gray-200">
                    Capitaux Propres (Classe 1)
                  </div>
                  <div className="p-4 space-y-2">
                    {balanceData
                      .filter(item => {
                        const account = accounts.find(acc => acc.id === item.accountId);
                        return account?.classe === 1 && isPassifAccount(account);
                      })
                      .map(item => (
                        <div key={item.accountId} className="flex justify-between text-gray-300">
                          <span className="text-sm">{item.accountNumber} - {item.accountName}</span>
                          <span className="font-mono text-sm">{formatCurrency(Math.abs(item.solde))}</span>
                        </div>
                      ))
                    }
                    <div className="border-t border-gray-600 pt-2 mt-2">
                      <div className="flex justify-between font-semibold text-gray-200">
                        <span>Total Capitaux Propres</span>
                        <span className="font-mono">
                          {formatCurrency(
                            balanceData
                              .filter(item => {
                                const account = accounts.find(acc => acc.id === item.accountId);
                                return account?.classe === 1 && isPassifAccount(account);
                              })
                              .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border border-gray-600 rounded-lg overflow-hidden">
                  <div className="bg-gray-700 px-4 py-2 font-semibold text-gray-200">
                    Dettes (Classe 4)
                  </div>
                  <div className="p-4 space-y-2">
                    {balanceData
                      .filter(item => {
                        const account = accounts.find(acc => acc.id === item.accountId);
                        return account?.classe === 4 && isPassifAccount(account);
                      })
                      .map(item => (
                        <div key={item.accountId} className="flex justify-between text-gray-300">
                          <span className="text-sm">{item.accountNumber} - {item.accountName}</span>
                          <span className="font-mono text-sm">{formatCurrency(Math.abs(item.solde))}</span>
                        </div>
                      ))
                    }
                    <div className="border-t border-gray-600 pt-2 mt-2">
                      <div className="flex justify-between font-semibold text-gray-200">
                        <span>Total Dettes</span>
                        <span className="font-mono">
                          {formatCurrency(
                            balanceData
                              .filter(item => {
                                const account = accounts.find(acc => acc.id === item.accountId);
                                return account?.classe === 4 && isPassifAccount(account);
                              })
                              .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-orange-500 bg-opacity-10 border border-orange-500 p-4 rounded-lg">
                  <div className="flex justify-between text-lg font-bold text-orange-400">
                    <span>TOTAL PASSIF</span>
                    <span className="font-mono">
                      {formatCurrency(
                        balanceData
                          .filter(item => {
                            const account = accounts.find(acc => acc.id === item.accountId);
                            return isPassifAccount(account);
                          })
                          .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Balance Verification */}
          <div className="mt-8 p-4 bg-gray-700 bg-opacity-50 rounded-lg">
            <div className="text-center">
              <h4 className="font-semibold text-gray-200 mb-2">Vérification de l'équilibre du bilan</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-sm text-gray-400">Total Actif</div>
                  <div className="text-lg font-bold text-emerald-400">
                    {formatCurrency(
                      balanceData
                        .filter(item => {
                          const account = accounts.find(acc => acc.id === item.accountId);
                          return isActifAccount(account);
                        })
                        .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Total Passif</div>
                  <div className="text-lg font-bold text-orange-400">
                    {formatCurrency(
                      balanceData
                        .filter(item => {
                          const account = accounts.find(acc => acc.id === item.accountId);
                          return isPassifAccount(account);
                        })
                        .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Différence</div>
                  <div className="text-lg font-bold text-gray-200">
                    {formatCurrency(Math.abs(
                      balanceData
                        .filter(item => {
                          const account = accounts.find(acc => acc.id === item.accountId);
                          return isActifAccount(account);
                        })
                        .reduce((sum, item) => sum + Math.abs(item.solde), 0) -
                      balanceData
                        .filter(item => {
                          const account = accounts.find(acc => acc.id === item.accountId);
                          return isPassifAccount(account);
                        })
                        .reduce((sum, item) => sum + Math.abs(item.solde), 0)
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Bilan;