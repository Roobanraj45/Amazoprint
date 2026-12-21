import {
  getApprovedDirectSellingTemplates,
  getPrinterDirectSellingProductById,
} from '@/app/actions/direct-selling-actions';
import { DirectSellingWizardClient } from './DirectSellingWizardClient';

export default async function NewPrinterDirectSellingPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; fromTemplate?: string }>;
}) {
  const { edit, fromTemplate } = await searchParams;
  const editId = edit ? Number(edit) : null;
  const templateId = fromTemplate ? Number(fromTemplate) : null;

  const [templates, editingItem] = await Promise.all([
    getApprovedDirectSellingTemplates(),
    editId && !isNaN(editId) ? getPrinterDirectSellingProductById(editId) : Promise.resolve(null),
  ]);

  const initialTemplate =
    !editingItem && templateId && !isNaN(templateId)
      ? (templates || []).find((t) => t.id === templateId) || null
      : null;

  return (
    <DirectSellingWizardClient
      templates={(templates || []) as any}
      editingItem={editingItem as any}
      initialTemplate={initialTemplate as any}
    />
  );
}
