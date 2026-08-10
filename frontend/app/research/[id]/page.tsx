import { ResearchWorkspace } from "@/components/research-workspace";

export default async function ResearchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ResearchWorkspace id={id} />;
}
