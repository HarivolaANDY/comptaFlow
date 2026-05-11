import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  BookOpen, 
  FileText, 
  TrendingUp, 
  Settings, 
  BarChart3,
  Menu,
  X
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onToggle }) => {
  const navigation = [
    { name: 'Journal', href: '/journal', icon: BookOpen },
    { name: 'Grand Livre', href: '/grand-livre', icon: FileText },
    { name: 'Balance', href: '/balance', icon: TrendingUp },
    { name: 'Plan Comptable', href: '/pcg', icon: Settings },
    { name: 'États Financiers', href: '/bilan', icon: BarChart3 },
  ];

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
            {navigation.map((item) => (
              <li key={item.name}>
                <NavLink
                  to={item.href}
                  className={({ isActive }) => `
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
                  {item.name}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
};

export default Sidebar;