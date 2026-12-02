import {
  apiUrl,
  authorizedFetch,
  authorizedGet,
  type DataResponse,
  type PaginatedResponse,
} from "./client";

export type InvoiceLineRequest = {
  description: string;
  quantity: number;
  unitPrice: number;
  discountType: "amount" | "percentage";
  discountValue: number;
};
export type GenerateInvoiceRequest = {
  invoiceDate: string;
  businessName: string;
  businessAddress: string;
  customerDetails?: string;
  currency: string;
  lineItems: InvoiceLineRequest[];
};
export type InvoiceSummary = {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  currency: string;
  totalAmount: string;
};
export type Invoice = GenerateInvoiceRequest &
  Omit<InvoiceSummary, "customerName"> & {
    version: number;
    createdAt: number;
    updatedAt: number;
    paymentDetails: string;
    paymentNote: string;
    lineAmounts: Array<{ discountAmount: string; lineTotal: string }>;
  };

async function errorMessage(response: Response, fallback: string) {
  const error = await response.json().catch(() => null);
  return (
    (Array.isArray(error?.message) ? error.message[0] : error?.message) ||
    fallback
  );
}

async function downloadPdf(response: Response): Promise<void> {
  const disposition = response.headers.get("Content-Disposition");
  const filename =
    disposition?.match(/filename="?([^";]+)"?/i)?.[1] || "invoice.pdf";
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function generateInvoice(
  request: GenerateInvoiceRequest,
  key: string
): Promise<string> {
  const response = await authorizedFetch(apiUrl("/api/v1/invoices/generate"), {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(request),
  });
  if (!response.ok)
    throw new Error(await errorMessage(response, "Failed to generate invoice"));
  const invoiceId = response.headers.get("X-Invoice-Id");
  await downloadPdf(response);
  if (!invoiceId)
    throw new Error(
      "The download started, but the saved invoice could not be confirmed. Check View Invoices."
    );
  return invoiceId;
}

export async function downloadInvoice(
  id: string,
  version: number
): Promise<void> {
  const response = await authorizedFetch(
    apiUrl(`/api/v1/invoices/${encodeURIComponent(id)}/pdf`, { version })
  );
  if (!response.ok)
    throw new Error(await errorMessage(response, "Failed to download invoice"));
  await downloadPdf(response);
}

export const getInvoice = async (id: string, signal?: AbortSignal) =>
  (
    await authorizedGet<DataResponse<Invoice>>(
      `/api/v1/invoices/${encodeURIComponent(id)}`,
      undefined,
      signal
    )
  ).data;

export const getInvoices = (
  query: Record<string, unknown>,
  signal?: AbortSignal
) =>
  authorizedGet<PaginatedResponse<InvoiceSummary>>(
    "/api/v1/invoices",
    query,
    signal
  );

export async function updateInvoice(
  id: string,
  request: GenerateInvoiceRequest,
  version: number
): Promise<Invoice> {
  const response = await authorizedFetch(
    apiUrl(`/api/v1/invoices/${encodeURIComponent(id)}`),
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...request, version }),
    }
  );
  if (!response.ok)
    throw new Error(await errorMessage(response, "Failed to save invoice"));
  return ((await response.json()) as DataResponse<Invoice>).data;
}
