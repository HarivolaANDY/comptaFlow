import React from 'react';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import Button from './Button';

interface ErrorBannerProps {
  message: string;
  onRetry: () => void;
}

const ErrorBanner: React.FC<ErrorBannerProps> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex items-start justify-between gap-3 bg-red-900 border border-red-700 text-red-100 px-4 py-3 rounded-lg"
  >
    <div className="flex items-start space-x-3">
      <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-red-300" />
      <p className="text-sm">{message}</p>
    </div>
    <Button variant="secondary" size="sm" onClick={onRetry}>
      <RefreshCcw size={14} className="mr-2" />
      Réessayer
    </Button>
  </div>
);

export default ErrorBanner;
