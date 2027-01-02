import { PageMain } from "@/components/motion/page-main";
import { SceneShapes } from "@/components/scene";
import { SiteFooter, SiteHeader } from "@/components/site-header";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <PageMain className="scene grid flex-1 place-items-center px-4 pb-24 sm:pb-32">
        <SceneShapes />
        <div className="grid w-full place-items-center pt-14 sm:pt-20">{children}</div>
      </PageMain>
      <SiteFooter />
    </>
  );
}
