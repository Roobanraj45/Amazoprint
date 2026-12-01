import { getProducts } from '@/app/actions/product-actions';
import { getDieCuts } from '@/app/actions/die-cut-actions';
import { getCardTextures } from '@/app/actions/card-texture-actions';
import { getCustomAddons } from '@/app/actions/custom-addon-actions';
import { getFoilTypes } from '@/app/actions/foil-actions';
import { getPrinterPriceList } from '@/app/actions/price-list-actions';
import { NewPriceListForm } from './NewPriceListForm';

export default async function NewPriceListSpecPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { edit: editId } = await searchParams;

  const [productsFromDb, dieCuts, cardTextures, customAddons, foilTypes, existingPriceList] =
    await Promise.all([
      getProducts(),
      getDieCuts(),
      getCardTextures(),
      getCustomAddons(),
      getFoilTypes(),
      getPrinterPriceList(),
    ]);

  const activeProducts = (productsFromDb || []).filter((p) => p.isActive);
  const editingItem = editId
    ? (existingPriceList || []).find((item) => item.id === editId) || null
    : null;

  return (
    <NewPriceListForm
      catalogProducts={activeProducts as any}
      dieCuts={dieCuts as any}
      cardTextures={cardTextures as any}
      customAddons={customAddons as any}
      foilTypes={foilTypes as any}
      existingPriceList={(existingPriceList || []) as any}
      editingItem={editingItem as any}
    />
  );
}
