import type { SystemRole } from "@prisma/client";

declare global {
  namespace Express {
    interface User {
      id: string;
      email: string;
      role: SystemRole;
      displayName: string;
    }
  }
}

export {};
