/**
 * Liens WhatsApp gratuits (wa.me) — pas d’API payante.
 * Normalisation simple : chiffres uniquement ; mobile MA 0XXXXXXXXX → 212XXXXXXXXX.
 */
export function whatsAppDigits(phone: string | null | undefined): string | null {
  const raw = phone?.trim();
  if (!raw) {
    return null;
  }
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }
  if (digits.startsWith("0") && digits.length === 10) {
    digits = `212${digits.slice(1)}`;
  }
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }
  return digits;
}

export function whatsAppLink(phone: string | null | undefined, message: string): string | null {
  const digits = whatsAppDigits(phone);
  if (!digits) {
    return null;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function waMsgClientHello(name: string): string {
  return `Bonjour ${name},\n\nJe vous contacte depuis la droguerie.\nBonne journée.`;
}

export function waMsgClientPaymentReminder(name: string, balanceMad: string): string {
  return `Bonjour ${name},\n\nPetit rappel : il reste ${balanceMad} MAD à régler sur votre compte chez nous.\nMerci.`;
}

export function waMsgClientAccountSummary(name: string, code: string, balanceMad: string): string {
  return `Bonjour ${name},\n\nCompte client ${code}. Crédit actuel : ${balanceMad}.\nCordialement.`;
}

export function waMsgSupplierHello(name: string): string {
  return `Bonjour ${name},\n\nJe vous contacte depuis la droguerie.\nCordialement.`;
}

export function waMsgSupplierBalance(name: string, balanceMad: string): string {
  return `Bonjour ${name},\n\nNous revenons vers vous concernant notre crédit fournisseur (${balanceMad} MAD).\nMerci de votre retour.\nCordialement.`;
}

export function waMsgSaleDetail(input: {
  clientName: string;
  docTypeLabel: string;
  docNumber: string | null;
  dateStr: string;
  totalTtc: string;
}): string {
  const num = input.docNumber ? ` n° ${input.docNumber}` : "";
  return `Bonjour ${input.clientName},\n\nRécapitulatif de votre ${input.docTypeLabel}${num} du ${input.dateStr} : total TTC ${input.totalTtc} MAD.\n\nCordialement.`;
}

export function waMsgFormalInvoice(input: {
  clientName: string;
  invoiceNumber: string | null;
  dateStr: string;
  totalTtc: string;
}): string {
  const num = input.invoiceNumber ? ` n° ${input.invoiceNumber}` : "";
  return `Bonjour ${input.clientName},\n\nVotre facture${num} du ${input.dateStr} : total TTC ${input.totalTtc} MAD.\n\nMerci de votre confiance.`;
}

export function waMsgCreditNote(input: { name: string; reference: string; amountMad: string }): string {
  return `Bonjour ${input.name},\n\nConcernant votre avoir (${input.reference}) : montant ${input.amountMad} MAD.\nCordialement.`;
}
