import { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, ListChecks, FileText, Users,
  LogOut, Building2, Menu, X, Zap,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true, roles: ["admin", "supervisor", "agent"] },
  { to: "/fila", label: "Fila do Dia", icon: ListChecks, roles: ["admin", "supervisor", "agent"] },
  { to: "/titulos", label: "Títulos", icon: FileText, roles: ["admin", "supervisor"] },
  { to: "/clientes", label: "Clientes", icon: Building2, roles: ["admin", "supervisor"] },
  { to: "/integracao", label: "Integração SGG", icon: Zap, roles: ["admin"] },
  { to: "/usuarios", label: "Usuários", icon: Users, roles: ["admin"] },
];

const roleLabel: Record<string, string> = {
  admin: "Admin",
  supervisor: "Supervisor",
  agent: "Cobrador",
};

interface SidebarContentProps {
  visibleItems: typeof navItems;
  initials: string;
  role: string;
  profileName: string | null | undefined;
  onNav: () => void;
  onSignOut: () => void;
}

function SidebarContent({ visibleItems, initials, role, profileName, onNav, onSignOut }: SidebarContentProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
          <Building2 className="w-4 h-4 text-primary-foreground" />
        </div>
        <div className="min-w-0">
          <p className="text-white font-bold text-sm leading-none truncate">CRM de Cobrança</p>
          <p className="text-xs mt-0.5" style={{ color: "hsl(var(--sidebar-foreground) / 0.5)" }}>SGG v3</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--sidebar-foreground) / 0.4)" }}>
          Menu
        </p>
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              onClick={onNav}
              className={({ isActive }) =>
                cn("sidebar-nav-item", isActive && "active")
              }
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1 truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* User */}
      <div className="px-3 py-4 border-t" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <div className="flex items-center gap-3 px-2 py-2 rounded-lg mb-2" style={{ background: "hsl(var(--sidebar-accent))" }}>
          <Avatar className="w-8 h-8">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-white truncate">{profileName}</p>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 mt-0.5 border-0" style={{ background: "hsl(var(--primary) / 0.2)", color: "hsl(var(--sidebar-primary))" }}>
              {roleLabel[role]}
            </Badge>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="sidebar-nav-item w-full text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = profile?.role ?? "agent";
  const visibleItems = navItems.filter((item) => item.roles.includes(role));

  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : profile?.email?.[0]?.toUpperCase() ?? "?";

  const profileName = profile?.full_name ?? profile?.email;

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const sidebarProps: SidebarContentProps = {
    visibleItems,
    initials,
    role,
    profileName,
    onNav: () => setSidebarOpen(false),
    onSignOut: handleSignOut,
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 flex-shrink-0 flex-col" style={{ background: "hsl(var(--sidebar-background))" }}>
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 flex flex-col animate-slide-in" style={{ background: "hsl(var(--sidebar-background))" }}>
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-4 text-white/60 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent {...sidebarProps} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar (mobile) */}
        <header className="lg:hidden flex items-center gap-3 px-4 h-14 border-b bg-card flex-shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="text-foreground">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm">CRM SGG v3</span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
