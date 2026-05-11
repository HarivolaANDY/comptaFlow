import React from 'react';
import { Calendar } from 'lucide-react';
import { DateRange } from '../../types/accounting';

interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  label?: string;
}

const DateRangePicker: React.FC<DateRangePickerProps> = ({
  value,
  onChange,
  label = 'Période'
}) => {
  const presets = [
    { label: 'Aujourd\'hui', getValue: () => {
      const today = new Date().toISOString().split('T')[0];
      return { start: today, end: today };
    }},
    { label: 'Ce mois', getValue: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
      return { start, end };
    }},
    { label: 'Ce trimestre', getValue: () => {
      const now = new Date();
      const quarter = Math.floor(now.getMonth() / 3);
      const start = new Date(now.getFullYear(), quarter * 3, 1).toISOString().split('T')[0];
      const end = new Date(now.getFullYear(), quarter * 3 + 3, 0).toISOString().split('T')[0];
      return { start, end };
    }},
    { label: 'Cette année', getValue: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0];
      const end = new Date(now.getFullYear(), 11, 31).toISOString().split('T')[0];
      return { start, end };
    }}
  ];

  return (
    <div className="space-y-4 ">
      <label className="block text-sm font-medium text-gray-400">
        {label}
      </label>
      
      <div className="flex flex-wrap gap-2 mb-4">
        {presets.map((preset) => (
          <button
            key={preset.label}
            onClick={() => onChange(preset.getValue())}
            className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-md transition-colors text-gray-800"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1 ">
            Date de début
          </label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="date"
              value={value.start}
              onChange={(e) => onChange({ ...value, start: e.target.value })}
              className="pl-10  input-field border-b-2 border-amber-500 "
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-1">
            Date de fin
          </label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="date"
              value={value.end}
              onChange={(e) => onChange({ ...value, end: e.target.value })}
              className="pl-10  input-field border-b-2 border-amber-500 "
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DateRangePicker;