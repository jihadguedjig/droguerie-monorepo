import { FileDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  readonly onClick?: () => void;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly title?: string;
  readonly size?: "sm" | "default" | "icon" | "icon-sm";
  readonly variant?: "default" | "outline" | "secondary" | "ghost";
  /** Compact action button (icon only). */
  readonly iconOnly?: boolean;
};

export function ErpPdfDownloadButton({
  onClick,
  disabled,
  className,
  title,
  size = "sm",
  variant = "outline",
  iconOnly,
}: Props) {
  if (iconOnly || size === "icon" || size === "icon-sm") {
    return (
      <Button
        type="button"
        size={size === "icon" ? "icon" : "icon-sm"}
        variant={variant}
        disabled={disabled}
        className={cn("shrink-0", className)}
        title={title ?? "Télécharger PDF"}
        onClick={onClick}
      >
        <FileDownIcon className="size-4" aria-hidden="true" />
        <span className="sr-only">Télécharger PDF</span>
      </Button>
    );
  }

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      disabled={disabled}
      className={cn("h-8 gap-1 px-2.5 text-xs", className)}
      title={title ?? "Télécharger PDF"}
      onClick={onClick}
    >
      <FileDownIcon className="size-3.5 shrink-0" aria-hidden="true" />
      PDF
    </Button>
  );
}

