/** Modes shown when recording a standalone client payment (same order as API). */
export const CLIENT_RECORD_PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "CHEQUE"] as const;

export function clientPaymentMethodNeedsAttachment(method: string): boolean {
  return method === "CARD" || method === "CHEQUE" || method === "TRANSFER";
}

export const CLIENT_PAYMENT_MODE_LABEL_FR: Record<string, string> = {
  CASH: "Espèces",
  CARD: "Carte",
  TRANSFER: "Virement",
  CHEQUE: "Chèque",
};

/** Short hint for the proof upload (carte / chèque / virement). */
export function clientPaymentProofHintFr(method: string): string {
  if (method === "CHEQUE") {
    return "Photo du chèque";
  }
  if (method === "CARD") {
    return "Reçu carte (photo ou capture)";
  }
  if (method === "TRANSFER") {
    return "Reçu ou capture du virement";
  }
  return "";
}
