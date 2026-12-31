import { RecordForm } from "@/components/forms/RecordForm";

type Props = { params: Promise<{ schemaName: string; recordId: string }> };

export default async function EditRecordPage({ params }: Props) {
  const { schemaName, recordId } = await params;
  return <RecordForm schemaName={schemaName} recordId={decodeURIComponent(recordId)} />;
}
