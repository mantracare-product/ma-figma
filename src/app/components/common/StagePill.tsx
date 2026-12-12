import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

export interface PillStage {
  id: string;
  name: string;
  color?: string;
}

/**
 * A stage as a named pill in the stage colour. With `onSelect` it is also a menu, so a stage can be moved from a
 * table row. The menu is drawn in a portal so a scrolling table does not clip it.
 */
export function StagePill({
  stage, stages, onSelect, disabled,
}: {
  stage?: PillStage; stages?: PillStage[]; onSelect?: (s: PillStage) => void; disabled?: boolean;
}) {
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  if (!stage) return <span className="text-slate-300">—</span>;
  const color = stage.color || "#64748B";
  const style = { color, backgroundColor: `${color}1A`, borderColor: `${color}40` };
  const interactive = !!onSelect && !disabled && !!stages?.length;
  const cls = "inline-flex max-w-[150px] items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap";

  if (!interactive) return <span className={cls} style={style} data-testid="stage-pill"><span className="truncate">{stage.name}</span></span>;

  return (
    <>
      <button
        ref={ref} type="button" data-testid="stage-pill" aria-haspopup="menu" aria-label={`Stage: ${stage.name}. Change stage`}
        className={`${cls} cursor-pointer hover:brightness-95`} style={style}
        onClick={(e) => {
          e.stopPropagation();
          const r = ref.current!.getBoundingClientRect();
          setAt(at ? null : { top: Math.min(r.bottom + 4, window.innerHeight - 320), left: Math.min(r.left, window.innerWidth - 220) });
        }}
      >
        <span className="truncate">{stage.name}</span>
        <ChevronDown className="h-3 w-3 shrink-0" />
      </button>
      {at && createPortal(
        <>
          <div className="fixed inset-0 z-[1100]" onClick={() => setAt(null)} />
          <div role="menu" className="fixed z-[1101] max-h-[300px] w-52 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl" style={{ top: at.top, left: at.left }}>
            {stages!.map((s) => (
              <button
                key={s.id} type="button" role="menuitem"
                onClick={() => { setAt(null); if (s.id !== stage.id) onSelect!(s); }}
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-slate-50 cursor-pointer ${s.id === stage.id ? "font-bold text-slate-900" : "text-slate-700"}`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color || "#64748B" }} />
                <span className="truncate">{s.name}</span>
              </button>
            ))}
          </div>
        </>,
        document.body,
      )}
    </>
  );
}

export default StagePill;
