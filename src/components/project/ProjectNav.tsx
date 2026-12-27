import Link from "next/link";
import { BTN, MONO, SHELL, WRAP, pad } from "../desk";

export type NeighborProject = { id: string; title: string; index: number };

export function ProjectBreadcrumb({ id }: { id: string }) {
  return (
    <nav aria-label="Breadcrumb" className={`${WRAP} ${SHELL} pt-[clamp(32px,5vw,56px)] ${MONO} text-[13px] text-tr-text-faint`}>
      <Link href="/projects" className="text-tr-text-faint underline">
        /work
      </Link>
      <span> / {id}</span>
    </nav>
  );
}

/** Back to the index, on to the next project. */
export function ProjectPager({ next }: { next: NeighborProject }) {
  return (
    <footer className={`${WRAP} ${SHELL}`}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t-[1.5px] border-tr-hairline py-8">
        <Link href="/projects" className={BTN}>
          ← all work
        </Link>

        <Link href={`/projects/${next.id}`} className={`${BTN} min-w-0`}>
          <span className={`${MONO} shrink-0 text-[11px] font-normal tracking-[0.08em] text-tr-text-faint`}>
            NEXT · {pad(next.index)}
          </span>
          <span className="min-w-0 [text-wrap:balance]">{next.title} →</span>
        </Link>
      </div>
    </footer>
  );
}
