
import { Bell, Search } from "lucide-react";
import Sidebar from "../components/Sidebar";

export default function MainLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#F6F8FA]">
      <Sidebar />

      <div className="ml-64 min-h-screen">
        <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-8">
          <div>
            <p className="text-xs text-slate-500">
              Retail Management / Analytics
            </p>
            <h2 className="text-lg font-semibold text-slate-800">
              Business Workspace
            </h2>
          </div>

          <div className="flex items-center gap-5">
            <div className="hidden items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 md:flex">
              <Search size={17} className="text-slate-400" />
              <input
                placeholder="Search..."
                className="w-40 bg-transparent text-sm outline-none"
              />
            </div>

            <button
              aria-label="Notifications"
              className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            >
              <Bell size={20} />
            </button>

            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#14243A] text-sm font-semibold text-white">
              RP
            </div>
          </div>
        </header>

        <main className="p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
