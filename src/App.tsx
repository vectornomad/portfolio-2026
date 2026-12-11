import { useEffect } from "react";
import { Hero } from "./components/Hero";
import { Projects } from "./components/Projects";
import { ExperienceTimeline } from "./components/ExperienceTimeline";
import { Toolkit } from "./components/Toolkit";
import { Now } from "./components/Now";
import { Contact } from "./components/Contact";
import { Footer } from "./components/Footer";
import { Blog } from "./components/Blog";
import { SiteNav } from "./components/SiteNav";
import { initReveal } from "./lib/reveal";

function isBlogPath() {
  return window.location.pathname === "/blog" || window.location.pathname.startsWith("/blog/");
}

function Home() {
  useEffect(() => initReveal(), []);

  return (
    <>
      <SiteNav />
      <main id="content" className="page" tabIndex={-1}>
        <Hero />
        <Projects />
        <Toolkit />
        <ExperienceTimeline />
        <Now />
        <Contact />
        <Footer />
      </main>
    </>
  );
}

export default function App() {
  return isBlogPath() ? <Blog /> : <Home />;
}
