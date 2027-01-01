import { PageMain } from "@/components/motion/page-main";
import { SiteFooter, SiteHeader } from "@/components/site-header";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <PageMain className="stage grid flex-1 place-items-center px-4 py-16 sm:py-24">
        <div aria-hidden className="stage-dots" />
        {children}
      </PageMain>
      <SiteFooter />
    </>
  );
}
