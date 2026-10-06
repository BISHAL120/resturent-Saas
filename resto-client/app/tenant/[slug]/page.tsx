import Link from "next/link"
import StoreOne from "@/components/store-front-variants/store-1/store-1"
import { getTenantBySlug } from "@/lib/tenant/server"

export default async function TenantHomePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const tenant = await getTenantBySlug(slug.toLowerCase())

  return (
    <div className="relative min-h-screen">
      {/* Top Banner with Staff Portal Access */}
      <div className="bg-primary/95 text-primary-foreground text-xs py-2 px-4 flex items-center justify-between shadow-xs sticky top-0 z-50 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="font-semibold">{tenant?.name || "Restaurant"}</span>
          <span className="opacity-75">· Customer Website &amp; Online Menu</span>
        </div>
        <div className="flex items-center gap-3 font-medium">
          <Link
            href="/store-7"
            className="hover:underline opacity-90 hover:opacity-100"
          >
            Store-7 preview
          </Link>
          <span className="opacity-50">|</span>
          <Link
            href="/store-8"
            className="hover:underline opacity-90 hover:opacity-100"
          >
            Store-8 preview
          </Link>
          <span className="opacity-50">|</span>
          <Link
            href="/signup"
            className="hover:underline opacity-90 hover:opacity-100"
          >
            Create Staff Account
          </Link>
          <span className="opacity-50">|</span>
          <Link
            href="/login"
            className="bg-background text-foreground px-2.5 py-1 rounded-md text-[11px] font-semibold hover:bg-background/90 transition-colors shadow-xs"
          >
            Staff Portal (/login)
          </Link>
        </div>
      </div>

      <StoreOne />
    </div>
  )
}
