import React, { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown, Search } from 'lucide-react';

export interface TableColumn<T> {
  key: keyof T | string;
  label: React.ReactNode;
  sortable?: boolean;
  render?: (value: T[keyof T], row: T) => React.ReactNode;
  className?: string;
}

interface TableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  searchPlaceholder?: string;
  itemsPerPage?: number;
  className?: string;
}

// Accès à une colonne dont la clé n'est pas forcément déclarée sur T.
function fieldOf<T>(row: T, key: string): T[keyof T] {
  return row[key as keyof T];
}

// Même ordre que les comparaisons `<`/`>` d'origine, en restant typé.
function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const left = String(a ?? '');
  const right = String(b ?? '');
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function Table<T extends object>({
  data,
  columns,
  searchPlaceholder = 'Rechercher...',
  itemsPerPage = 10,
  className = ''
}: TableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: 'asc' | 'desc';
  } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const filteredData = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return data.filter(row =>
      Object.values(row as Record<string, unknown>).some(value =>
        String(value).toLowerCase().includes(term)
      )
    );
  }, [data, searchTerm]);

  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;

    const factor = sortConfig.direction === 'asc' ? 1 : -1;
    return [...filteredData].sort(
      (a, b) => factor * compareValues(fieldOf(a, sortConfig.key), fieldOf(b, sortConfig.key))
    );
  }, [filteredData, sortConfig]);

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedData.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedData, currentPage, itemsPerPage]);

  const totalPages = Math.ceil(sortedData.length / itemsPerPage);

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const renderValue = (column: TableColumn<T>, row: T) => {
    if (column.render) {
      return column.render(row[column.key as keyof T], row);
    }
    return String(row[column.key as keyof T] || '');
  };

  return (
    <div className={`card ${className}`}>
      <div className="p-4 border-b border-gray-700">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 w-full input-field"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="table-header">
            <tr>
              {columns.map((column) => {
                const isRightAligned = column.className?.includes('text-right');
                const isCenterAligned = column.className?.includes('text-center');
                const alignmentClass = isRightAligned
                  ? 'justify-end'
                  : isCenterAligned
                    ? 'justify-center'
                    : 'justify-start';
                const alignmentTextClass = isRightAligned
                  ? 'text-right'
                  : isCenterAligned
                    ? 'text-center'
                    : 'text-left';

                return (
                  <th
                    key={String(column.key)}
                    className={`px-4 py-3 text-xs font-medium uppercase tracking-wider ${alignmentTextClass} ${column.className || ''}`}
                  >
                    <div className={`flex items-center space-x-1 ${alignmentClass}`}>
                      <span>{column.label}</span>
                      {column.sortable && (
                        <button
                          onClick={() => handleSort(String(column.key))}
                          className="text-gray-400 hover:text-amber-400 transition-colors flex-shrink-0"
                        >
                          {sortConfig?.key === column.key && sortConfig.direction === 'asc' ? (
                            <ChevronUp size={14} />
                          ) : sortConfig?.key === column.key && sortConfig.direction === 'desc' ? (
                            <ChevronDown size={14} />
                          ) : (
                            <ChevronUp size={14} className="opacity-50" />
                          )}
                        </button>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-700">
            {paginatedData.map((row, index) => (
              <tr key={index} className="table-row">
                {columns.map((column) => {
                  const hasWhitespaceOverride = column.className?.includes('whitespace-');
                  const whitespaceClass = hasWhitespaceOverride ? '' : 'whitespace-nowrap';

                  return (
                    <td
                      key={String(column.key)}
                      className={`px-4 py-3 text-sm text-gray-100 ${whitespaceClass} ${column.className || ''}`}
                    >
                      {renderValue(column, row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-4 py-3 border-t border-gray-700 gap-4">
          <div className="text-sm text-gray-400">
            Affichage {((currentPage - 1) * itemsPerPage) + 1} à{' '}
            {Math.min(currentPage * itemsPerPage, sortedData.length)} sur{' '}
            {sortedData.length} résultats
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 text-sm bg-gray-700 border border-gray-600 text-gray-200 rounded disabled:opacity-50 hover:bg-gray-600 transition-colors"
            >
              Précédent
            </button>

            <span className="px-3 py-1 text-sm text-gray-300">
              Page {currentPage} sur {totalPages}
            </span>

            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 text-sm bg-gray-700 border border-gray-600 text-gray-200 rounded disabled:opacity-50 hover:bg-gray-600 transition-colors"
            >
              Suivant
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Table;
