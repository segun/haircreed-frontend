import { useState } from "react";
import Decimal from "decimal.js-light";
import { Download, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import AdminLayout from "../components/layouts/AdminLayout";
import LoadingIndicator from "../components/common/LoadingIndicator";
import { getCurrentAppSettings } from "../api/databaseReads";
import { generateInvoice } from "../api/invoices";
import { useApiQuery } from "../hooks/useApiQuery";
import type { Settings, User } from "../types";

type InvoicePageProps = { user: User; onLogout: () => void };
type InvoiceLine = {
  id: string;
  description: string;
  quantity: string;
  unitPrice: string;
  discountType: "amount" | "percentage";
  discountValue: string;
};

const inputClass =
  "mt-1 block w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-zinc-700";
const labelClass = "block text-xs font-semibold uppercase text-zinc-500";
const numberPattern = /^\d+(?:\.\d{1,2})?$/;
const blankLine = (): InvoiceLine => ({
  id: crypto.randomUUID(),
  description: "",
  quantity: "1",
  unitPrice: "",
  discountType: "amount",
  discountValue: "0",
});
const today = () => {
  const date = new Date();
  const two = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(
    date.getDate()
  )}`;
};

function calculateLine(line: InvoiceLine) {
  if (
    ![line.quantity, line.unitPrice, line.discountValue].every((value) =>
      numberPattern.test(value)
    )
  )
    return null;
  const quantity = new Decimal(line.quantity);
  const unitPrice = new Decimal(line.unitPrice);
  const discountValue = new Decimal(line.discountValue);
  const gross = quantity
    .times(unitPrice)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const discount = (
    line.discountType === "percentage"
      ? gross.times(discountValue).dividedBy(100)
      : discountValue
  ).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return {
    quantity,
    unitPrice,
    discountValue,
    gross,
    discount,
    total: gross.minus(discount),
  };
}

function formatMoney(amount: Decimal, currency: string) {
  const [whole, fraction] = amount.toFixed(2).split(".");
  return `${currency}${whole.replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ","
  )}.${fraction}`;
}

function InvoiceForm({ settings }: { settings: Settings }) {
  const [businessName, setBusinessName] = useState(
    settings.businessName || "HairCreed"
  );
  const [businessAddress, setBusinessAddress] = useState(
    settings.businessAddress || ""
  );
  const [customerDetails, setCustomerDetails] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(today);
  const [lines, setLines] = useState<InvoiceLine[]>([blankLine()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const currency = settings.currency?.trim() || "$";
  const total = lines.reduce((sum, line) => {
    const result = calculateLine(line);
    return result && !result.total.isNegative() ? sum.plus(result.total) : sum;
  }, new Decimal(0));

  const updateLine = (id: string, values: Partial<InvoiceLine>) => {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...values } : line))
    );
  };
  const removeLine = (id: string) => {
    setLines((current) =>
      current.length === 1
        ? [blankLine()]
        : current.filter((line) => line.id !== id)
    );
  };
  const validate = () => {
    const next: Record<string, string> = {};
    if (!businessName.trim()) next.businessName = "Enter the business name.";
    if (!businessAddress.trim())
      next.businessAddress = "Enter the business address.";
    const parsedDate = new Date(`${invoiceDate}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(invoiceDate) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== invoiceDate
    ) {
      next.invoiceDate = "Enter a valid invoice date.";
    }
    lines.forEach((line, index) => {
      if (!line.description.trim())
        next[`${line.id}-description`] = "Enter a description.";
      else if ((line.description.match(/\n/g) || []).length > 20)
        next[`${line.id}-description`] = "Use at most 20 line breaks.";
      const result = calculateLine(line);
      if (!result) {
        next[`${line.id}-number`] =
          "Enter valid numbers with up to two decimal places.";
      } else if (
        result.quantity.lessThanOrEqualTo(0) ||
        result.quantity.greaterThan(100000)
      ) {
        next[`${line.id}-number`] =
          "Quantity must be greater than zero and no more than 100,000.";
      } else if (result.unitPrice.greaterThan(100000000)) {
        next[`${line.id}-number`] = "Unit price cannot exceed 100,000,000.";
      } else if (
        line.discountType === "percentage" &&
        result.discountValue.greaterThan(100)
      ) {
        next[`${line.id}-number`] = "Discount cannot exceed 100%.";
      } else if (result.discount.greaterThan(result.gross)) {
        next[`${line.id}-number`] = "Discount cannot exceed the line amount.";
      }
      if (next[`${line.id}-description`] || next[`${line.id}-number`])
        next.lines = `Check line ${index + 1}.`;
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;
    setIsGenerating(true);
    try {
      await generateInvoice({
        invoiceDate,
        businessName: businessName.trim(),
        businessAddress: businessAddress.trim(),
        customerDetails: customerDetails.trim(),
        currency,
        lineItems: lines.map(
          ({
            description,
            quantity,
            unitPrice,
            discountType,
            discountValue,
          }) => ({
            description: description.trim(),
            quantity: Number(quantity),
            unitPrice: Number(unitPrice),
            discountType,
            discountValue: Number(discountValue),
          })
        ),
      });
      toast.success("Invoice downloaded");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to generate invoice"
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-6xl">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-zinc-900">Create invoice</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Invoices are not saved. Download a copy to keep it.
        </p>
      </div>
      <div className="border border-zinc-300 bg-white shadow-sm">
        <div className="grid gap-6 border-b border-zinc-200 p-5 sm:p-8 lg:grid-cols-[1fr_280px]">
          <div className="space-y-5">
            <div>
              <label htmlFor="invoice-business" className={labelClass}>
                From
              </label>
              <input
                id="invoice-business"
                value={businessName}
                maxLength={120}
                onChange={(event) => setBusinessName(event.target.value)}
                className={inputClass}
              />
              {errors.businessName && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.businessName}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="invoice-address" className={labelClass}>
                Business address
              </label>
              <textarea
                id="invoice-address"
                rows={3}
                maxLength={500}
                value={businessAddress}
                onChange={(event) => setBusinessAddress(event.target.value)}
                className={inputClass}
              />
              {errors.businessAddress && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.businessAddress}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="invoice-customer" className={labelClass}>
                Customer details{" "}
                <span className="normal-case font-normal">(optional)</span>
              </label>
              <textarea
                id="invoice-customer"
                rows={4}
                maxLength={1000}
                value={customerDetails}
                onChange={(event) => setCustomerDetails(event.target.value)}
                placeholder="Name, phone number, address or other details"
                className={inputClass}
              />
            </div>
          </div>
          <div>
            <label htmlFor="invoice-date" className={labelClass}>
              Invoice date
            </label>
            <input
              id="invoice-date"
              type="date"
              value={invoiceDate}
              onChange={(event) => setInvoiceDate(event.target.value)}
              className={inputClass}
            />
            {errors.invoiceDate && (
              <p className="mt-1 text-sm text-red-600">{errors.invoiceDate}</p>
            )}
            <p className="mt-4 text-sm text-zinc-500">
              An invoice number is created when you download.
            </p>
          </div>
        </div>
        <div className="p-5 sm:p-8">
          <div className="space-y-5">
            {lines.map((line, index) => {
              const result = calculateLine(line);
              return (
                <section
                  key={line.id}
                  className="rounded border border-zinc-200 p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Item {index + 1}
                    </h2>
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      aria-label={`Remove item ${index + 1}`}
                      className="rounded p-2 text-zinc-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_110px_150px_190px]">
                    <div>
                      <label
                        htmlFor={`description-${line.id}`}
                        className={labelClass}
                      >
                        Description
                      </label>
                      <textarea
                        id={`description-${line.id}`}
                        rows={2}
                        maxLength={500}
                        value={line.description}
                        onChange={(event) =>
                          updateLine(line.id, {
                            description: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                      {errors[`${line.id}-description`] && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors[`${line.id}-description`]}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor={`quantity-${line.id}`}
                        className={labelClass}
                      >
                        Quantity
                      </label>
                      <input
                        id={`quantity-${line.id}`}
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={line.quantity}
                        onChange={(event) =>
                          updateLine(line.id, { quantity: event.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`price-${line.id}`}
                        className={labelClass}
                      >
                        Unit price ({currency})
                      </label>
                      <input
                        id={`price-${line.id}`}
                        type="number"
                        min="0"
                        max="100000000"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(event) =>
                          updateLine(line.id, { unitPrice: event.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`discount-${line.id}`}
                        className={labelClass}
                      >
                        Discount
                      </label>
                      <div className="mt-1 flex">
                        <select
                          aria-label={`Item ${index + 1} discount type`}
                          value={line.discountType}
                          onChange={(event) =>
                            updateLine(line.id, {
                              discountType: event.target
                                .value as InvoiceLine["discountType"],
                            })
                          }
                          className="rounded-l border border-r-0 border-zinc-300 bg-zinc-50 px-2 text-sm text-zinc-700"
                        >
                          <option value="amount">{currency}</option>
                          <option value="percentage">%</option>
                        </select>
                        <input
                          id={`discount-${line.id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.discountValue}
                          onChange={(event) =>
                            updateLine(line.id, {
                              discountValue: event.target.value,
                            })
                          }
                          className="block min-w-0 flex-1 rounded-r border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-zinc-700"
                        />
                      </div>
                    </div>
                  </div>
                  {errors[`${line.id}-number`] && (
                    <p className="mt-2 text-sm text-red-600">
                      {errors[`${line.id}-number`]}
                    </p>
                  )}
                  <p className="mt-3 text-right text-sm font-medium text-zinc-700">
                    Item total:{" "}
                    {result && !result.total.isNegative()
                      ? formatMoney(result.total, currency)
                      : "—"}
                  </p>
                </section>
              );
            })}
          </div>
          <button
            type="button"
            disabled={lines.length >= 100}
            onClick={() => setLines((current) => [...current, blankLine()])}
            className="mt-4 inline-flex items-center gap-2 rounded border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
          >
            <Plus size={17} /> Add item
          </button>
          <div className="mt-8 flex justify-end border-t border-zinc-300 pt-6">
            <div className="w-full max-w-sm">
              <div className="flex items-center justify-between text-xl font-semibold text-zinc-900">
                <span>Total</span>
                <span>{formatMoney(total, currency)}</span>
              </div>
              {errors.lines && (
                <p className="mt-2 text-sm text-red-600">{errors.lines}</p>
              )}
              <button
                type="submit"
                disabled={isGenerating}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={18} />{" "}
                {isGenerating ? "Generating..." : "Generate & download invoice"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

export default function InvoicePage({ user, onLogout }: InvoicePageProps) {
  const canAccess = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  const { data, isLoading, error } = useApiQuery(
    "invoice-settings",
    getCurrentAppSettings,
    canAccess
  );
  return (
    <AdminLayout
      user={user}
      onLogout={onLogout}
      pageTitle={canAccess ? "Invoices" : "Access Denied"}
    >
      {!canAccess ? (
        <div className="rounded bg-white p-6 text-sm text-zinc-600">
          You do not have permission to create invoices.
        </div>
      ) : isLoading ? (
        <LoadingIndicator />
      ) : error || !data ? (
        <div className="rounded bg-white p-6 text-sm text-red-600">
          Could not load business settings. Please try again.
        </div>
      ) : (
        <InvoiceForm settings={data.settings} />
      )}
    </AdminLayout>
  );
}
