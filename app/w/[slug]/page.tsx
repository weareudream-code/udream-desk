import { notFound } from "next/navigation";
import { businessBySlug } from "@/lib/inbound";
import { ChatWidget } from "@/components/ChatWidget";

export default async function WidgetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await businessBySlug(slug);
  if (!biz) notFound();
  return <ChatWidget slug={biz.slug} name={biz.name} greeting={biz.greeting} />;
}
