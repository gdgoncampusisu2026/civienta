import type { LucideIcon } from "lucide-react";

type StatePanelProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: React.ReactNode;
};

// Boş ve hata durumları için ortak kutu (wireframe D-05, D-05b, D-06).
export function StatePanel({
  icon: Icon,
  title,
  description,
  children,
}: StatePanelProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Icon className="size-5" aria-hidden />
      </span>
      <h2 className="font-semibold">{title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      {children && (
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          {children}
        </div>
      )}
    </div>
  );
}
