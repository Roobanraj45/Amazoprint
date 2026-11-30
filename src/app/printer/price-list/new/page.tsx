import { getProducts } from '@/app/actions/product-actions';
import { NewPriceListForm } from './NewPriceListForm';

export default async function NewPriceListSpecPage() {
  const productsFromDb = await getProducts();
  const activeProducts = (productsFromDb || []).filter((p) => p.isActive);

  return <NewPriceListForm catalogProducts={activeProducts as any} />;
}
