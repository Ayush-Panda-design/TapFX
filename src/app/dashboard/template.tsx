import { PageFade } from "@/components/motion/page-main";

/** A template is new for every section of the area, so its page fades in while the frame stays. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageFade>{children}</PageFade>;
}
