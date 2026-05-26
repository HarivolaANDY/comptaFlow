import React from 'react';
import { Menu, Search, Download } from 'lucide-react';

interface HeaderProps {
  onSidebarToggle: () => void;
}

const Header: React.FC<HeaderProps> = ({ onSidebarToggle }) => {
  return (
    <header className="bg-gray-800 shadow-lg border-b h-[70px] flex items-center  border-gray-700">
      <div className="flex items-center justify-between w-full px-4">
        <div className="flex items-center">
          <button
            onClick={onSidebarToggle}
            className="text-gray-300 hover:text-amber-400 lg:hidden transition-colors"
          >
            <Menu size={24} />
          </button>
          
          <div className="ml-4 lg:ml-0">
            <h2 className="text-lg font-semibold text-gray-100">
              Gestion Comptable
            </h2>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <div className="relative hidden md:block">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
            {/* <input
              type="text"
              placeholder="Recherche globale..."
              className="pl-10 pr-4 py-2 w-64 input-field"
            /> */}
          </div>
          
          {/* <button className="btn-secondary flex items-center text-sm">
            <Download size={16} className="mr-2" />
            <span className="hidden sm:inline">Export</span>
          </button> */}
        </div>
      </div>
    </header>
  );
};

export default Header;