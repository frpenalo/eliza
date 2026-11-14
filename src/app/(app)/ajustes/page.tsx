import { Suspense } from "react";
import { Download, LogOut } from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { requireSpace } from "@/lib/dal";
import { listCategories, listEnvelopes } from "@/lib/queries";
import { Button, Card, SectionTitle } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { CategoriesPanel } from "./categories-panel";
import { DangerZone } from "./danger-zone";
import { EnvelopesPanel } from "@/components/envelopes-panel";
import Loading from "../loading";

export const metadata = { title: "Ajustes" };

async function AjustesContent() {
  const { supabase, space, user } = await requireSpace();
  const [categories, envelopes] = await Promise.all([
    listCategories(supabase, space.id, true),
    listEnvelopes(supabase, space.id),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Ajustes</h1>

      <section>
        <SectionTitle>Sobres semanales</SectionTitle>
        <EnvelopesPanel
          envelopes={envelopes.filter((e) => e.kind !== "bill")}
          expenseCategories={categories.filter((c) => c.kind === "expense" && !c.archived).map((c) => ({ id: c.id, name: c.name }))}
        />
      </section>

      <section>
        <SectionTitle>Categorías</SectionTitle>
        <CategoriesPanel categories={categories} />
      </section>

      <section>
        <SectionTitle>Apariencia</SectionTitle>
        <Card className="flex items-center justify-between">
          <p className="text-sm">Tema</p>
          <ThemeToggle />
        </Card>
      </section>

      <section>
        <SectionTitle>Mis datos</SectionTitle>
        <Card className="space-y-3">
          <a href="/api/export" className="flex items-center justify-between text-sm" download>
            <span>Descargar todos los movimientos (CSV)</span>
            <Download size={16} className="text-muted" />
          </a>
          <DangerZone />
        </Card>
      </section>

      <section>
        <SectionTitle>Sesión</SectionTitle>
        <Card className="flex items-center justify-between">
          <p className="truncate text-sm text-muted">{user.email}</p>
          <form action={signOut}>
            <Button type="submit" variant="secondary" size="sm">
              <LogOut size={14} /> Salir
            </Button>
          </form>
        </Card>
      </section>
    </div>
  );
}

export default function AjustesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AjustesContent />
    </Suspense>
  );
}
