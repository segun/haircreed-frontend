import { apiUrl, authorizedFetch } from "./client";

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

export async function generateInvoice(
  request: GenerateInvoiceRequest
): Promise<void> {
  const response = await authorizedFetch(apiUrl("/api/v1/invoices/generate"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const message = Array.isArray(error?.message)
      ? error.message[0]
      : error?.message;
    throw new Error(message || "Failed to generate invoice");
  }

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
  // Let the browser start the download before releasing the PDF.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
