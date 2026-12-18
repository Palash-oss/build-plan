import { Hero } from "@/components/landing/Hero";
import { LiveHero } from "@/components/landing/LiveHero";
import { AnyBuilding, Builders, Closing, Decide, Footer, Studio, Tour } from "@/components/landing/Sections";
import { SiteNav } from "@/components/landing/SiteNav";

export default function Landing() {
  return (
    <div id="site" className="vr">
      <SiteNav />
      <Hero />
      <LiveHero />
      <Tour />
      <Studio />
      <AnyBuilding />
      <Decide />
      <Builders />
      <Closing />
      <Footer />
    </div>
  );
}
