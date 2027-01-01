import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import AiChatbot from './AiChatbot';

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleToggle = () => {
    if (window.innerWidth < 992) {
      setMobileOpen((prev) => !prev);
    } else {
      setCollapsed((prev) => !prev);
    }
  };

  return (
    <div className="erp-wrapper">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={`erp-main ${collapsed ? 'collapsed' : ''}`}>
        <Topbar onToggleSidebar={handleToggle} />
        <main className="erp-content">
          <Outlet />
        </main>
      </div>
      <AiChatbot />
    </div>
  );
}
