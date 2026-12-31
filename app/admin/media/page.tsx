import { MediaBrowser } from "@/components/media/MediaBrowser";

export default function MediaPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Media library</h1>
      <MediaBrowser />
    </>
  );
}
