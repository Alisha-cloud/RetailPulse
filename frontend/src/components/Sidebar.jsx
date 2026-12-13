
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  Package,
  Warehouse,
  ChartNoAxesCombined,
  IndianRupee,
  ChartBar,
  Settings,
  Store,
  RefreshCcw,
  X,
} from "lucide-react";

const navigation = [
  {
    label: "OVERVIEW",
    items: [
      { name: "Dashboard", path: "/", icon: LayoutDashboard },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      { name: "Orders", path: "/orders", icon: ShoppingCart },
      { name: "Returns", path: "/returns", icon: RefreshCcw },
      { name: "Customers", path: "/customers", icon: Users },
      { name: "Products", path: "/products", icon: Package },
      { name: "Inventory", path: "/inventory", icon: Warehouse },
    ],
  },
  {
    label: "INSIGHTS",
    items: [
      {
        name: "Sales Analytics",
        path: "/analytics",
        icon: ChartNoAxesCombined,
      },
      {
        name: "Profitability",
        path: "/profitability",
        icon: IndianRupee,
      },
      { name: "Reports", path: "/reports", icon: ChartBar },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#14243A] text-white transition-transform duration-300 ease-in-out
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
        md:translate-x-0`}
    >
      {/* Brand */}
      <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500">
            <Store size={22} />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-wide">
              RetailPulse
            </h1>
            <p className="text-xs text-slate-400">
              Business Intelligence
            </p>
          </div>
        </div>

        {/* Mobile Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="rounded-lg p-2 text-slate-300 hover:bg-white/10 md:hidden"
        >
          <X size={21} />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-7">
        {navigation.map((group) => (
          <div key={group.label}>
            <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.18em] text-slate-400">
              {group.label}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                        isActive
                          ? "bg-emerald-500 text-white shadow-lg shadow-emerald-900/20"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`
                    }
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    {item.name}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="shrink-0 border-t border-white/10 p-4">
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-300 hover:bg-white/10"
        >
          <Settings size={18} />
          Settings
        </button>

        <p className="px-3 pt-3 text-xs text-slate-500">
          RetailPulse v1.0
        </p>
      </div>
    </aside>
  );
}
