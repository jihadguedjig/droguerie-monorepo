"use client";

import { Eye } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { cn } from "@/lib/utils";

type ErpViewIconButtonProps = {
  onClick: () => void;
  className?: string;
};

export function ErpViewIconButton({ onClick, className }: ErpViewIconButtonProps) {
  const { t } = useUiMessages();
  const label = t("view");
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="outline"
      className={cn("shrink-0", className)}
      title={label}
      onClick={onClick}
    >
      <Eye className="size-4" aria-hidden />
      <span className="sr-only">{label}</span>
    </Button>
  );
}
