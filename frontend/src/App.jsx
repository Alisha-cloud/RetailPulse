
import { BrowserRouter, Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import Returns from "./pages/Returns";
import Inventory from "./pages/Inventory";

function ComingSoon({ title }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-10">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">
        This module is scheduled for the next development stage.
      </p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MainLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/returns" element={<Returns />} />

          <Route path="/customers" element={<ComingSoon title="Customer Management" />} />
          <Route path="/products" element={<ComingSoon title="Product Catalogue" />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/analytics" element={<ComingSoon title="Sales Analytics" />} />
          <Route path="/profitability" element={<ComingSoon title="Profitability Analysis" />} />
          <Route path="/reports" element={<ComingSoon title="Business Reports" />} />
        </Routes>
      </MainLayout>
    </BrowserRouter>
  );
}
