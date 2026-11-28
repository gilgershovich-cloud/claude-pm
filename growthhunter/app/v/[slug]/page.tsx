import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/LandingPage";
import { VERTICALS, getVertical } from "@/lib/verticals";
import { PRODUCT } from "@/lib/client-config";

export function generateStaticParams() {
  return VERTICALS.map((v) => ({ slug: v.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = getVertical((await params).slug);
  if (!v) return {};
  return {
    title: `${PRODUCT.hebrewName} ל${v.name}: ${v.headline}`,
    description: v.sub,
  };
}

export default async function VerticalPage({ params }: { params: Promise<{ slug: string }> }) {
  const v = getVertical((await params).slug);
  if (!v) notFound();
  return <LandingPage vertical={v} />;
}
