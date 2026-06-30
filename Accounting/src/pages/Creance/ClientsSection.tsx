import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Save, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'react-toastify';
import Table, { TableColumn } from '../../components/UI/Table';
import Modal from '../../components/UI/Modal';
import Button from '../../components/UI/Button';
import { Client } from '../../types/accounting';
import { useAppDispatch, useAppSelector } from '../../hooks/redux';
import { setShowClientModal, setEditingClient } from './redux/clientSlice';
import {
  fetchClients,
  createClient,
  updateClient,
} from './redux/clientAsyncThunk';

const clientSchema = z.object({
  accountNumber: z.string().min(3, 'Le numéro de compte doit contenir au moins 3 caractères'),
  accountName: z.string().min(3, "L'intitulé doit contenir au moins 3 caractères"),
  code: z.string().min(1, 'Le code est requis'),
  partnerName: z.string().min(2, 'Le nom du partenaire est requis'),
  partnerType: z.enum(['Client', 'Fournisseur']),
  email: z.string().email('Email invalide').or(z.literal('')).optional().default(''),
  phone: z.string().optional().default(''),
  address: z.string().optional().default(''),
  fiscalId: z.string().optional().default(''),
  status: z.enum(['Actif', 'Inactif']).default('Actif'),
});

type ClientFormData = z.infer<typeof clientSchema>;

// Inline editing row state
interface EditingRow {
  id: string;
  original: Client;
  current: Partial<Client>;
}

const ClientsSection: React.FC = () => {
  const dispatch = useAppDispatch();
  const { clients, showModal, editingClient, loading } = useAppSelector(state => state.clients);
  const [editingRow, setEditingRow] = useState<EditingRow | null>(null);

  const {
    register,
    handleSubmit: handleFormSubmit,
    reset,
    formState: { errors: formErrors }
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      partnerType: 'Client',
      email: '',
      phone: '',
      address: '',
      fiscalId: '',
      status: 'Actif',
    }
  });

  useEffect(() => {
    dispatch(fetchClients());
  }, [dispatch]);

  // Reset form when modal opens
  useEffect(() => {
    if (showModal && !editingClient) {
      reset();
    }
  }, [showModal, editingClient, reset]);

  const onSubmit = (data: ClientFormData) => {
    dispatch(createClient(data))
      .unwrap()
      .then(() => {
        toast.success('Client créé avec succès');
        dispatch(setShowClientModal(false));
      })
      .catch((err) => {
        toast.error(err || 'Erreur lors de la création du client');
      });
  };

  // Inline editing helpers
  const startEditing = (client: Client) => {
    setEditingRow({
      id: client.id,
      original: client,
      current: { ...client },
    });
  };

  const cancelEditing = () => {
    setEditingRow(null);
  };

  const updateEditingField = (field: keyof Client, value: any) => {
    if (!editingRow) return;
    setEditingRow(prev => ({
      ...prev!,
      current: { ...prev!.current, [field]: value },
    }));
  };

  const saveEditing = () => {
    if (!editingRow) return;
    // Only send changed fields
    const changedFields: Partial<Client> = {};
    const keys = Object.keys(editingRow.current) as (keyof Client)[];
    keys.forEach(key => {
      if (editingRow.current[key] !== editingRow.original[key]) {
        (changedFields as any)[key] = editingRow.current[key];
      }
    });
    if (Object.keys(changedFields).length > 0) {
      dispatch(updateClient({ id: editingRow.id, data: changedFields }))
        .unwrap()
        .then(() => {
          toast.success('Client modifié avec succès');
        })
        .catch((err) => {
          toast.error(err || 'Erreur lors de la modification du client');
        });
    }
    setEditingRow(null);
  };

  const columns: TableColumn<Client>[] = [
    {
      key: 'accountNumber',
      label: 'N° Compte',
      sortable: true,
      className: 'font-mono w-[110px] min-w-[110px] whitespace-nowrap',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.accountNumber || ''}
              onChange={(e) => updateEditingField('accountNumber', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-amber-400 font-mono">{value}</span>;
      },
    },
    {
      key: 'accountName',
      label: 'Intitulé',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.accountName || ''}
              onChange={(e) => updateEditingField('accountName', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-200">{value}</span>;
      },
    },
    {
      key: 'code',
      label: 'Code',
      sortable: true,
      className: 'font-mono',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.code || ''}
              onChange={(e) => updateEditingField('code', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-300">{value}</span>;
      },
    },
    {
      key: 'partnerName',
      label: 'Nom',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.partnerName || ''}
              onChange={(e) => updateEditingField('partnerName', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-200">{value}</span>;
      },
    },
    {
      key: 'partnerType',
      label: 'Type',
      sortable: true,
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <select
              value={editingRow.current.partnerType || 'Client'}
              onChange={(e) => updateEditingField('partnerType', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            >
              <option value="Client" className="text-gray-900">Client</option>
              <option value="Fournisseur" className="text-gray-900">Fournisseur</option>
            </select>
          );
        }
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
            value === 'Client'
              ? 'bg-emerald-900 bg-opacity-50 text-emerald-300 border border-emerald-700'
              : 'bg-orange-900 bg-opacity-50 text-orange-300 border border-orange-700'
          }`}>
            {value}
          </span>
        );
      },
    },
    {
      key: 'email',
      label: 'Email',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="email"
              value={editingRow.current.email || ''}
              onChange={(e) => updateEditingField('email', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-300 text-xs">{value || '-'}</span>;
      },
    },
    {
      key: 'phone',
      label: 'Téléphone',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.phone || ''}
              onChange={(e) => updateEditingField('phone', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-300">{value || '-'}</span>;
      },
    },
    {
      key: 'address',
      label: 'Adresse',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.address || ''}
              onChange={(e) => updateEditingField('address', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-400 text-xs max-w-[200px] block truncate" title={value || ''}>{value || '-'}</span>;
      },
    },
    {
      key: 'fiscalId',
      label: 'NIF',
      className: 'font-mono',
      render: (value, row) => {
        if (editingRow?.id === row.id) {
          return (
            <input
              type="text"
              value={editingRow.current.fiscalId || ''}
              onChange={(e) => updateEditingField('fiscalId', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            />
          );
        }
        return <span className="text-gray-300">{value || '-'}</span>;
      },
    },
    {
      key: 'status',
      label: 'Statut',
      sortable: true,
      render: (value: any, row) => {
        if (editingRow?.id === row.id) {
          return (
            <select
              value={editingRow.current.status || 'Actif'}
              onChange={(e) => updateEditingField('status', e.target.value)}
              className="w-full px-2 py-1 bg-gray-700 border border-gray-600 rounded text-sm text-gray-100"
            >
              <option value="Actif" className="text-gray-900">Actif</option>
              <option value="Inactif" className="text-gray-900">Inactif</option>
            </select>
          );
        }
        return (
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
            value === 'Actif'
              ? 'bg-emerald-900 bg-opacity-50 text-emerald-300 border border-emerald-700'
              : 'bg-red-900 bg-opacity-50 text-red-300 border border-red-700'
          }`}>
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
          <button
            onClick={() => startEditing(row)}
            className="text-amber-400 hover:text-amber-300 transition-colors"
            title="Modifier"
          >
            <Edit2 size={16} />
          </button>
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
            {clients.length} client{clients.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <Button onClick={() => {
            dispatch(setEditingClient(null));
            dispatch(setShowClientModal(true));
          }}>
            <Plus size={16} className="mr-2" />
            Nouveau client
          </Button>
        </div>
      </div>

      {/* Clients Table */}
      <Table
        data={clients}
        columns={columns}
        searchPlaceholder="Rechercher un client..."
        itemsPerPage={10}
      />

      {/* New Client Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          dispatch(setShowClientModal(false));
          dispatch(setEditingClient(null));
        }}
        title="Nouveau client"
        size="lg"
      >
        <form onSubmit={handleFormSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Numéro de compte *</label>
              <input
                {...register('accountNumber')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="Ex: 411000"
              />
              {formErrors.accountNumber && <p className="text-red-400 text-sm mt-1">{formErrors.accountNumber.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Intitulé du compte *</label>
              <input
                {...register('accountName')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="Ex: Clients"
              />
              {formErrors.accountName && <p className="text-red-400 text-sm mt-1">{formErrors.accountName.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Code *</label>
              <input
                {...register('code')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="Ex: CLT001"
              />
              {formErrors.code && <p className="text-red-400 text-sm mt-1">{formErrors.code.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Nom du partenaire *</label>
              <input
                {...register('partnerName')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="Nom du client/fournisseur"
              />
              {formErrors.partnerName && <p className="text-red-400 text-sm mt-1">{formErrors.partnerName.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Type de partenaire *</label>
              <select
                {...register('partnerType')}
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              >
                <option value="Client" className="text-gray-900">Client</option>
                <option value="Fournisseur" className="text-gray-900">Fournisseur</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Email</label>
              <input
                {...register('email')}
                type="email"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="email@exemple.com"
              />
              {formErrors.email && <p className="text-red-400 text-sm mt-1">{formErrors.email.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Numéro de téléphone</label>
              <input
                {...register('phone')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="+261 00 000 00 00"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Identifiant fiscal</label>
              <input
                {...register('fiscalId')}
                type="text"
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
                placeholder="NIF"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">Adresse</label>
            <textarea
              {...register('address')}
              className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-700 text-gray-100 focus:ring-2 focus:ring-amber-500"
              rows={2}
              placeholder="Adresse complète"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-700">
            <Button variant="secondary" onClick={() => {
              dispatch(setShowClientModal(false));
              dispatch(setEditingClient(null));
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

export default ClientsSection;
