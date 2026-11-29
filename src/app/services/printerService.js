
const PRINTER_URL =
  import.meta.env.VITE_PRINTER_URL || "http://127.0.0.1:3333";

const PRINTER_TOKEN =
  import.meta.env.VITE_PRINTER_TOKEN || "";

export async function getPrinterStatus() {
  try {
    const response = await fetch(`${PRINTER_URL}/api/status`);

    if (!response.ok) {
      throw new Error("Printer service is unavailable");
    }

    return await response.json();
  } catch (error) {
    throw new Error(
      error.message || "Cannot connect to the local printer service"
    );
  }
}

export async function printReceipt({
  pharmacy,
  sale,
  items,
}) {
  if (!PRINTER_TOKEN) {
    throw new Error("Printer token is not configured");
  }

  if (!sale || !Array.isArray(items) || items.length === 0) {
    throw new Error("Invalid receipt information");
  }

  try {
    const response = await fetch(`${PRINTER_URL}/api/print`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-printer-token": PRINTER_TOKEN,
      },
      body: JSON.stringify({
        pharmacy,
        sale,
        items,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Receipt printing failed");
    }

    return result;
  } catch (error) {
    throw new Error(
      error.message || "Unable to print receipt"
    );
  }
}
