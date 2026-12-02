import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBannerProps {
  message: string;
}

const ErrorBanner: React.FC<ErrorBannerProps> = ({ message }) => (
  <div
    role="alert"
    className="flex items-start space-x-3 bg-red-900 border border-red-700 text-red-100 px-4 py-3 rounded-lg"
  >
    <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-red-300" />
    <p className="text-sm">{message}</p>
  </div>
);

export default ErrorBanner;
