import { siWhatsapp } from "simple-icons";

import { SimpleIcon } from "@/components/simple-icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NO_PHONE_TITLE =
  "WhatsApp indisponible : ajoutez un n° mobile valide sur la fiche (10 chiffres MA ou format international).";

type Props = {
  readonly href: string | null;
  readonly className?: string;
  readonly size?: "sm" | "default" | "icon" | "icon-sm";
  readonly variant?: "default" | "outline" | "secondary" | "ghost";
  /** Compact row action: icon only, same size as other ERP row icons. */
  readonly iconOnly?: boolean;
  /**
   * When there is no link (no / invalid phone), still show a disabled control so the feature is visible.
   * Ignored when `href` is set.
   */
  readonly showWhenUnavailable?: boolean;
};

export function ErpWhatsAppButton({
  href,
  className,
  size = "sm",
  variant = "outline",
  iconOnly,
  showWhenUnavailable,
}: Props) {
  if (!href) {
    if (!showWhenUnavailable) {
      return null;
    }
    if (iconOnly) {
      return (
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled
          className={cn("shrink-0 opacity-60", className)}
          title={NO_PHONE_TITLE}
        >
          <SimpleIcon icon={siWhatsapp} className="size-4 fill-emerald-600 opacity-70" aria-hidden="true" />
          <span className="sr-only">WhatsApp (indisponible)</span>
        </Button>
      );
    }
    return (
      <Button
        type="button"
        size={size}
        variant={variant}
        disabled
        className={cn("h-8 gap-1 px-2.5 text-xs text-muted-foreground", className)}
        title={NO_PHONE_TITLE}
      >
        <SimpleIcon icon={siWhatsapp} className="size-3.5 shrink-0 fill-emerald-600 opacity-70" aria-hidden="true" />
        WhatsApp
      </Button>
    );
  }
  if (iconOnly) {
    return (
      <Button type="button" size="icon-sm" variant="outline" className={cn("shrink-0", className)} asChild>
        <a href={href} target="_blank" rel="noopener noreferrer" title="Ouvrir WhatsApp">
          <SimpleIcon icon={siWhatsapp} className="size-4 fill-emerald-600" aria-hidden="true" />
          <span className="sr-only">WhatsApp</span>
        </a>
      </Button>
    );
  }
  return (
    <Button type="button" size={size} variant={variant} className={cn("h-8 gap-1 px-2.5 text-xs", className)} asChild>
      <a href={href} target="_blank" rel="noopener noreferrer" title="Ouvrir WhatsApp">
        <SimpleIcon icon={siWhatsapp} className="size-3.5 shrink-0 fill-emerald-600" aria-hidden="true" />
        WhatsApp
      </a>
    </Button>
  );
}
