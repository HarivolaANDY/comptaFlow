import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  BookOpen, 
  FileText, 
  TrendingUp, 
  Settings, 
  BarChart3,
  Receipt,
  Menu,
  X
} from 'lucide-react';
import { useAppSelector } from '../../hooks/redux';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onToggle }) => {
  const location = useLocation();

  // Count unpaid invoices for the badge
  const unpaidCount = useAppSelector(state =>
    state.invoices.invoices.filter(inv => inv.status === 'Impayé').length
  );

  // Dynamically point Créance to the currently active tab, or default to clients
  const isOnCreance = location.pathname.startsWith('/creance');
  const creanceHref = isOnCreance ? location.pathname : '/creance/clients';

  const navigation = [
    { name: 'Journal', href: '/journal', icon: BookOpen },
    { name: 'Grand Livre', href: '/grand-livre', icon: FileText },
    { name: 'Balance', href: '/balance', icon: TrendingUp },
    { name: 'Plan Comptable', href: '/pcg', icon: Settings },
    { name: 'Créance', href: creanceHref, icon: Receipt, badge: unpaidCount },
    { name: 'États Financiers', href: '/bilan', icon: BarChart3 },
  ] as const;

  const isActiveLink = (href: string) => {
    // For Créance, check pathname prefix so all sub-tabs are highlighted
    if (href.startsWith('/creance')) {
      return location.pathname.startsWith('/creance');
    }
    return location.pathname === href;
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed top-0 left-0 h-screen bg-gray-900 border-r border-gray-700 text-gray-100 z-50 transition-transform duration-300 ease-in-out
        ${
          isOpen ? 'translate-x-0' : '-translate-x-full'}
        lg:translate-x-0 lg:static lg:z-auto
        w-64
      `}
      >
        <div className="flex items-center justify-between h-[70px] p-4 border-b border-gray-700">
          <h1 className="text-xl font-bold text-amber-400">ComptaFlow</h1>
          <button
            onClick={onToggle}
            className="lg:hidden text-gray-400 hover:text-amber-400 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="mt-8">
          <ul className="space-y-2">
            {navigation.map((item) => {
              const isActive = isActiveLink(item.href);
              return (
                <li key={item.name}>
                  <NavLink
                    to={item.href}
                    className={`
                      flex items-center px-4 py-3 text-sm font-medium rounded-lg mx-3 transition-colors
                      ${isActive 
                        ? 'bg-amber-500 text-gray-900' 
                        : 'text-gray-300 hover:text-amber-400 hover:bg-gray-800'
                      }
                    `}
                    onClick={() => {
                      if (window.innerWidth < 1024) {
                        onToggle();
                      }
                    }}
                  >
                    <item.icon className="mr-3 h-5 w-5" />
                    <span className="flex-1">{item.name}</span>
                    {'badge' in item && item.badge != null && item.badge > 0 && (
                      <span className={`
                        ml-auto px-2 py-0.5 text-xs font-bold rounded-full
                        ${isActive
                          ? 'bg-gray-900 text-amber-400'
                          : 'bg-red-900 bg-opacity-60 text-red-300 border border-red-700'
                        }
                      `}>
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </>
  );
};

export default Sidebar;