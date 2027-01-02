import {
  BookOpen,
  Box,
  DraftingCompass,
  FileDown,
  Image as ImageIcon,
  Link,
  PenTool,
  Printer,
  Rotate3d,
  SquareDashedBottom,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { RootState } from '@react-three/fiber';
import { planPicture, planSvg, printPlans } from '../plan/exportPlan';
import { toShareHash } from '../model/share';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { enterHome, leaveHome, useWalk } from '../store/walk';
import { Dialog } from './Dialog';
import { PresentationForm } from './PresentationForm';
import { download } from './download';

interface Option {
  /** Asks for more before it starts. */
  form?: 'presentation';
  name: string;
  detail: string;
  icon: LucideIcon;
  /** May return something to tell the user. */
  run: () => void | Promise<void | string>;
}

const now = () => {
  const { home, design } = useDesign.getState();
  return { home, design, units: useEditor.getState().units };
};

/** Runs something with the 3D view, which is only loaded when it is needed. */
async function inScene(run: (state: RootState) => Promise<Blob>, suffix: string) {
  const { readyStage } = await import('../scene/stage');
  download(await run(await readyStage()), now().home.name, suffix);
}

const OPTIONS: Option[] = [
  {
    name: 'Presentation',
    detail: 'Pictures, plans and the shopping list, to print or keep as a PDF',
    icon: BookOpen,
    form: 'presentation',
    run: () => {},
  },
  {
    name: 'Design file',
    detail: 'To keep as a backup or open on another computer',
    icon: FileDown,
    run: () => {
      const { home } = now();
      download(JSON.stringify(home), home.name, '.dreamspace.json');
    },
  },
  {
    name: 'Link to share',
    detail: 'Whoever opens it gets a copy of this home',
    icon: Link,
    run: async () => {
      const link = new URL(window.location.href);
      link.hash = await toShareHash(now().home);
      try {
        await navigator.clipboard.writeText(link.href);
      } catch {
        throw new Error('The link could not be copied. Allow access to the clipboard and retry.');
      }
      return 'The link was copied. It contains the home itself, without your own pictures.';
    },
  },
  {
    name: 'Picture of the 3D view',
    detail: 'As it is shown now, in 4K',
    icon: ImageIcon,
    run: async () => {
      const { takePicture } = await import('../scene/capture');
      await inScene(takePicture, '.png');
    },
  },
  {
    name: '360° panorama',
    detail: 'From where you stand on a walk, or the largest room',
    icon: Rotate3d,
    run: async () => {
      const { takePanorama } = await import('../scene/capture');
      const { readyStage, settle } = await import('../scene/stage');
      await readyStage();
      const walking = useWalk.getState().walker !== null;
      if (!walking) enterHome();
      try {
        await settle();
        await inScene(takePanorama, ' 360.jpg');
      } finally {
        if (!walking) leaveHome();
      }
    },
  },
  {
    name: 'Print the plan',
    detail: 'To scale, one floor on each page',
    icon: Printer,
    run: () => {
      const { home, units } = now();
      return printPlans(home, units);
    },
  },
  {
    name: 'Plan as a picture',
    detail: 'The floor you are working on',
    icon: SquareDashedBottom,
    run: async () => {
      const { home, design, units } = now();
      download(await planPicture(design, units), home.name, ` ${design.name}.png`);
    },
  },
  {
    name: 'Plan as a drawing',
    detail: 'SVG for drawing programs',
    icon: PenTool,
    run: () => {
      const { home, design, units } = now();
      const svg = new Blob([planSvg(design, units)], { type: 'image/svg+xml' });
      download(svg, home.name, ` ${design.name}.svg`);
    },
  },
  {
    name: 'CAD drawing',
    detail: 'DXF for architects and builders, all floors on layers',
    icon: DraftingCompass,
    run: async () => {
      const { homeDxf } = await import('../plan/exportDxf');
      const { home, units } = now();
      download(new Blob([homeDxf(home, units)]), home.name, '.dxf');
      return `One unit in the drawing is ${units === 'imperial' ? 'an inch' : 'a millimetre'}.`;
    },
  },
  {
    name: '3D model',
    detail: 'glTF for Blender, game engines and other 3D programs',
    icon: Box,
    run: async () => {
      const { exportModel } = await import('../scene/capture');
      const { readyStage, settle } = await import('../scene/stage');
      await readyStage();
      const { exterior, setExterior } = useEditor.getState();
      // All floors, with nothing cut away.
      setExterior(true);
      try {
        await settle();
        await inScene(exportModel, '.glb');
      } finally {
        setExterior(exterior);
      }
    },
  },
];

export function ExportDialog() {
  const open = useEditor((s) => s.dialog === 'export');
  const setDialog = useEditor((s) => s.setDialog);
  return (
    <Dialog open={open} title="Share and export" onClose={() => setDialog(null)}>
      <Options />
    </Dialog>
  );
}

function Options() {
  const empty = useDesign((s) => s.home.floors.every((f) => Object.keys(f.walls).length === 0));
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const start = async ({ name, run }: Option) => {
    if (busy) return;
    setBusy(name);
    setError(null);
    setDone(null);
    try {
      setDone((await run()) ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(null);
  };

  if (form) return <PresentationForm onBack={() => setForm(false)} />;
  return (
    <>
      <ul className="options">
        {OPTIONS.map((option) => {
          const { name, detail, icon: Icon } = option;
          return (
            <li key={name}>
              <button
                type="button"
                disabled={empty && name !== 'Design file'}
                // Disabling it for real would take the focus out of the window.
                aria-disabled={busy !== null}
                aria-busy={busy === name}
                onClick={() => (option.form ? setForm(true) : start(option))}
              >
                <Icon size={20} />
                <strong>{name}</strong>
                <small>{busy === name ? 'One moment…' : detail}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="done">
        {done}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
