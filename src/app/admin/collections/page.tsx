import { getCollectionsWithHierarchy } from '@/app/actions/collection-actions';
import { CollectionsClient } from './CollectionsClient';

export default async function AdminCollectionsPage() {
  const { collections, unassignedProducts } = await getCollectionsWithHierarchy();
  return (
    <CollectionsClient
      initialCollections={collections as any}
      initialUnassigned={unassignedProducts as any}
    />
  );
}
