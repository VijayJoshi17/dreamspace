import { startWalk } from '../catalog/walking';
import { bestView, roomsToShow } from '../catalog/views';
import type { Pictures } from '../plan/Presentation';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { leaveHome, useWalk } from '../store/walk';
import { takePhoto } from './capture';
import { readyStage, settle } from './stage';

/** More than this makes a booklet that nobody reads. */
const MOST = 16;

/** Photographs the home from outside and every furnished room from its best side. */
export async function photograph(onProgress: (text: string) => void): Promise<Pictures> {
  const before = useEditor.getState();
  const floor = useDesign.getState().design.id;
  const walking = useWalk.getState();
  const pictures: Pictures = { cover: null, rooms: [] };
  try {
    onProgress('The home from outside');
    leaveHome();
    const stage = await readyStage();
    useEditor.getState().setExterior(true);
    await settle();
    pictures.cover = URL.createObjectURL(await takePhoto(stage));

    const { home, goToFloor } = useDesign.getState();
    const rooms = home.floors.flatMap((f, level) =>
      roomsToShow(f).map(({ room }) => ({ room, level, view: bestView(f, room.id) })),
    );
    const shown = rooms.filter((r) => r.view).slice(0, MOST);
    for (const [i, { room, level, view }] of shown.entries()) {
      onProgress(`${room.name}, ${i + 1} of ${shown.length}`);
      goToFloor(home.floors[level]!.id);
      // Looking down a little shows the furniture rather than the ceiling.
      const walker = { ...startWalk(home, level), ...view!, pitch: -0.16 };
      useWalk.setState({ walker, doors: [] });
      await settle();
      const photo = await takePhoto(stage, 52);
      pictures.rooms.push({ name: room.name, src: URL.createObjectURL(photo) });
    }
    return pictures;
  } catch (error) {
    release(pictures);
    throw error;
  } finally {
    leaveHome();
    useDesign.getState().goToFloor(floor);
    useEditor.setState({ view: before.view, exterior: before.exterior });
    if (walking.walker) useWalk.setState(walking);
  }
}

export function release({ cover, rooms }: Pictures) {
  for (const src of [cover, ...rooms.map((r) => r.src)]) if (src) URL.revokeObjectURL(src);
}
