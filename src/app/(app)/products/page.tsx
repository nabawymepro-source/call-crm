import { requireManager } from "@/server/session";
import { listProducts } from "@/server/data/products";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { panelStyles } from "@/components/ui/styles";
import { AddProductForm } from "./AddProductForm";
import { ProductActiveToggle } from "./ProductActiveToggle";

export default async function ProductsPage() {
  const manager = await requireManager();
  const [t, products] = await Promise.all([getT(), listProducts(manager.viewer, { includeInactive: true })]);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={t.products.title} subtitle={t.products.subtitle} />
      <section className={panelStyles}>
        <ul className="divide-y divide-line">
          {products.map((product) => (
            <li key={product.id} className={`flex items-center gap-3 px-4 py-3 ${product.active ? "" : "opacity-60"}`}>
              <span className="size-3 rounded-full" style={{ backgroundColor: product.color }} />
              <span className="flex-1 font-medium">{product.name}</span>
              {!product.active && <span className="text-xs text-ink-faint">{t.products.hidden}</span>}
              <ProductActiveToggle
                productId={product.id}
                active={product.active}
                label={product.active ? t.products.hide : t.products.show}
              />
            </li>
          ))}
        </ul>
        <AddProductForm t={t.products} />
      </section>
    </div>
  );
}
