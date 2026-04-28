"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { cn } from "@/lib/utils";

type ErpPrintIconButtonProps = {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
};

export function ErpPrintIconButton({ onClick, disabled, className }: ErpPrintIconButtonProps) {
  const { t } = useUiMessages();
  const label = t("print");
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="outline"
      className={cn("shrink-0", className)}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Printer className="size-4" aria-hidden />
      <span className="sr-only">{label}</span>
    </Button>
  );
}
