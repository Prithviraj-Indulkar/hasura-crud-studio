import { PageHeader } from "@/components/PageParts";
import { MediaBrowser } from "@/components/media/MediaBrowser";

export default function MediaPage() {
  return (
    <>
      <PageHeader title="Media library" description="Images and files that records can use." />
      <MediaBrowser />
    </>
  );
}
