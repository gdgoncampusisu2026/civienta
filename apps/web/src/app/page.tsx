import { Button } from "@/components/ui/button";
import { getMessages } from "@/i18n/server";

export default async function HomePage() {
  const t = await getMessages();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold" translate="no">
        Civienta
      </h1>
      <p className="text-muted-foreground">{t.home.subtitle}</p>
      <Button>{t.home.getStarted}</Button>
    </div>
  );
}
