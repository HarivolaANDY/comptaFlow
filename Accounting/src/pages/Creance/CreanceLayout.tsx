import React from 'react';
import { Users, FileText, CheckCircle } from 'lucide-react';
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom';

const tabs = [
  {
    name: 'Clients',
    path: '/creance/clients',
    icon: Users,
  },
  {
    name: 'Factures',
    path: '/creance/factures',
    icon: FileText,
  },
  {
    name: 'Factures payées',
    path: '/creance/factures-payees',
    icon: CheckCircle,
  },
];

const CreanceLayout: React.FC = () => {
  const location = useLocation();

  // Redirect from /creance to /creance/clients
  if (location.pathname === '/creance' || location.pathname === '/creance/') {
    return <Navigate to="/creance/clients" replace />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-100">Créance</h1>
        <p className="text-gray-400 mt-1">
          Gestion des clients, factures et encaissements
        </p>
      </div>

      {/* Tabs Navigation */}
      <div className="flex bg-gray-800 border border-gray-700 rounded-lg p-1">
        {tabs.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            className={({ isActive }) => `
              flex items-center px-4 py-2.5 text-sm font-medium rounded-md transition-all
              ${isActive
                ? 'bg-amber-500 text-gray-900 shadow-sm'
                : 'text-gray-300 hover:text-amber-400 hover:bg-gray-700'
              }
            `}
          >
            <tab.icon size={16} className="mr-2" />
            {tab.name}
          </NavLink>
        ))}
      </div>

      {/* Content */}
      <Outlet />
    </div>
  );
};

export default CreanceLayout;
