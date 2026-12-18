import { Hero } from "@/components/landing/Hero";
import { LiveHero } from "@/components/landing/LiveHero";
import { SiteNav } from "@/components/landing/SiteNav";

export default function Landing() {
  return (
    <div id="site" className="vr">
      <SiteNav />
      <Hero />
      <LiveHero />
    </div>
  );
}
