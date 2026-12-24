// quests.js — the Lantern Post delivery chain that pulls the courier
// across the whole vale, plus villagers with things to say.
import { TILE, findRoute } from './world.js';

export const QUEST_CHAIN = [
  {
    from: 'village', to: 'harbor', parcel: 'a crate of lantern oil',
    title: 'Oil for the Quay',
    brief: 'Take the lantern oil south to Brinewick Harbor. The road is kind; the meadow shortcuts are not.',
    done: 'The quay lamps will burn all winter. Thank you, courier!',
  },
  {
    from: 'harbor', to: 'lighthouse', parcel: 'the keeper’s new lens cloth',
    title: 'East Along the Shore',
    brief: 'Carry the lens cloth east to Glimmerpoint Light before the fog rolls in.',
    done: 'A clean lens, a safe coast. You have the keeper’s thanks.',
  },
  {
    from: 'lighthouse', to: 'observatory', parcel: 'a box of star charts',
    title: 'Charts for the Starwatch',
    brief: 'Climb north to Aurel Observatory with these star charts. Snow slows feet — take the cart road.',
    done: 'Tonight we read the sky clearly, thanks to you.',
  },
  {
    from: 'observatory', to: 'shrine', parcel: 'an ember in a clay jar',
    title: 'West With the Ember',
    brief: 'Carry the living ember west across the river bridge to the Shrine of First Ember. Do not dawdle.',
    done: 'The first fire breathes again. The vale remembers this.',
  },
  {
    from: 'shrine', to: 'village', parcel: 'the festival banner',
    title: 'Home for the Festival',
    brief: 'Bring the festival banner home to Lantern Village. Everyone is waiting under the windmill.',
    done: 'The banner flies! Lantern Village celebrates its courier!',
  },
];

export const VILLAGER_LINES = [
  'Roads are faster than meadows, courier. Trust the lanterns.',
  'Star shards fell all over the vale. Twenty-four, they say!',
  'The pony cart loves a good road. Off-road, not so much.',
  'Rain in the forest, snow on the peaks — dress for both.',
  'Click the map to pin a waypoint. I do it every market day.',
  'The boat at Brinewick can sail the river all the way north.',
];

export function landmarkPos(world, id) {
  const lm = world.landmarks.find((l) => l.id === id);
  return { x: (lm.tx + 0.5) * TILE, y: (lm.ty + 0.5) * TILE, lm };
}

export function startQuest(state, index) {
  state.questIndex = index;
  state.questStage = 'pickup'; // pickup -> deliver -> done
  state.carrying = false;
  refreshRoute(state);
}

export function currentObjective(state) {
  if (state.questIndex >= QUEST_CHAIN.length) return null;
  const q = QUEST_CHAIN[state.questIndex];
  const targetId = state.questStage === 'pickup' ? q.from : q.to;
  const { x, y, lm } = landmarkPos(state.world, targetId);
  return { quest: q, targetId, x, y, lm };
}

export function refreshRoute(state) {
  const obj = currentObjective(state);
  if (!obj) { state.route = null; return; }
  state.route = findRoute(state.world, state.player.x, state.player.y, obj.x, obj.y + 40);
}

export function trackerText(state) {
  const obj = currentObjective(state);
  if (!obj) return { title: 'The Vale is Yours', lines: ['Every parcel delivered.', 'Free-roam: hunt the 24 star shards!'] };
  const q = obj.quest;
  const dist = Math.round(Math.hypot(obj.x - state.player.x, obj.y - state.player.y) / TILE * 10);
  if (state.questStage === 'pickup') {
    return {
      title: q.title,
      lines: [`Pick up ${q.parcel}`, `at ${obj.lm.name} · ${dist} m`, q.brief],
    };
  }
  return {
    title: q.title,
    lines: [`Deliver ${q.parcel}`, `to ${obj.lm.name} · ${dist} m`, q.brief],
  };
}

// Returns an event string when the courier reaches the objective ring.
export function updateQuests(state) {
  const obj = currentObjective(state);
  if (!obj) return null;
  const d = Math.hypot(obj.x - state.player.x, obj.y + 40 - state.player.y);
  if (d > 74) return null;
  if (state.questStage === 'pickup') {
    state.questStage = 'deliver';
    state.carrying = true;
    refreshRoute(state);
    return 'pickup';
  }
  state.carrying = false;
  state.delivered += 1;
  const finished = state.questIndex;
  if (finished + 1 >= QUEST_CHAIN.length) {
    state.questIndex = QUEST_CHAIN.length;
    state.route = null;
    return 'chain-complete';
  }
  startQuest(state, finished + 1);
  return 'delivered';
}

export function makeVillagers(world) {
  const spots = [
    { lm: 'village', dx: -70, dy: 60, cloak: '#b6493f', trim: '#ffd166', label: 'Mira the Baker' },
    { lm: 'village', dx: 84, dy: 44, cloak: '#3f7d8c', trim: '#fff4e0', label: 'Old Tam' },
    { lm: 'harbor', dx: -58, dy: 30, cloak: '#33415c', trim: '#4dc3ff', label: 'Captain Wren' },
    { lm: 'harbor', dx: 66, dy: 52, cloak: '#7a5aa8', trim: '#ffd9e8', label: 'Sella' },
    { lm: 'lighthouse', dx: 52, dy: 66, cloak: '#e2554f', trim: '#ffffff', label: 'Keeper Bram' },
    { lm: 'observatory', dx: -64, dy: 58, cloak: '#4a3a78', trim: '#c39bff', label: 'Astronomer Io' },
    { lm: 'shrine', dx: 58, dy: 62, cloak: '#c9402e', trim: '#ffb84d', label: 'Emberkeeper Ash' },
  ];
  return spots.map((s, i) => {
    const { x, y } = landmarkPos(world, s.lm);
    return {
      x: x + s.dx, y: y + s.dy, homeX: x + s.dx, homeY: y + s.dy,
      vx: 0, vy: 0, facing: Math.PI / 2, moving: false, walkPhase: 0,
      cloak: s.cloak, trim: s.trim, label: s.label, seed: i * 1.7,
      wanderT: 0, tx: x + s.dx, ty: y + s.dy,
    };
  });
}

export function updateVillagers(state, dt) {
  for (const npc of state.npcs) {
    npc.wanderT -= dt;
    if (npc.wanderT <= 0) {
      npc.wanderT = 2.4 + Math.random() * 3.4;
      npc.tx = npc.homeX + (Math.random() - 0.5) * 190;
      npc.ty = npc.homeY + (Math.random() - 0.5) * 130;
    }
    const dx = npc.tx - npc.x, dy = npc.ty - npc.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      npc.vx = (dx / d) * 42; npc.vy = (dy / d) * 42;
      npc.x += npc.vx * dt; npc.y += npc.vy * dt;
      npc.facing = Math.atan2(dy, dx);
      npc.moving = true;
      npc.walkPhase += dt * 5.2;
    } else npc.moving = false;
  }
}
