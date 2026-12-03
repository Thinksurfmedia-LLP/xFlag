import NewsEditor from '@/components/admin/NewsEditor';

export default async function AdminNewsEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NewsEditor key={id} id={id} />;
}
