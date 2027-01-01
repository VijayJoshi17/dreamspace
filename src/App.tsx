import { PlanView } from './plan/PlanView';
import { Hint } from './ui/Hint';
import { Inspector } from './ui/Inspector';
import { ToolRail } from './ui/ToolRail';
import { TopBar } from './ui/TopBar';
import { useShortcuts } from './ui/useShortcuts';

export function App() {
  useShortcuts();
  return (
    <div className="app">
      <TopBar />
      <ToolRail />
      <main>
        <PlanView />
        <Hint />
        <Inspector />
      </main>
    </div>
  );
}
