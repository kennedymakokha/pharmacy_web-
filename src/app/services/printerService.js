const PRINTER_URL = (
  import.meta.env.VITE_PRINTER_URL || "http://127.0.0.1:3333"
).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "pharmacy_printer_token";

export function getPrinterToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setPrinterToken(token) {
  const value = String(token || "").trim();

  if (!value) {
    throw new Error("The printer agent did not provide a session token.");
  }

  localStorage.setItem(TOKEN_STORAGE_KEY, value);
}

export function clearPrinterToken() {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore unavailable browser storage.
  }
}

// Obtain a temporary browser session from the local printer agent.
export async function pairPrinterAutomatically() {
  let response;

  try {
    response = await fetch(`${PRINTER_URL}/api/pair`, {
      method: "GET",
      cache: "no-store",
      targetAddressSpace: "loopback",
    });
  } catch {
    throw new Error(
      "Cannot connect to the printer agent. Make sure it is installed and running on this computer."
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response received from the printer agent.");
  }

  if (!response.ok || !result.success || !result.token) {
    throw new Error(
      result.message || "Automatic printer pairing failed."
    );
  }

  setPrinterToken(result.token);
  return result;
}

// Common printer API request with automatic pairing and session renewal.
async function printerRequest(endpoint, options = {}) {
  const {
    authenticated = false,
    authToken,
    ...fetchOptions
  } = options;

  const sendRequest = async (token) => {
    const headers = {
      ...(fetchOptions.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...(authenticated ? { "x-printer-token": token } : {}),
      ...fetchOptions.headers,
    };

    try {
      return await fetch(`${PRINTER_URL}${endpoint}`, {
        ...fetchOptions,
        headers,
        cache: "no-store",
        targetAddressSpace: "loopback",
      });
    } catch {
      throw new Error(
        "Cannot connect to the printer agent. Make sure the printer application is running."
      );
    }
  };

  let token = authToken ?? (authenticated ? getPrinterToken() : "");
  let response;

  if (authenticated && !token) {
    const pairing = await pairPrinterAutomatically();
    token = pairing.token;
  }

  response = await sendRequest(token);

  // An expired session is renewed automatically, then the request is retried once.
  if (authenticated && response.status === 401 && !authToken) {
    clearPrinterToken();

    const pairing = await pairPrinterAutomatically();
    token = pairing.token;

    response = await sendRequest(token);
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response received from the printer agent.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message ||
        result.error ||
        `Printer request failed (${response.status}).`
    );
  }

  return result;
}

// Verify a supplied token. Retained for compatibility with existing Settings code.
export async function verifyPrinterToken(token) {
  const value = String(token || "").trim();

  if (!value) {
    throw new Error("Enter the printer token.");
  }

  return printerRequest("/api/auth/check", {
    authenticated: true,
    authToken: value,
  });
}

export async function getPrinterStatus() {
  const result = await printerRequest("/api/status");
  return result.data ?? result;
}

export async function getAvailablePrinters() {
  const result = await printerRequest("/api/printers");
  return result.printers ?? result.data?.printers ?? [];
}

export async function getAvailableBluetoothDevices() {
  const result = await printerRequest("/api/bluetooth/devices");
  return result.devices ?? result.data?.devices ?? [];
}

export async function configurePrinter(config) {
  const payload =
    typeof config === "string"
      ? {
          connectionType: "usb",
          printerName: config,
        }
      : config;

  if (!payload || !payload.connectionType) {
    throw new Error("Select a printer connection type.");
  }

  if (payload.connectionType === "usb" && !payload.printerName) {
    throw new Error("Select a USB printer.");
  }

  if (
    payload.connectionType === "bluetooth" &&
    !payload.bluetoothAddress
  ) {
    throw new Error("Select a Bluetooth printer.");
  }

  return printerRequest("/api/configure", {
    method: "POST",
    authenticated: true,
    body: JSON.stringify(payload),
  });
}

export async function printReceipt(receipt) {
  if (!receipt) {
    throw new Error("Receipt information is required.");
  }

  return printerRequest("/api/print", {
    method: "POST",
    authenticated: true,
    body: JSON.stringify(receipt),
  });
}
