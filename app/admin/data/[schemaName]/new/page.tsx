import { RecordForm } from "@/components/forms/RecordForm";

type Props = {
  params: Promise<{ schemaName: string }>;
  searchParams: Promise<{ parentId?: string }>;
};

export default async function NewRecordPage({ params, searchParams }: Props) {
  return <RecordForm schemaName={(await params).schemaName} parentId={(await searchParams).parentId} />;
}
