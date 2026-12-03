import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import Button from '../UI/Button';
import Modal from '../UI/Modal';
import AccountForm from './AccountForm';
import { Account, JournalEntry, TransactionLine, type AccountPayload, type EntryPayload } from '../../types/accounting';
import { validateEntry } from '../../utils/calculations';

const entrySchema = z.object({
  date: z.string().min(1, 'Date requise'),
  libelle: z.string().min(3, 'Libellé requis'),
  reference: z.string().optional(),
  numeroEcriture: z.string().min(1, 'Numéro d\'écriture requis'),
  nature: z.string().optional()
});

type EntryFormData = z.infer<typeof entrySchema>;

type FormLine = Omit<TransactionLine, 'id'>;

const emptyLine = (): FormLine => ({
  accountId: '',
  accountNumber: '',
  accountName: '',
  calculatedAmount: 0,
  percentage: 0
});

// L'identifiant d'une ligne existante ne doit pas être réutilisé par le
// formulaire : on le retire champ par champ plutôt que par un cast.
const withoutId = (line: TransactionLine): FormLine => ({
  accountId: line.accountId,
  accountNumber: line.accountNumber,
  accountName: line.accountName,
  debit: line.debit,
  credit: line.credit,
  calculatedAmount: line.calculatedAmount,
  percentage: line.percentage,
  nature: line.nature,
  allocations: line.allocations
});

interface EntryFormProps {
  accounts: Account[];
  entry?: JournalEntry;
  onSubmit: (entry: EntryPayload) => void;
  onCancel: () => void;
  onAccountCreate: (account: AccountPayload) => void;
}

const EntryForm: React.FC<EntryFormProps> = ({ accounts, entry, onSubmit, onCancel, onAccountCreate }) => {
  const [debitLines, setDebitLines] = useState<FormLine[]>(
    entry?.lines.filter(line => line.debit).map(withoutId) ?? [emptyLine()]
  );

  const [creditLines, setCreditLines] = useState<FormLine[]>(
    entry?.lines.filter(line => line.credit).map(withoutId) ?? [emptyLine()]
  );

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [currentLineType, setCurrentLineType] = useState<'debit' | 'credit'>('debit');
  const [currentLineIndex, setCurrentLineIndex] = useState<number>(0);

  // Le numéro par défaut dépend de l'horloge : on le tire une fois par
  // ouverture du formulaire (initialiseur paresseux), pas à chaque rendu.
  const [defaultNumeroEcriture] = useState(() => `ECR${Date.now().toString().slice(-6)}`);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<EntryFormData>({
    resolver: zodResolver(entrySchema),
    defaultValues: entry ? {
      date: entry.date,
      libelle: entry.libelle,
      reference: entry.reference,
      numeroEcriture: entry.numeroEcriture,
      nature: entry.nature
    } : {
      date: new Date().toISOString().split('T')[0],
      numeroEcriture: defaultNumeroEcriture
    }
  });

  const addDebitLine = () => {
    setDebitLines([...debitLines, {
      accountId: '',
      accountNumber: '',
      accountName: '',
      calculatedAmount: 0,
      percentage: 0
    }]);
  };

  const addCreditLine = () => {
    setCreditLines([...creditLines, {
      accountId: '',
      accountNumber: '',
      accountName: '',
      calculatedAmount: 0,
      percentage: 0
    }]);
  };

  const removeDebitLine = (index: number) => {
    setDebitLines(debitLines.filter((_, i) => i !== index));
  };

  const removeCreditLine = (index: number) => {
    setCreditLines(creditLines.filter((_, i) => i !== index));
  };

  const updateDebitLine = (index: number, updates: Partial<Omit<TransactionLine, 'id'>>) => {
    const newLines = [...debitLines];
    newLines[index] = { ...newLines[index], ...updates };

    // Update account info when account changes
    if (updates.accountId) {
      const account = accounts.find(acc => acc.id === updates.accountId);
      if (account) {
        newLines[index].accountNumber = account.numero;
        newLines[index].accountName = account.intitule;
      }
    }

    // Calculate amount from percentage and calculatedAmount
    if (updates.percentage !== undefined || updates.calculatedAmount !== undefined) {
      const calculatedAmount = updates.calculatedAmount ?? newLines[index].calculatedAmount ?? 0;
      const percentage = updates.percentage ?? newLines[index].percentage ?? 0;

      if (calculatedAmount > 0 && percentage > 0) {
        newLines[index].debit = (calculatedAmount * percentage) / 100;
      }
    }

    setDebitLines(newLines);
  };

  const updateCreditLine = (index: number, updates: Partial<Omit<TransactionLine, 'id'>>) => {
    const newLines = [...creditLines];
    newLines[index] = { ...newLines[index], ...updates };

    // Update account info when account changes
    if (updates.accountId) {
      const account = accounts.find(acc => acc.id === updates.accountId);
      if (account) {
        newLines[index].accountNumber = account.numero;
        newLines[index].accountName = account.intitule;
      }
    }

    // Calculate amount from percentage and calculatedAmount
    if (updates.percentage !== undefined || updates.calculatedAmount !== undefined) {
      const calculatedAmount = updates.calculatedAmount ?? newLines[index].calculatedAmount ?? 0;
      const percentage = updates.percentage ?? newLines[index].percentage ?? 0;

      if (calculatedAmount > 0 && percentage > 0) {
        newLines[index].credit = (calculatedAmount * percentage) / 100;
      }
    }

    setCreditLines(newLines);
  };

  const handleCreateAccount = (lineType: 'debit' | 'credit', lineIndex: number) => {
    setCurrentLineType(lineType);
    setCurrentLineIndex(lineIndex);
    setShowAccountModal(true);
  };

  const handleAccountCreated = (accountData: Omit<Account, 'id' | 'createdAt' | 'updatedAt'>) => {
    onAccountCreate(accountData);
    setShowAccountModal(false);

    // The account will be available in the next render, so we'll update the line then
    setTimeout(() => {
      const newAccount = accounts.find(acc => acc.numero === accountData.numero);
      if (newAccount) {
        if (currentLineType === 'debit') {
          updateDebitLine(currentLineIndex, { accountId: newAccount.id });
        } else {
          updateCreditLine(currentLineIndex, { accountId: newAccount.id });
        }
      }
    }, 100);
  };

  // Combine all lines for validation
  const allLines = [
    ...debitLines.map(line => ({ ...line, credit: undefined })),
    ...creditLines.map(line => ({ ...line, debit: undefined }))
  ];

  const validation = validateEntry(allLines as TransactionLine[]);
  const totalDebit = debitLines.reduce((sum, line) => sum + (line.debit || 0), 0);
  const totalCredit = creditLines.reduce((sum, line) => sum + (line.credit || 0), 0);

  const handleFormSubmit = (data: EntryFormData) => {
    if (!validation.isValid) {
      return;
    }

    // Prépare les données au format attendu par l'API Django
    const formattedData = {
      ...data,
      lines: allLines.map(line => ({
        account: line.accountId,  // ID du compte (clé étrangère pour Django)
        debit: line.debit || null,
        credit: line.credit || null,
        calculatedAmount: line.calculatedAmount || 0,
        percentage: line.percentage || 0,
        nature: line.nature || null
      }))
    };

    // Envoi au parent qui déclenchera le createEntry thunk
    onSubmit(formattedData);
  };

  const renderLineSection = (
    lines: Omit<TransactionLine, 'id'>[],
    updateLine: (index: number, updates: Partial<Omit<TransactionLine, 'id'>>) => void,
    removeLine: (index: number) => void,
    addLine: () => void,
    type: 'debit' | 'credit',
    title: string
  ) => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-lg font-medium text-gray-900">{title}</h4>
        <Button type="button" onClick={addLine} size="sm">
          <Plus size={16} className="mr-2" />
          Ajouter une ligne
        </Button>
      </div>

      <div className="space-y-3">
        {lines.map((line, index) => (
          <div key={index} className="border border-gray-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-600">
                Ligne {type} {index + 1}
              </span>
              {lines.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  className="text-red-500 hover:text-red-700"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Compte *
                </label>
                <div className="flex space-x-2">
                  <select
                    value={line.accountId}
                    onChange={(e) => updateLine(index, { accountId: e.target.value })}
                    className=" w-full flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900 [&:invalid]:text-gray-400"
                    required
                    defaultValue=""
                  >
                    <option value="" >Sélectionner un compte</option>
                    {accounts.map(account => (
                      <option key={account.id} value={account.id} className='text-gray-900'>
                        {account.numero} - {account.intitule}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleCreateAccount(type, index)}
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Montant {type === 'debit' ? 'Débit' : 'Crédit'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={type === 'debit' ? (line.debit || '') : (line.credit || '')}
                  onChange={(e) => {
                    const amount = e.target.value ? parseFloat(e.target.value) : undefined;
                    updateLine(index, type === 'debit'
                      ? { debit: amount }
                      : { credit: amount }
                    );
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Montant à calculer
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={line.calculatedAmount || ''}
                  onChange={(e) => {
                    const amount = e.target.value ? parseFloat(e.target.value) : 0;
                    updateLine(index, { calculatedAmount: amount });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pourcentage (1% - 100%)
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={line.percentage || ''}
                  onChange={(e) => {
                    const percent = e.target.value ? parseFloat(e.target.value) : 0;
                    updateLine(index, { percentage: percent });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
                  placeholder="Ex: 20"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nature (optionnel)
              </label>
              <input
                type="text"
                value={line.nature || ''}
                onChange={(e) => updateLine(index, { nature: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
                placeholder="Description spécifique"
              />
            </div>

            {/* Show calculated result */}
            {line.calculatedAmount && line.percentage && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm text-blue-800">
                  Calcul automatique: {line.calculatedAmount} × {line.percentage}% = {((line.calculatedAmount * (line.percentage || 0)) / 100).toFixed(2)} Ar
                </p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
        {/* Basic Information */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">
              Date *
            </label>
            <input
              {...register('date')}
              type="date"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
            />
            {errors.date && (
              <p className="text-red-500 text-sm mt-1">{errors.date.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">
              Numéro d'écriture *
            </label>
            <input
              {...register('numeroEcriture')}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
              placeholder="Ex: ECR001"
            />
            {errors.numeroEcriture && (
              <p className="text-red-500 text-sm mt-1">{errors.numeroEcriture.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">
              Référence
            </label>
            <input
              {...register('reference')}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
              placeholder="Ex: FAC001"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Libellé *
          </label>
          <input
            {...register('libelle')}
            type="text"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="Description de l'opération"
          />
          {errors.libelle && (
            <p className="text-red-500 text-sm mt-1">{errors.libelle.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Nature de l'opération
          </label>
          <input
            {...register('nature')}
            type="text"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-gray-900"
            placeholder="Ex: Opération de vente, Achat de marchandises"
          />
        </div>

        {/* Debit and Credit Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-green-50 p-4 rounded-lg">
            {renderLineSection(
              debitLines,
              updateDebitLine,
              removeDebitLine,
              addDebitLine,
              'debit',
              'Écritures Débitrices'
            )}
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            {renderLineSection(
              creditLines,
              updateCreditLine,
              removeCreditLine,
              addCreditLine,
              'credit',
              'Écritures Créditrices'
            )}
          </div>
        </div>

        {/* Validation Summary */}
        <div className={`
          p-4 rounded-lg border-l-4 
          ${validation.isValid
            ? 'bg-green-50 border-green-400'
            : 'bg-red-50 border-red-400'
          }
        `}>
          <div className="flex items-center">
            <AlertCircle
              size={16}
              className={validation.isValid ? 'text-green-600' : 'text-red-600'}
            />
            <span className={`ml-2 text-sm font-medium ${validation.isValid ? 'text-green-800' : 'text-red-800'
              }`}>
              {validation.isValid ? 'Écriture équilibrée' : 'Écriture déséquilibrée'}
            </span>
          </div>

          <div className="mt-2 text-sm text-gray-600">
            <div className="flex justify-between">
              <span>Total Débit: {totalDebit.toFixed(2)} Ar</span>
              <span>Total Crédit: {totalCredit.toFixed(2)} Ar</span>
            </div>
            <div className="font-medium">
              Différence: {Math.abs(totalDebit - totalCredit).toFixed(2)} Ar
            </div>
          </div>

          {!validation.isValid && (
            <div className="mt-2">
              {validation.errors.map((error, index) => (
                <p key={index} className="text-red-700 text-sm">• {error}</p>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-3 pt-4">
          <Button variant="secondary" onClick={onCancel}>
            Annuler
          </Button>
          <Button
            type="submit"
            disabled={!validation.isValid}
            className={!validation.isValid ? 'opacity-50 cursor-not-allowed' : ''}
          >
            {entry ? 'Modifier' : 'Enregistrer'}
          </Button>
        </div>
      </form>

      {/* Account Creation Modal */}
      <Modal
        isOpen={showAccountModal}
        onClose={() => setShowAccountModal(false)}
        title="Créer un nouveau compte"
        size="lg"
      >
        <AccountForm
          onSubmit={handleAccountCreated}
          onCancel={() => setShowAccountModal(false)}
        />
      </Modal>
    </>
  );
};

export default EntryForm;