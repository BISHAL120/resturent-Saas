import { HomeView } from "@/components/store-front-variants/store-8/home/home-view"
import { getTenantBySlug } from "@/lib/tenant/server"

export const dynamic = "force-dynamic"

export default async function StoreEightHomePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const tenant = await getTenantBySlug(slug.toLowerCase())
  return (
    <HomeView
      tenantName={tenant?.name ?? "Storefront"}
      logoUrl={tenant?.logoUrl ?? null}
    />
  )
}
