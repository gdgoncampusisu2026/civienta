"use client";

import { Button } from "@/components/ui/button";
import { useMessages } from "@/i18n/provider";
import { isMicrosoftLoginConfigured } from "./api";

type MicrosoftSignInButtonProps = {
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
};

// Giriş ve kayıt ekranlarında ortak kullanılan Microsoft Entra giriş düğmesi ve ayırıcısı.
export function MicrosoftSignInButton({
  busy,
  disabled,
  onClick,
}: MicrosoftSignInButtonProps) {
  const { auth: t } = useMessages();
  const isDisabled = disabled || busy || !isMicrosoftLoginConfigured;

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          disabled={isDisabled}
          onClick={onClick}
        >
          <svg
            aria-hidden
            viewBox="0 0 21 21"
            className="size-4 shrink-0"
            fill="none"
          >
            <rect x="1" y="1" width="9" height="9" fill="#F25022" />
            <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
            <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
            <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
          </svg>
          <span>{busy ? t.microsoft.submitting : t.microsoft.button}</span>
        </Button>

        <p className="text-xs text-muted-foreground">
          {isMicrosoftLoginConfigured
            ? t.microsoft.hint
            : t.microsoft.notConfiguredHint}
        </p>
      </div>

      <div className="relative flex items-center py-0.5">
        <div className="grow border-t" />
        <span className="mx-3 shrink-0 text-xs text-muted-foreground">
          {t.microsoft.divider}
        </span>
        <div className="grow border-t" />
      </div>
    </div>
  );
}
