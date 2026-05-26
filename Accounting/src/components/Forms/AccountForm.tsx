import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '../UI/Button';
import { Account } from '../../types/accounting';

const accountSchema = z.object({
  numero: z.string().min(3, 'Le numéro doit contenir au moins 3 caractères'),
  intitule: z.string().min(3, 'L\'intitulé doit contenir au moins 3 caractères'),
  classe: z.number().min(1).max(8),
  type: z.enum(['Actif', 'Passif', 'Charge', 'Produit', 'TVA', 'Actif/Passif']),
  nature: z.string().optional(),
  soldeInitial: z.number().default(0)
});

type AccountFormData = z.infer<typeof accountSchema>;

interface AccountFormProps {
  account?: Account;
  onSubmit: (data: AccountFormData) => void;
  onCancel: () => void;
}

const AccountForm: React.FC<AccountFormProps> = ({ account, onSubmit, onCancel }) => {
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<AccountFormData>({
    resolver: zodResolver(accountSchema),
    defaultValues: account ? {
      numero: account.numero,
      intitule: account.intitule,
      classe: account.classe,
      type: account.type,
      nature: account.nature,
      soldeInitial: account.soldeInitial
    } : {
      soldeInitial: 0
    }
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Numéro de compte *
          </label>
          <input
            {...register('numero')}
            type="text"
            // className="w-full input-field"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"

            placeholder="Ex: 411000"
          />
          {errors.numero && (
            <p className="text-red-500 text-sm mt-1">{errors.numero.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Classe *
          </label>
          <select
            {...register('classe', { valueAsNumber: true })}
            // className="w-full input-field"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900 [&:invalid]:text-gray-400"
            required
            defaultValue=""
          >
            <option value="" disabled hidden  >Sélectionner une classe</option>
            {[1, 2, 3, 4, 5, 6, 7].map(classe => (
              <option key={classe} value={classe} className="text-gray-900">Classe {classe} </option>
            ))}
          </select>
          {errors.classe && (
            <p className="text-red-500 text-sm mt-1">{errors.classe.message}</p>
          )}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-400 mb-1">
          Intitulé *
        </label>
        <input
          {...register('intitule')}
          type="text"
          // className="w-full input-field"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
          placeholder="Nom du compte"
        />
        {errors.intitule && (
          <p className="text-red-500 text-sm mt-1">{errors.intitule.message}</p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Type *
          </label>
          <select
            {...register('type')}
            // className="w-full input-field"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900 [&:invalid]:text-gray-400"
            required
            defaultValue=""
          >
            <option value="" disabled hidden>Sélectionner un type</option>
            <option value="Actif" className='text-gray-900'>Actif</option>
            <option value="Passif" className='text-gray-900'>Passif</option>
            <option value="Charge" className='text-gray-900'>Charge</option>
            <option value="Produit" className='text-gray-900'>Produit</option>
            <option value="TVA" className='text-gray-900'>TVA</option>
            <option value="Actif/Passif" className='text-gray-900'>Actif/Passif</option>
          </select>
          {errors.type && (
            <p className="text-red-500 text-sm mt-1">{errors.type.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Solde initial
          </label>
          <input
            {...register('soldeInitial', { valueAsNumber: true })}
            type="number"
            step="0.01"
            // className="w-full input-field"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="0.00"
          />
          {errors.soldeInitial && (
            <p className="text-red-500 text-sm mt-1">{errors.soldeInitial.message}</p>
          )}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-400 mb-1">
          Nature (optionnel)
        </label>
        <input
          {...register('nature')}
          type="text"
          // className="w-full input-field"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
          placeholder="Ex: Immobilisation, Créance, etc."
        />
      </div>

      <div className="flex justify-end space-x-3 pt-4">
        <Button variant="secondary" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit">
          {account ? 'Modifier' : 'Créer'}
        </Button>
      </div>
    </form>
  );
};

export default AccountForm;