import Store from "../../store";
import catalog from "../../catalog.json";
import { notFound } from "next/navigation";
export function generateStaticParams() {
  return catalog.map(({ sku }) => ({ sku }));
}
type Props = { params: Promise<{ sku: string }> };
async function product({ params }: Props) {
  const { sku } = await params;
  const item = catalog.find((x) => x.sku === sku);
  if (!item) notFound();
  return item;
}
function photo(p: (typeof catalog)[number]) {
  return (
    "/images/" + p.image + (p.sku.endsWith("-2") ? "-alt" : "") + "-0.webp"
  );
}
export async function generateMetadata(props: Props) {
  const p = await product(props),
    title = p.name + " · " + p.color + " | Luma",
    description = p.material + " · " + p.size + " cm · " + p.care;
  return {
    title,
    description,
    alternates: { canonical: "/products/" + p.sku },
    openGraph: { title, description, images: [photo(p)] },
  };
}
export default async function Page(props: Props) {
  const p = await product(props);
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    color: p.color,
    material: p.material,
    image: new URL(photo(p), process.env.SITE_URL || "http://127.0.0.1:3180")
      .href,
    description: p.care,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
      />
      <Store initialRoute={"item/" + p.sku} />
    </>
  );
}
