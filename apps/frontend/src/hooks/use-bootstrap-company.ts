"use client";

import { useBootstrapMeta, type BootstrapCompany } from "./use-bootstrap-meta";

export type { BootstrapCompany };
export { useBootstrapMeta };

/** @deprecated Préférer `useBootstrapMeta` pour logo / société. */
export function useBootstrapCompanyId() {
  const { companyId, loading, error, reload } = useBootstrapMeta();
  return { companyId, loading, error, reload };
}
