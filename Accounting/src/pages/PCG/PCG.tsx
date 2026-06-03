import React, { useEffect } from 'react';
import { Plus, Edit2, Trash2, Download, Upload } from 'lucide-react';
import Table, { TableColumn } from '../../components/UI/Table';
import Modal from '../../components/UI/Modal';
import Button from '../../components/UI/Button';
import AccountForm from '../../components/Forms/AccountForm';
import { Account } from '../../types/accounting';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { setShowModal, setEditingAccount } from './redux/pcgSlice';
import { fetchAccounts, createAccount, updateAccount, deleteAccount, importPcgFromPdf } from './redux/pcgAsyncThunk';import { formatCurrency } from '../../utils/calculations';

const PCG: React.FC = () => {
  const dispatch = useAppDispatch();
  const { accounts, showModal, editingAccount, loading } = useAppSelector(state => state.pcg);

  useEffect(() => {
    dispatch(fetchAccounts());
  }, [dispatch]);

  const columns: TableColumn<Account>[] = [
    { 
      key: 'numero', 
      label: 'Numéro', 
      sortable: true,
      className: 'font-mono w-[110px] min-w-[110px] whitespace-nowrap',
      render: (value) => <span className="text-amber-400 font-mono">{value}</span>
    },
    { 
      key: 'intitule', 
      label: 'Intitulé', 
      sortable: true,
      className: 'text-gray-200 whitespace-normal break-words'
    },
    { 
      key: 'classe', 
      label: 'Classe', 
      sortable: true,
      render: (value) => <span className="text-gray-300">Classe {value}</span>
    },
    { 
      key: 'type', 
      label: 'Type', 
      sortable: true,
      render: (value) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          value === 'Actif' ? 'bg-emerald-900 bg-opacity-50 text-emerald-300 border border-emerald-700' :
          value === 'Passif' ? 'bg-orange-900 bg-opacity-50 text-orange-300 border border-orange-700' :
          value === 'Charge' ? 'bg-red-900 bg-opacity-50 text-red-300 border border-red-700' :
          value === 'Produit' ? 'bg-yellow-900 bg-opacity-50 text-yellow-300 border border-yellow-700' :
          value === 'TVA' ? 'bg-purple-900 bg-opacity-50 text-purple-300 border border-purple-700' :
          'bg-gray-700 text-gray-300 border border-gray-600'
        }`}>
          {value}
        </span>
      )
    },
    { 
      key: 'nature', 
      label: 'Nature', 
      sortable: true,
      className: 'text-gray-300'
    },
    { 
      key: 'soldeInitial', 
      label: 'Solde Initial', 
      sortable: true,
      render: (value) => <span className="text-gray-200">{formatCurrency(value)}</span>,
      className: 'text-right font-mono'
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, account) => (
        <div className="flex space-x-2">
          <button
            onClick={() => handleEdit(account)}
            className="text-amber-400 hover:text-amber-300 transition-colors"
          >
            <Edit2 size={16} />
          </button>
          <button
            onClick={() => handleDelete(account.id)}
            className="text-red-400 hover:text-red-300 transition-colors"
          >
            <Trash2 size={16} />
          </button>
        </div>
      )
    }
  ];

  const handleAdd = () => {
    dispatch(setEditingAccount(null));
    dispatch(setShowModal(true));
  };

  const handleEdit = (account: Account) => {
    dispatch(setEditingAccount(account));
    dispatch(setShowModal(true));
  };

  const handleDelete = (accountId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce compte ?')) {
      dispatch(deleteAccount(accountId))
        .unwrap()
        .then(() => dispatch(fetchAccounts()))
        .catch((err) => alert('Erreur lors de la suppression: ' + (err || 'Erreur inconnue')));
    }
  };

  const handleSubmit = (formData: any) => {
    if (editingAccount) {
      dispatch(updateAccount({ id: editingAccount.id, data: formData }))
        .unwrap()
        .then(() => dispatch(fetchAccounts()))
        .catch((err) => alert('Erreur lors de la mise à jour: ' + (err || 'Erreur inconnue')));
    } else {
      dispatch(createAccount(formData))
        .unwrap()
        .then(() => dispatch(fetchAccounts()))
        .catch((err) => alert('Erreur lors de la création: ' + (err || 'Erreur inconnue')));
    }

    dispatch(setShowModal(false));
    dispatch(setEditingAccount(null));
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(accounts, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `plan-comptable-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (file.name.toLowerCase().endsWith('.pdf')) {
      const formData = new FormData();
      formData.append('file', file);
      try {
        await dispatch(importPcgFromPdf(formData)).unwrap();
        dispatch(fetchAccounts());
        alert('Plan comptable importé avec succès !');
      } catch (err: any) {
        alert("Erreur lors de l'import PDF : " + err);
      }
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const importedAccounts = JSON.parse(e.target?.result as string);
          localStorage.setItem('accounts', JSON.stringify(importedAccounts));
          dispatch(fetchAccounts());
          alert('Plan comptable importé avec succès !');
        } catch {
          alert("Erreur lors de l'importation du fichier");
        }
      };
      reader.readAsText(file);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-100">Plan Comptable Général</h1>
          <p className="text-gray-400 mt-1">
            Gérez vos comptes comptables ({accounts.length} comptes)
          </p>
        </div>

        <div className="flex items-center space-x-3 mt-4 sm:mt-0">
          <label className="cursor-pointer">
            <input
              type="file"
              accept=".json,.pdf"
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
            Exporter
          </Button>

          <Button onClick={handleAdd}>
            <Plus size={16} className="mr-2" />
            Nouveau compte
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7].map(classe => {
          const classeAccounts = accounts.filter(acc => acc.classe === classe);
          const classeTotal = classeAccounts.reduce((sum, acc) => sum + acc.soldeInitial, 0);
          
          return (
            <div key={classe} className="card p-4">
              <h3 className="font-semibold text-gray-200">Classe {classe}</h3>
              <p className="text-2xl font-bold text-amber-400 mt-2">
                {formatCurrency(classeTotal)}
              </p>
              <p className="text-gray-400 text-sm">
                {classeAccounts.length} compte{classeAccounts.length !== 1 ? 's' : ''}
              </p>
            </div>
          );
        })}
      </div>

      <Table
        data={accounts}
        columns={columns}
        searchPlaceholder="Rechercher par numéro ou nom..."
        itemsPerPage={15}
      />

      <Modal
        isOpen={showModal}
        onClose={() => {
          dispatch(setShowModal(false));
          dispatch(setEditingAccount(null));
        }}
        title={editingAccount ? 'Modifier le compte' : 'Nouveau compte'}
        size="lg"
      >
        <AccountForm
          account={editingAccount || undefined}
          onSubmit={handleSubmit}
          onCancel={() => {
            dispatch(setShowModal(false));
            dispatch(setEditingAccount(null));
          }}
        />
      </Modal>
    </div>
  );
};

export default PCG;