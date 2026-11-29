
export const receiptPrinter = {
  print(receipt) {
    const {
      pharmacy,
      sale,
      items = [],
    } = receipt;

    const money = (value) =>
      `KSh ${Number(value || 0).toFixed(2)}`;

    const itemRows = items
      .map(
        (item) => `
          <tr>
            <td>
              ${item.name}
              <small>${item.quantity} x ${money(item.price)}</small>
            </td>
            <td>${money(item.quantity * item.price)}</td>
          </tr>
        `
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Receipt ${sale.reference || ""}</title>
          <style>
            @page {
              size: 58mm auto;
              margin: 2mm;
            }

            * {
              box-sizing: border-box;
            }

            body {
              width: 54mm;
              margin: 0 auto;
              padding: 0;
              font-family: monospace;
              font-size: 10px;
              color: #000;
            }

            .center {
              text-align: center;
            }

            .bold {
              font-weight: bold;
            }

            .line {
              border-top: 1px dashed #000;
              margin: 7px 0;
            }

            table {
              width: 100%;
              border-collapse: collapse;
            }

            td {
              padding: 4px 0;
              vertical-align: top;
            }

            td:last-child {
              text-align: right;
              white-space: nowrap;
            }

            small {
              display: block;
              font-size: 9px;
            }

            .total {
              font-size: 13px;
              font-weight: bold;
            }
          </style>
        </head>

        <body>
          <div class="center">
            <h2>${pharmacy?.name || "PHARMACY"}</h2>
            <p>${pharmacy?.address || ""}</p>
            <p>${pharmacy?.phone_number || ""}</p>
          </div>

          <div class="line"></div>

          <p>Receipt: ${sale.reference || "—"}</p>
          <p>Date: ${new Date(sale.createdAt || Date.now()).toLocaleString("en-KE")}</p>
          <p>Customer: ${sale.customerName || "Walk-in Customer"}</p>
          <p>Payment: ${(sale.paymentMethod || "").toUpperCase()}</p>

          <div class="line"></div>

          <table>
            ${itemRows}
          </table>

          <div class="line"></div>

          <p class="total">
            TOTAL: ${money(sale.totalAmount)}
          </p>

          <p>Paid: ${money(sale.amountPaid)}</p>
          <p>Change: ${money(sale.changeAmount)}</p>

          <div class="line"></div>

          <div class="center">
            <p>Thank you for shopping with us!</p>
            <p>Get well soon.</p>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank", "width=400,height=600");

    if (!printWindow) {
      throw new Error(
        "Printing window blocked. Please allow pop-ups for this application."
      );
    }

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
      printWindow.close();
    };
  },
};
