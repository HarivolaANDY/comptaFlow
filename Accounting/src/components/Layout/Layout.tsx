import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  return (
    <div className="min-h-screen bg-gray-900">
      <Sidebar isOpen={sidebarOpen} onToggle={toggleSidebar} />
      
      <div className="transition-all max-h-screen fixed top-0 right-0 bottom-0 left-0 duration-300 lg:ml-64">
        <Header onSidebarToggle={toggleSidebar} />
        <main className="p-4 md:p-6 lg:p-8 overflow-auto max-h-[calc(100vh-70px)]">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;