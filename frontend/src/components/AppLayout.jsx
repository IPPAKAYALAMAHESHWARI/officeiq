import { useState } from "react";
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate
} from "react-router-dom";

import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CalendarDays,
  Bot,
  Briefcase,
  MessageCircle,
  LogOut,
  Menu,
  X,
  ShieldCheck
} from "lucide-react";

import "./AppLayout.css";

const menuItems = [
    { label: "Projects", path: "/projects", icon: Briefcase, roles: ["Admin", "HR", "Manager", "Employee"] },
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard, roles: ["Admin", "HR", "Manager", "Employee"] },
  { label: "Employees", path: "/employees", icon: Users, roles: ["Admin", "HR"] },
  { label: "Attendance", path: "/attendance", icon: CalendarCheck, roles: ["Admin", "HR", "Manager", "Employee"] },
  { label: "Leave Management", path: "/leave", icon: CalendarDays, roles: ["Admin", "HR", "Manager", "Employee"] },
  { label: "AI Assistant", path: "/assistant", icon: Bot, roles: ["Admin", "HR", "Manager", "Employee"] },
  { label: "Payroll Management", path: "/payroll", icon: Briefcase, roles: ["Admin", "HR", "Manager", "Employee"] },
  { label: "Recruitment", path: "/recruitment", icon: Users, roles: ["Admin", "Manager", "HR"] },
  { label: "Communication", path: "/communication", icon: MessageCircle, roles: ["HR", "Manager", "Employee"] },
  { label: "Password Reset Requests", path: "/password-reset-requests", icon: ShieldCheck, roles: ["Admin"] }
];

function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const role = user.role || "Employee";

  const currentPage = menuItems.find(
    item => item.path === location.pathname
  );

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/");
  };

  return (
    <div className="app-layout">

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`app-sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>

        <div className="app-brand">

          <div className="app-brand-icon">
            <Briefcase size={23} />
          </div>

          <h2>
            Office<span>IQ</span>
          </h2>

          <button
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={21} />
          </button>

        </div>

        <p className="app-menu-label">WORKSPACE</p>

        <nav className="app-nav">

          {menuItems
            .filter(item => item.roles.includes(role))
            .map(item => {

              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `app-nav-link ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}

        </nav>

        <div className="app-sidebar-footer">

          <div className="app-user">

            <div className="app-user-avatar">
              {(user.name || "U").charAt(0).toUpperCase()}
            </div>

            <div className="app-user-info">
              <strong>{user.name || "User"}</strong>
              <span>{role}</span>
            </div>

          </div>

          <button
            className="app-logout"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>

        </div>

      </aside>

      <main className="app-main">

        <header className="app-topbar">

          <button
            className="app-menu-toggle"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={22} />
          </button>

          <div className="app-page-heading">
            <h1>{currentPage?.label || "OfficeIQ"}</h1>
            <p>Welcome to your workspace</p>
          </div>

          <div className="app-topbar-user">

            <div className="app-user-avatar">
              {(user.name || "U").charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{user.name || "User"}</strong>
              <span>{role}</span>
            </div>

          </div>

        </header>

        <section className="app-page-content">
          <Outlet />
        </section>

      </main>

    </div>
  );
}

export default AppLayout;
