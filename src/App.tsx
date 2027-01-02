import { lazy, Suspense } from 'react';
import { PlanView } from './plan/PlanView';
import { useEditor } from './store/editor';
import { useWalk } from './store/walk';
import { AccountDialog } from './ui/AccountDialog';
import { Catalogue } from './ui/Catalogue';
import { CompareDialog } from './ui/CompareDialog';
import { ExportDialog } from './ui/ExportDialog';
import { FloorSwitcher } from './ui/FloorSwitcher';
import { Hint } from './ui/Hint';
import { Inspector } from './ui/Inspector';
import { Notice } from './ui/Notice';
import { ProjectsDialog } from './ui/ProjectsDialog';
import { ShoppingList } from './ui/ShoppingList';
import { ShortcutsDialog } from './ui/ShortcutsDialog';
import { ToolRail } from './ui/ToolRail';
import { TopBar } from './ui/TopBar';
import { useShortcuts } from './ui/useShortcuts';

// three.js is most of the download, so the plan does not wait for it.
const SceneView = lazy(() => import('./scene/SceneView').then((m) => ({ default: m.SceneView })));

export function App() {
  useShortcuts();
  const view = useEditor((s) => s.view);
  const inside = useWalk((s) => s.walker !== null) && view === '3d';
  return (
    <div className={inside ? 'app inside' : 'app'}>
      <TopBar />
      <ProjectsDialog />
      <AccountDialog />
      <ShoppingList />
      <ExportDialog />
      <CompareDialog />
      <ShortcutsDialog />
      <Notice />
      <ToolRail />
      <Catalogue />
      <main>
        {view !== '3d' && <PlanView />}
        {view !== 'plan' && (
          <Suspense fallback={<div className="scene" />}>
            <SceneView />
          </Suspense>
        )}
        <Hint />
        <FloorSwitcher />
        <Inspector />
      </main>
    </div>
  );
}
