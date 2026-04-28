import type { ReactNode } from "react";

import { PosShell } from "./_components/pos-shell";

export default function PosLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <PosShell>{children}</PosShell>;
}
