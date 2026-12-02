import { useState } from "react";
import { Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import AdminLayout from "../components/layouts/AdminLayout";
import LoadingIndicator from "../components/common/LoadingIndicator";
import { getInvoices } from "../api/invoices";
import { useApiQuery } from "../hooks/useApiQuery";
import type { User } from "../types";

const emptyFilters = {
  customer: "",
  item: "",
  invoiceDate: "",
  dateFrom: "",
  dateTo: "",
  invoiceNumber: "",
  totalAmount: "",
};
const inputClass =
  "mt-1 block w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-zinc-700";

const displayMoney = (value: string, currency: string) => {
  const [whole, fraction = "00"] = value.split(".");
  return `${currency}${whole.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ","
  )}.${fraction.padEnd(2, "0")}`;
};

export default function InvoicesHistoryPage({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const canAccess = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  const [filters, setFilters] = useState(emptyFilters);
  const [activeFilters, setActiveFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const query = { ...activeFilters, page, pageSize: 10 };
  const { data, isLoading, error } = useApiQuery(
    `invoices:${JSON.stringify(query)}`,
    (signal) => getInvoices(query, signal),
    canAccess
  );
  const totalPages = Math.max(1, data?.pagination.totalPages || 0);
  const setFilter = (key: keyof typeof filters, value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const search = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setActiveFilters(
      Object.fromEntries(
        Object.entries(filters).map(([key, value]) => [key, value.trim()])
      ) as typeof filters
    );
  };
  const clear = () => {
    setFilters(emptyFilters);
    setActiveFilters(emptyFilters);
    setPage(1);
  };
  const open = (id: string) => navigate(`/invoices/${id}`);

  return (
    <AdminLayout
      user={user}
      onLogout={onLogout}
      pageTitle={canAccess ? "View Invoices" : "Access Denied"}
    >
      {!canAccess ? (
        <div className="rounded bg-white p-6 text-sm text-zinc-600">
          You do not have permission to view invoices.
        </div>
      ) : (
        <>
          <form
            onSubmit={search}
            className="mb-5 border border-zinc-200 bg-white p-5 shadow-sm"
          >
            <div className="mb-4 flex items-center gap-2">
              <Search size={18} className="text-zinc-500" />
              <h1 className="font-semibold text-zinc-900">Search invoices</h1>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-sm font-medium text-zinc-700">
                Customer name
                <input
                  type="search"
                  value={filters.customer}
                  onChange={(e) => setFilter("customer", e.target.value)}
                  placeholder="Customer name"
                  maxLength={200}
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Item
                <input
                  type="search"
                  value={filters.item}
                  onChange={(e) => setFilter("item", e.target.value)}
                  placeholder="Item description"
                  maxLength={200}
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Invoice number
                <input
                  type="search"
                  value={filters.invoiceNumber}
                  onChange={(e) => setFilter("invoiceNumber", e.target.value)}
                  placeholder="Invoice number"
                  maxLength={40}
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Total amount
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={filters.totalAmount}
                  onChange={(e) => setFilter("totalAmount", e.target.value)}
                  placeholder="Exact amount"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Invoice date
                <input
                  type="date"
                  value={filters.invoiceDate}
                  onChange={(e) => setFilter("invoiceDate", e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Date from
                <input
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => setFilter("dateFrom", e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Date to
                <input
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => setFilter("dateTo", e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            <div className="mt-4 flex gap-3">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-black"
              >
                <Search size={16} />
                Search
              </button>
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1 rounded px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
              >
                <X size={16} />
                Clear filters
              </button>
            </div>
          </form>
          {isLoading && <LoadingIndicator />}
          {error && (
            <p className="mb-4 bg-red-100 p-3 text-sm text-red-600">
              {error.message}
            </p>
          )}
          <section className="overflow-hidden border border-zinc-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    {["Invoice number", "Date", "Customer", "Total"].map(
                      (heading) => (
                        <th
                          key={heading}
                          className="px-4 py-3 text-left text-xs font-semibold uppercase text-zinc-600"
                        >
                          {heading}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {!isLoading && !error && !data?.data.length && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-12 text-center text-sm text-zinc-500"
                      >
                        No invoices match these filters.
                      </td>
                    </tr>
                  )}
                  {!isLoading &&
                    !error &&
                    data?.data.map((invoice) => (
                      <tr
                        key={invoice.id}
                        tabIndex={0}
                        onClick={() => open(invoice.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            open(invoice.id);
                          }
                        }}
                        className="cursor-pointer hover:bg-zinc-50 focus:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-zinc-700"
                      >
                        <td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-zinc-900">
                          {invoice.invoiceNumber}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm text-zinc-600">
                          {new Date(
                            `${invoice.invoiceDate}T00:00:00`
                          ).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-4 text-sm text-zinc-800">
                          {invoice.customerName || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm font-medium text-zinc-900">
                          {displayMoney(invoice.totalAmount, invoice.currency)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-zinc-600">
              {data?.pagination.totalItems || 0} invoice
              {data?.pagination.totalItems === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((value) => value - 1)}
                className="border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-zinc-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((value) => value + 1)}
                className="border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </AdminLayout>
  );
}
