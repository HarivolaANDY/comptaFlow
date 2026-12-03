import React, { useEffect, useMemo } from 'react';
import { ArrowUpFromLine, Filter } from 'lucide-react';
import Table, { TableColumn } from '../../components/UI/Table';
import Button from '../../components/UI/Button';
import DateRangePicker from '../../components/UI/DateRangePicker';
import ErrorBanner from '../../components/UI/ErrorBanner';
import { BalanceItem } from '../../types/accounting';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { setShowFilters, setShowZeroBalance, setDateRange } from './redux/balanceSlice';
import { exportBalance } from './redux/balanceAsyncThunk';
import { fetchEntries } from '../Journal/redux/journalAsyncThunk';
import { fetchAccounts } from '../PCG/redux/pcgAsyncThunk';
import { calculateBalance, formatCurrency } from '../../utils/calculations';
import { selectDataError } from '../../store';

const Balance: React.FC = () => {
  const dispatch = useAppDispatch();
  const { showFilters, showZeroBalance, dateRange } = useAppSelector(state => state.balance);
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
    const balance = calculateBalance(filteredEntries, accounts);
    
    if (!showZeroBalance) {
      return balance.filter(item => Math.abs(item.solde) > 0.01);
    }
    
    return balance;
  }, [filteredEntries, accounts, showZeroBalance]);

  const totals = useMemo(() => {
    const totalDebit = balanceData.reduce((acc, item) => acc + item.totalDebit, 0);
    const totalCredit = balanceData.reduce((acc, item) => acc + item.totalCredit, 0);
    
    // Calculer les soldes nets par colonne
    const totalSoldeDebiteur = balanceData.reduce((acc, item) => {
      const netSolde = item.totalDebit - item.totalCredit;
      return acc + (netSolde > 0 ? Math.abs(netSolde) : 0);
    }, 0);
    
    const totalSoldeCrediteur = balanceData.reduce((acc, item) => {
      const netSolde = item.totalDebit - item.totalCredit;
      return acc + (netSolde < 0 ? Math.abs(netSolde) : 0);
    }, 0);
    
    return { totalDebit, totalCredit, totalSoldeDebiteur, totalSoldeCrediteur };
  }, [balanceData]);

  const columns: TableColumn<BalanceItem>[] = [
    {
      key: 'accountNumber',
      label: 'N° Compte',
      sortable: true,
      className: 'font-mono w-[110px] min-w-[110px] whitespace-nowrap',
      render: (value, row) => (
        <div>
          <div className="font-mono text-amber-400">{value}</div>
          <div className="text-xs text-gray-400">{accounts.find(acc => acc.id === row.accountId)?.type}</div>
        </div>
      )
    },
    {
      key: 'accountName',
      label: 'Intitulé',
      sortable: true,
      className: 'text-gray-200 whitespace-normal break-words'
    },
    {
      key: 'totalDebit',
      label: 'Total Débit',
      sortable: true,
      className: 'text-right font-mono',
      render: (value) => (
        <span className="text-emerald-400">
          {typeof value === 'number' && value > 0 ? formatCurrency(value) : '-'}
        </span>
      )
    },
    {
      key: 'totalCredit',
      label: 'Total Crédit',
      sortable: true,
      className: 'text-right font-mono',
      render: (value) => (
        <span className="text-orange-400">
          {typeof value === 'number' && value > 0 ? formatCurrency(value) : '-'}
        </span>
      )
    },
    {
      key: 'solde',
      label: 'Solde Débiteur',
      sortable: true,
      className: 'text-right font-mono',
      render: (_, row) => {
        const netSolde = row.totalDebit - row.totalCredit;
        return (
          <span className="font-semibold text-emerald-400">
            {netSolde > 0 ? formatCurrency(Math.abs(netSolde)) : '-'}
          </span>
        );
      }
    },
    {
      key: 'solde',
      label: 'Solde Créditeur',
      sortable: true,
      className: 'text-right font-mono',
      render: (_, row) => {
        const netSolde = row.totalDebit - row.totalCredit;
        return (
          <span className="font-semibold text-orange-400">
            {netSolde < 0 ? formatCurrency(Math.abs(netSolde)) : '-'}
          </span>
        );
      }
    }
  ];

  const handleExport = () => {
    dispatch(exportBalance({ balanceData, dateRange }));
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
          <h1 className="text-2xl font-bold text-gray-100">Balance</h1>
          <p className="text-gray-400 mt-1">
            Récapitulatif des soldes par compte ({balanceData.length} comptes)
          </p>
        </div>

        <div className="flex items-center space-x-3 mt-4 sm:mt-0">
          <Button variant="secondary" onClick={() => dispatch(setShowFilters(!showFilters))}>
            <Filter size={16} className="mr-2" />
            Filtres
          </Button>

          <Button variant="secondary" onClick={handleExport}>
            <ArrowUpFromLine size={16} className="mr-2" />
            Export CSV
          </Button>
        </div>
      </div>

      {showFilters && (
        <div className="card p-6 space-y-4">
          <DateRangePicker
            value={dateRange}
            onChange={(range) => dispatch(setDateRange(range))}
            label="Période d'analyse"
          />
          
          <div className="flex items-center">
            <input
              type="checkbox"
              id="showZero"
              checked={showZeroBalance}
              onChange={(e) => dispatch(setShowZeroBalance(e.target.checked))}
              className="mr-2 rounded border-gray-600 bg-gray-700 text-amber-500 focus:ring-amber-500 focus:ring-offset-gray-900"
            />
            <label htmlFor="showZero" className="text-sm text-gray-300">
              Afficher les comptes sans mouvement
            </label>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Total Débit</h3>
          <p className="text-2xl font-bold text-emerald-400 mt-2">
            {formatCurrency(totals.totalDebit)}
          </p>
        </div>
        
        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Total Crédit</h3>
          <p className="text-2xl font-bold text-orange-400 mt-2">
            {formatCurrency(totals.totalCredit)}
          </p>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Soldes Débiteurs</h3>
          <p className="text-2xl font-bold text-emerald-400 mt-2">
            {formatCurrency(totals.totalSoldeDebiteur)}
          </p>
        </div>

        <div className="card p-6">
          <h3 className="text-sm font-medium text-gray-400">Soldes Créditeurs</h3>
          <p className="text-2xl font-bold text-orange-400 mt-2">
            {formatCurrency(totals.totalSoldeCrediteur)}
          </p>
        </div>
      </div>

      {/* Balance Verification */}
      <div className={`p-4 rounded-lg border-l-4 ${
        Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
          ? 'bg-emerald-900 bg-opacity-20 border-emerald-400'
          : 'bg-red-900 bg-opacity-20 border-red-400'
      }`}>
        <div className="flex items-center justify-between">
          <div>
            <h4 className={`font-medium ${
              Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}>
              Vérification de la balance
            </h4>
            <p className={`text-sm ${
              Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
                ? 'text-emerald-300'
                : 'text-red-300'
            }`}>
              {Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
                ? 'Balance équilibrée ✓'
                : `Déséquilibre: ${formatCurrency(Math.abs(totals.totalDebit - totals.totalCredit))}`
              }
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-400">Différence:</div>
            <div className={`font-bold ${
              Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
                ? 'text-emerald-400'
                : 'text-red-400'
            }`}>
              {formatCurrency(Math.abs(totals.totalDebit - totals.totalCredit))}
            </div>
          </div>
        </div>
      </div>

      <Table
        data={balanceData}
        columns={columns}
        searchPlaceholder="Rechercher un compte..."
        itemsPerPage={20}
      />
    </div>
  );
};

export default Balance;