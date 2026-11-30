import { requireManager } from "@/server/session";
import { listProducts } from "@/server/data/products";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/ui/PageHeader";
import { panelStyles } from "@/components/ui/styles";
import { AddProductForm } from "./AddProductForm";
import { ProductRow } from "./ProductRow";

export default async function ProductsPage() {
  const manager = await requireManager();
  const [t, products] = await Promise.all([getT(), listProducts(manager.viewer, { includeInactive: true })]);

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={t.products.title} subtitle={t.products.subtitle} />
      <section className={panelStyles}>
        <ul className="divide-y divide-divider">
          {products.map((product) => (
            <ProductRow key={product.id} product={product} t={t.products} />
          ))}
        </ul>
        <AddProductForm t={t.products} />
      </section>
    </div>
  );
}
