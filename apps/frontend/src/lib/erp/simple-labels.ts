/** Libellés courts pour l’ERP (français simple). */

export function paymentModeLabelFr(method: string): string {
  const m: Record<string, string> = {
    CASH: "Espèces",
    CARD: "Carte",
    CHEQUE: "Chèque",
    TRANSFER: "Virement",
    CREDIT: "Crédit",
  };
  return m[method] ?? method;
}

export function documentStatusFr(status: string): string {
  if (status === "VALIDATED") {
    return "Validé";
  }
  if (status === "DRAFT") {
    return "Brouillon";
  }
  if (status === "CANCELLED") {
    return "Annulé";
  }
  return status;
}

export function saleDocumentTypeFr(t: string): string {
  if (t === "POS_TICKET") {
    return "Ticket";
  }
  if (t === "INVOICE") {
    return "Facture";
  }
  if (t === "CUSTOMER_ORDER") {
    return "Commande";
  }
  if (t === "DELIVERY_NOTE") {
    return "Bon de livraison";
  }
  return t;
}

export function stockMovementTypeFr(t: string): string {
  if (t === "PURCHASE_IN") {
    return "Entrée achat";
  }
  if (t === "SALE_OUT") {
    return "Sortie vente";
  }
  if (t === "ADJUSTMENT") {
    return "Ajustement quantité";
  }
  if (t === "PURCHASE_RETURN_OUT") {
    return "Retour achat";
  }
  if (t === "SALE_RETURN_IN") {
    return "Retour vente";
  }
  return t;
}

export function stockReferenceFr(t: string): string {
  if (t === "PURCHASE") {
    return "Achat";
  }
  if (t === "SALE") {
    return "Vente";
  }
  if (t === "MANUAL") {
    return "Manuel";
  }
  return t;
}

export function supplierLedgerTypeFr(t: string): string {
  if (t === "PURCHASE_CHARGE") {
    return "Montant achat";
  }
  if (t === "PAYMENT") {
    return "Paiement";
  }
  if (t === "DEBIT_NOTE") {
    return "Avoir";
  }
  if (t === "ADJUSTMENT") {
    return "Ajustement";
  }
  return t;
}
