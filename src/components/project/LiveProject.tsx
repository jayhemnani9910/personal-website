import type { Project } from "@/lib/definitions";
import type { LiveShowcase } from "@/lib/showcase";
import { BTN, BTN_PRIMARY, H1, H2, LEDE, SHELL, WRAP } from "../desk";
import { ProjectBreadcrumb, ProjectPager, type NeighborProject } from "./ProjectNav";
import { LiveVisualSlot } from "./live-visuals";

/**
 * A project page that is mostly the working thing: a line of text, the demo,
 * then one visual per section with one line each. A project gets it by having
 * `live` in its showcase config.
 */
export function LiveProject({
  project,
  live,
  nextProject,
}: {
  project: Project;
  live: LiveShowcase;
  nextProject: NeighborProject;
}) {
  return (
    <>
      <ProjectBreadcrumb id={project.id} />
      <header className={`${WRAP} ${SHELL} flex flex-wrap items-end justify-between gap-x-10 gap-y-5 pb-6 pt-4`}>
        <div>
          <h1 className={H1}>{project.title}</h1>
          <p className={`mt-3 max-w-[62ch] ${LEDE}`}>{project.summary}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {project.links?.demo && (
            <a href={project.links.demo} target="_blank" rel="noreferrer" className={BTN_PRIMARY}>
              Full app ↗
            </a>
          )}
          {project.github && (
            <a href={project.github} target="_blank" rel="noreferrer" className={BTN}>
              GitHub ↗
            </a>
          )}
        </div>
      </header>
      <div className={`${WRAP} ${SHELL} pb-[clamp(40px,5vw,60px)]`}>
        <LiveVisualSlot name={live.hero} />
      </div>
      {live.sections.map((section) => (
        <section key={section.visual} className={`${WRAP} ${SHELL}`}>
          <div className="border-t-[1.5px] border-tr-hairline py-[clamp(40px,5vw,60px)]">
            <h2 className={H2}>{section.title}</h2>
            <p className={`mb-8 mt-3 ${LEDE}`}>{section.line}</p>
            <LiveVisualSlot name={section.visual} />
          </div>
        </section>
      ))}
      <ProjectPager next={nextProject} />
    </>
  );
}
