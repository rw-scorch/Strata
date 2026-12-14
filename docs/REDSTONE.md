# Redstone plan

This is the plan for adding Java Edition style redstone to Strata, so players can build the same contraptions and farms they know: sugar cane and wheat farms, piston doors, clocks, item sorters, and the stranger technical builds (quasi-connectivity, BUDs, item-order wireless). It is written from research into how Java Edition behaves, with the sources listed at the end.

## Status

1) **Phase 0 (engine): done in v16.** `src/core/sim/redstone.ts` has:
   - scheduled block ticks with the Java priorities, run before fluids;
   - depth-first neighbor updates in Java order;
   - a 300,000 update budget per tick;
   - entities ticked in creation order and block entities after them.
   Components in a chunk are re-checked when the chunk loads, so buttons and torches never get stuck after a restart.
2) **Phase 1 (signals): done in v16.** Dust, Ember Torch (redstone torch, with burnout), lever, stone and oak buttons and pressure plates, Ember Block, Ember Lamp, Ember Relay (repeater, with delay, pulse extension and locking), Ember Gauge (comparator, with compare, subtract and container reading), and powered oak doors.
   - Dust is solved as a whole network, with updates sent once per changed wire, nearest the source first.
   - Ember Ore appears only in newly generated chunks.
   - Strata names: Emberdust is redstone dust; Ember Relay is the repeater; Ember Gauge is the comparator. The Gauge uses a copper ingot where Java uses nether quartz.
3) **Phase 2 (motion and items): mostly done in v17.**
   - Piston and sticky piston: block events, 2-tick moving blocks, the 12-block limit, immovable blocks (obsidian, spawners, containers, extended pistons), blocks that break when pushed, entities pushed along, and quasi-connectivity (a piston also counts power at the block above it).
   - Watcher (observer): a 2-tick pulse out of its back when the block it faces changes, including when it is moved by a piston.
   - Dropper and dispenser: 4-tick delay, rising edge only, quasi-connectivity. Droppers feed a container in front or drop the item. Dispensers place and pick up water and lava, use bone meal, fire arrows, and drop anything else.
   - Hopper: 8-tick cooldown, pushes before it pulls, pulls from containers or dropped items above, feeds furnaces by Java's slot rules, and locks while powered.
   - Comparators read hoppers, droppers and dispensers.
4) **v18 additions:**
   - Java's piston structure resolver: Tidegel (slime) and Sapwax (honey) blocks drag every block stuck to them, they do not stick to each other, and the 12-block limit counts the whole structure.
   - Block states are captured before anything is destroyed, and moving blocks are placed farthest first, like Java. A Thunder Keg (TNT) that is lit by an update in the middle of a push still arrives.
   - TNT duplicators (v29): a Torch or Ladder stuck to the side of a Slime or Honey block rides along with it, the way Java's dead coral fan does. When a push or pull moves a TNT block that touches one of these riders, the TNT is lit and the block still arrives, so every cycle drops one lit TNT and keeps the original. Java tutorials work if you use a Torch or Ladder where they place the coral fan.
   - Short pulses: a sticky piston that is unpowered before its push finishes leaves the block behind ("spitting").
   - Entities move with the blocks over the 2 ticks: a piston facing up lifts you, pushed blocks shove you out of the way, and blocks moving sideways carry you only if they are sticky. A Slime Block that is pushed into you launches you in that direction, like Java's slime launchers (v29).
   - Smooth piston animation on the client.
   - Thunder Keg (TNT): 4-second fuse, Java's explosion rays and blast resistance, chain reactions, no block damage in water, and dispensers can place lit kegs.
5) **v33:** wooden and iron trapdoors open on a rising edge and close on a falling edge, and iron trapdoors only respond to redstone. A trapdoor tapped open by hand stays open until its power changes. Whether a trapdoor was last powered is kept in memory only, so after a restart the first update with power present opens it.
6) **v34:** sculk sensors. A sensor hears footsteps (not sneaking), mining and block placing within 8 blocks. It then gives power 15 on every side for 30 ticks, strongly powers the block it sits on, and rests for a 10-tick cooldown. A sensor set off by a player also wakes sculk shriekers within 8 blocks. Big dripleaf stays level while powered.
7) **v75 and later:** daylight detector, target block, trapped chest, note block, jukebox reading, lightning rod, copper bulb, crafter and shelves.
8) **v109 (a pass over the Java rules, component by component).** Each rule below was read from the Minecraft Wiki, tried in Strata, and fixed where Strata differed.
   - **Height.** Redstone now works up to the top of the world (y 527). It used to stop at y 256, and pistons at y 255. A piston never pushes a block or its own head out of the top.
   - **What a piston can move.** Decided per block from one table, by Java's rule: a few named blocks and everything with saved contents cannot be moved; soft blocks break; glazed terracotta can be pushed but never pulled and does not stick to slime or honey; everything else moves.
     - Cannot be moved: barrel, smoker, blast furnace, signs, hanging signs, banners, campfires, beacon, lectern, bee nest and beehive, anvil, enchanting table, grindstone, lodestone, crying obsidian, respawn anchor, ender chest, conduit, sculk sensor, shrieker and catalyst, daylight detectors, creaking heart, as well as the chests, furnaces, hoppers, droppers, dispensers, crafters, jukeboxes, brewing stands, shelves, spawners and vaults that were already fixed.
     - Break and drop: melons, pumpkins, carved pumpkins, jack o'lanterns, leaves, beds, cake, candles, lanterns, bell, dragon egg, scaffolding, moss blocks and moss carpet, budding amethyst and amethyst buds, sea pickles, turtle eggs, pointed dripstone, heads, copper golem statues, decorated pots (the pot, its sherds and its contents drop), shulker boxes (one box item that keeps its contents), suspicious sand and gravel (nothing drops), coral fans, vines and other plants, and fire.
     - Trapdoors of every kind move. The older ones used to break.
   - **Waiting after pulling back.** A piston that pulls back is busy for 2 ticks, like Java's moving piston base. It ignores power changes for that time, cannot be pushed by another piston, checks its power once at the end, and so extends again 3 ticks after it started back at the earliest.
   - **Observers.** An observer that is on when a piston moves it arrives switched off and gives no new pulse. It used to stay on for ever.
   - **Quasi-connectivity** applies to pistons, droppers and dispensers only. Crafters no longer have it.
   - **Which blocks carry power.** Target blocks carry power (and are still a power source), and so do mangrove roots. TNT, farmland and sea lanterns do not.
   - **Comparators** also read: barrel, shulker box, blast furnace, smoker and decorated pot (by how full); cake (2 per slice left, 14 for a candle cake); composter (its level, 8 when ready); crafter (slots that are filled or switched off, 0 to 9); end portal frame (15 with an eye); respawn anchor (0, 3, 7, 11, 15); bee nest and beehive (honey level 0 to 5); and a sculk sensor that is on (1 for a step, 12 for a broken block, 13 for a placed block).
   - **Sculk sensors.** Strength is `max(1, 15 - floor(15 / 8 x distance))` with the distance in a straight line. The vibration takes one tick per block to arrive. A sensor with a vibration on its way hears nothing else, and of two vibrations in the same tick the nearer one wins.
   - **Daylight detectors** follow Java's curve exactly, checked against the wiki's table at both ends of all 31 time bands: 15 from 4295 to 7705, falling to 0 from 13670 to 22330. Inverted detectors read 0 by day and 11 at clear midnight. Rain and thunder lower the reading.
   - **Hoppers.** Smokers and blast furnaces follow the furnace slot rules (top to the ingredient slot, sides to fuel only, bottom takes only finished items). A hopper or dropper pointing down into a composter feeds it, and a hopper underneath takes the bone meal when it is ready.
9) **Known differences left alone:**
   - A chest under a solid block still opens and still reads normally. In Java it cannot open and reads 0.
   - A composter goes from level 7 straight to ready. Java waits 20 ticks.
   - A jukebox does not give power while it plays.
   - Wool does not block vibrations, and only steps, breaking and placing make them.
   - Books on lecterns arrived in v116 (see item 13).
10) **v111 (new blocks, Java rules).**
   - Buttons for spruce, birch, jungle, acacia, dark oak, cherry, mangrove, crimson, warped, bamboo and pale oak stay on 30 ticks and are pressed by arrows. The polished blackstone button stays on 20 ticks, like stone.
   - Pressure plates of the same woods sense everything, items included. The polished blackstone plate senses only players and creatures, like stone.
   - Light weighted plate: one level per entity, up to 15. Heavy weighted plate: one level per ten entities, rounded up, so 141 or more give 15. A dropped stack counts as one entity. Both re-check every 10 ticks, follow the count up and down, and strongly power the block below.
   - Tripwire hooks hang only on the side of a solid block. Two hooks facing each other with 1 to 40 strings between them attach. Anything that touches the string (players, creatures, items, arrows) powers both hooks: 15 to their neighbours and strong power into the block each hangs on. The string re-checks every 10 ticks. Breaking a string gives a 10-tick pulse; cutting it with shears gives none. String places tripwire.
   - The calibrated sculk sensor hears 16 blocks away with strength `max(1, 15 - floor(15/16 x distance))`, stays on 10 ticks and rests 10. Its amethyst side faces the player who placed it and is its input: a signal of n there makes it hear only frequency n. It gives power out of every side except the input and strongly powers the block below, and a comparator reads the frequency it heard.
11) **v112:** a note block that changes between powered and unpowered sends block updates to its six neighbours, as Java's does. The Minecraft Wiki's block update page lists the blocks whose state changes do not: hoppers, droppers, dispensers, lamps, observers, doors, trapdoors, fence gates and pistons. Piston doors put a note block above a piston that is powered through quasi-connectivity, so the note block's update makes the piston notice when its pulse ends.
12) **v113 (read from Minecraft's own code).** Ryan's installed 26.4-rc-1 game was decompiled locally, only the redstone classes, and read to check timings and order. No Minecraft code is in Strata; everything below is Strata's own code written from what the code does.
   - **Update order.** Neighbour updates sent while another update is running are handled in the order they were sent, depth first, like Java's update queue. Strata used to handle a batch last-sent first. A single block's notice (a repeater or observer telling the block in front of it) now waits its turn in the same queue.
   - **Placing and breaking.** A block's own effects run first (a torch updating around each neighbour, a broken powered lever updating itself and its block, a broken repeater updating the block in front), then the update around the changed spot. A broken observer that is on now tells the blocks around the block it was powering.
   - **Dust.** Each dust piece works out its own strength when a neighbour changes (its strongest non-dust signal, or the strongest neighbouring dust minus 1, including dust a step up or down). When it changes, it updates itself and its six neighbours, in the order Java's hash set gives those seven positions. The whole-network solver is kept only to repair dust when a chunk loads. Switching off a 16x16 dust field takes about 25,000 updates, as in Java.
   - **Torches** that turn on or off now update their own neighbours after updating around each of them. A lamp right beside a torch used to stay lit.
   - **Levers, buttons and tripwire hooks** update around themselves twice, then around their block.
   - **Pistons** update where the pushed blocks were and the head's spot, not where the blocks are going, so a piston waiting for an update next to the landing spot wakes when the block lands. When a piston pulls back early, only its head and, for a sticky piston, the block right in front of it (which it drops) finish at once; the rest land on time. Pulling back updates around the piston before the head.
   - **State changes that Java passes on:** note blocks (v112), copper bulbs, bells, shelves, sculk sensors (also when their cooldown ends), repeater delay changes and lightning rods.
   - **Bells** ring when they get a signal, once per rising edge.
   - **Lightning rods** power only the block they stand on, strongly, so components beside that block react; components beside the rod itself do not.
   - Comparators reading a container are notified through the queue. A piston that finishes pulling back checks itself before updating around it, and a block that lands from a push checks itself last.
13) **v116 (lecterns, from Minecraft's own code).**
   - A lectern with a book gives a comparator reading of 1 to 15 for how far through the book it is open: `floor(page / (pages - 1) * 14) + 1`, or 15 for a one-page book. With no book it reads 0.
   - Turning a page powers the lectern for 2 game ticks. It gives signal 15 on every side and strongly powers only the block below it, which then powers what is next to that block.
   - Placing or taking the book, turning a page and breaking a powered lectern update the lectern and the block below it.
14) **v117 (water and shape updates, from Minecraft's own code).**
   - **Items in water.** Each tick an item is pushed by the current, slowed (x0.99 sideways when more than 0.1 deep, with a tiny lift instead of gravity), moved, slowed again (x0.98, or x0.98 times the floor's slipperiness on the ground), then pushed again from where it ended up. Each push is 0.014 blocks per tick along the water's flow, which is why items in Java streams race along at up to about 18 blocks a second (Mojang's bug MC-127120).
   - **Water's flow** follows Java: a block flows toward lower neighbours and toward drops beside it, sources next to flowing water push too, and falling water beside a wall pulls hard downward.
   - **Shape updates** are their own pass in the update queue, sent after a change's neighbour updates, to the six neighbours west, east, north, south, down, up. Observers start their pulse from them, attached blocks (torches, ladders, plants and the rest) check their support from them, and repeaters re-check side locking. A chain of shape updates stops after 512 steps, as in Java.
15) **v118 (note blocks and sculk, from Minecraft's own code).**
   - **Note blocks.** The instrument comes from Java's own block list (every block's instrument, including copper's four trumpets and blocks that copy their base block, such as stairs and slabs). A mob head on top plays that mob's sound at a fixed pitch with no note particle; anything else on top silences it. Pitch is 2^((note - 12) / 12). Playing sends a note block vibration (frequency 10). Tuning changes the block, so observers see it; striking or powering it only plays, so observers don't, unless the powered state changes. When the block under or over a note block changes its instrument, the note block sends shape updates, so an observer watching it fires, as in Java where the instrument is part of the block state.
   - **Vibrations.** Every Java game event has its frequency from Java's table (steps 1 up to explosions and deaths 15). A wool block on the line between the event and the sensor blocks it (all six of Java's slightly shifted lines must pass through wool). Events on wool, wool carpets and wool-made items are dampened, and a sneaking player's steps, landings, shots and eating are ignored. Mobs' steps and landings count, not just players'. An activated sensor makes any amethyst block touching it resonate, sending a new vibration of the same frequency from the amethyst, so signals can be relayed.
   - **Item-order wireless.** Entities tick in the order they were created, and items made in the same tick keep that order (checked by test).
16) **v119 (farmers and farm plants, from Minecraft's own code).**
   - **Farmer villagers** carry Java's 8-slot inventory. They harvest ripe crops on farmland around them by breaking them with drops, pick up the drops, and replant empty farmland from the seeds, potatoes, carrots or other plantable items they carry. They walk to wanted items within 4 blocks and pick up items touching them (seeds, crops, bread and food; farmers also bone meal). At their composter (every 300 ticks, half the time) they bake 3 wheat into each bread, up to 3 a visit unless they carry over 36 bread, compost seeds above 10 of a kind (up to 20 a visit), and take out finished bone meal. They use bone meal on growing crops beside them.
   - **Sharing.** Villagers that meet throw half a stack (only if it is over half full or over 24) of spare food when they carry 24 or more food points, to farmers always and to others only if those carry under 12. A farmer with over 32 wheat throws half of it, and other villagers throw farmers the seeds and bone meal farmers want. Thrown items fly as real items, so hoppers and farms can catch them.
   - **Food and breeding.** A villager's food is its food level plus the food points it carries (bread 4, carrot, potato and beetroot 1). Breeding takes 12; they eat carried food first, as in Java.
   - **Plants.** Crop growth speed is Java's (1 + 3 for wet farmland below + 3/4 for each wet farmland around, halved when crops of the same kind are on both axes or diagonally). A cactus that reaches age 15 always grows a new block, which breaks into an item next tick if a block is beside it (cactus farms). A cactus keeps aging after sprouting a flower. Bamboo stops growing with a 25% chance for each new block once it is 11 tall, and always by 16.
17) **v120 (pearls and chunk tickets, from Minecraft's own code).**
   - **Pearls** move like Java's thrown projectiles: gravity 0.03 blocks per tick, then drag of 0.8 in water or 0.99 otherwise, then a hit test along the move against block collision boxes (a pearl that starts inside a box hits it), then the move, then bubble columns (inside: up to 0.7 rising by 0.06 a tick, or down to -0.3 falling by 0.03; at a column top with nothing above: up to 1.8 rising by 0.1, or down to -0.9). On a hit the owner goes to the pearl's position from before that tick. Pearls never despawn by age, vanish when the owner dies, and are saved with the owner on logout and restored on login.
   - **Tickets.** A ticket of level L keeps chunks at distance d at level L + d: 31 or lower runs entities and random ticks, 32 runs block ticks, 33 is loaded. Pearls place level 31 for 40 ticks, renewed each tick while the owner is online. Portal travel places level 30 for 300 ticks at the destination. /forceload places level 31 and is saved as a world rule. A pearl or portal ticket does not run out while its chunk is still loading.
   - **Waiting ticks.** Scheduled block ticks in a chunk that is not loaded stay scheduled until it loads.
18) **v121 (iron golems and slime chunks, from Minecraft's own code).**
   - **Golems.** A villager wants a golem if it slept in the last 24000 ticks and has not seen a golem for 600 ticks; villagers look for golems every 200 ticks in a box 16 blocks around them. A summon needs that many wanting villagers in a box 10 blocks around the caller: 3 when panicking (checked when the game tick is a multiple of 100) or 5 at gossip (at most once per 1200 ticks for each villager). It tries 10 random columns within 8 blocks, scanning from 6 above to 6 below for the first floor that is not a banned block (glass, panes, leaves, ice, glowstone, sea lantern, beacon, conduit, tnt, cactus, cobweb), is solid and has air or liquid above; it fails that column if the golem's 3 blocks are not clear, dry, free of rails and redstone sources.
   - **Panic.** Villagers panic for 40 ticks after being hurt, or while one of Java's hostile mobs is within its own distance with a clear line from eye to eye (collision boxes, so glass blocks it).
   - **Slime chunks** use Java's seed formula and random generator. Slimes try a random height from the bottom to just above the surface; in a slime chunk 1 in 10 tries below y 40 can spawn, and swamp tries at y 51 to 69 succeed with the moon's brightness when the light is no more than a random 0 to 7.
19) **v122 (raids and spawn rules, from Minecraft's own code).**
   - **Villages.** A position is a village if its 16-block section is within one section (in all three directions) of a section holding a bed or workstation claimed by a living villager; inside a generated village's bounds also counts while one of its villagers lives.
   - **Raids.** Raid Omen records the player's block; the raid centre is the average of claimed beds and workstations within 64 blocks of it, or that block. Every wave waits 300 ticks. During the wait a spawn spot is searched every 5 ticks (8 tries) until one is found: angle steps of pi/8 from a random start, distance 32 x (0.22 x seconds left - 0.24) plus 0 to 2 times that factor, on the surface, within 96 blocks of the centre's height, outside the village unless 7 seconds or fewer are left, loaded 10 blocks around and running, on a valid floor or snow. If none is ready when the wait ends, 6 rounds of 20 tries are made before the raid stops. Every 20 ticks raiders 112 or more blocks away leave, and a centre that is no longer a village moves to the nearest village section within 2; with none, the raid is lost (or simply stops before the first wave).
   - **Spawning.** The floor must be a valid spawn block (bedrock, glass, leaves, ice, barrier and blocks giving light 14 or more never are; magma only for fire-immune mobs; full opaque blocks and blocks with a full top face are). The feet and head blocks must not be full blocks, liquids, rails, redstone sources, fire, lava, cactus or powder snow, and the mob's box must not touch any collision box or liquid.
20) **v123 (always running).** Staff can mark a world to keep ticking with no players. The room's tick loop keeps running (its own pending timers keep the server object in memory) and a one-minute alarm restarts it after a deploy or restart. With nobody online only ticketed chunks run entities and random ticks, as on a Java server with no players. The setting is ignored while the world's hosting has lapsed.
21) **v124 (trial chambers, from Minecraft's own code).** Trial spawners run Java's states: waiting, active, waiting to eject (40 ticks), ejecting (one reward every 30 ticks per detected player, from one table chosen per run: key or consumables 50/50, ominous key 3 to consumables 7), cooldown (36000 ticks). Players are looked for every 20 ticks within 14 blocks; the first must be in clear view of the spawner's centre. Mobs spawn within 4 blocks and 1 block up or down, need room for their body, a valid floor and a clear view of the spawner, and come every 20 ticks up to the simultaneous limit. Bad Omen turns into Trial Omen for 18000 ticks per level when a spawner sees its holder, and the spawner turns ominous until its cooldown ends; ominous spawners drop a hazard above a detected player every 160 ticks, 60 ticks after a warning.
22) **v125 (brushing, from Minecraft's own code).** Each suspicious block keeps its own brush count. A brush counts at most once every 10 ticks; 10 brushes uncover the find. Dust stages are 0 at no brushes, 1 under 3, 2 under 6 and 3 from 6. Forty ticks after the last brush the count drops by 2 every 4 ticks until it is gone.
23) **v126 (villager work, from Minecraft's own code).** A villager restocks when, during work hours, it stands within reach of its claimed job site and has used some trade, at most twice per game day and only 2400 ticks after the first. Restocking sets each trade's demand to demand + uses - (max uses - uses) and clears uses. A trade's first cost becomes base + max(0, floor(base x demand x multiplier)), clamped to 1 to 64, with a multiplier of 0.2 for tools, armour and enchanted items and 0.05 otherwise, before Hero of the Village and gossip discounts.
24) **v127 (trail ruins and the last sherds, from Minecraft's own data).** Trail ruins use Java's archaeology rules: houses turn gravel into suspicious gravel with the common table at most 6 times and the rare table at most 3 times, roads and the tower top at most twice with the common table, and 20 % of gravel becomes dirt and a further 10 % coarse dirt, with 10 % of mud bricks packed mud. The common table has 31 entries with Java's weights (45 in all) and the rare table 12 entries of weight 1. Trial chamber pots use Java's corridor pot table (emerald 125, arrow 100, iron ingot 100, trial key 10, diamond 5, emerald block 5, diamond block 1; the Creator music box disc is left out because Strata has no such disc). The relic disc gives comparator signal 14, and the bogged attack interval is 50 ticks on hard and 70 otherwise. Layout, spacing and pictures are Strata's own.
25) **v128 (creaking hearts and copper golems, from Minecraft's own code).** A creaking heart outputs 15 - floor(min(distance, 32) / 32 * 15) on a comparator while its creaking lives, and 0 otherwise, recomputed every tick. A copper golem counts as a viewer of the chest it is checking (for 60 ticks, opening at tick 1), so a trapped chest gives power and its lid opens, as in Java.
26) **v135 (redstone lens).** Staff can turn on `/redstone debug` to see signal levels (dust, outputs, strong and weak power, device inputs) and the order of scheduled ticks, neighbour updates and scheduling on the last busy tick. The engine's `trace` hook is null unless a lens is on, so normal play pays nothing for it.
27) **Not yet:** nothing from the original redstone plan.

## Goals

1) **Java parity first.** Builds copied from a Java tutorial should work the same in Strata, including the odd parts players rely on: quasi-connectivity, block update detectors, repeater locking, observer pulses, torch burnout and the 12-block piston limit.
2) **Deterministic and server-side.** Redstone runs only in the authoritative simulation (`WorldSim`), on the Durable Object for servers and in the local session for single player. Clients only draw results. The same inputs always give the same outputs, so timing-sensitive builds (and item-order wireless) are reliable.
3) **Cheap enough for a Durable Object.** Dust is solved as a network rather than recursively, updates have a per-tick budget, and redstone only runs inside the simulation distance.
4) **Old worlds keep working.** New blocks get new IDs; nothing existing changes meaning.

## How Java times things

1) **Ticks.** The game runs at 20 game ticks per second. A "redstone tick" is just a community name for 2 game ticks (0.1 s); there is no separate redstone clock. Repeater delays of 1 to 4 redstone ticks are 2, 4, 6 or 8 game ticks.
2) **Tick phases.** Each game tick runs, in order: scheduled block ticks, scheduled fluid ticks, raids, chunk work in random order (mob spawning, snow and ice, random ticks), block events, entities, block entities, then game events (vibrations). Strata's `WorldSim.tick()` will be reordered to match.
3) **Scheduled tick priority.** Block ticks run by priority, then in the order they were scheduled:
   - -3: a repeater facing the back or side of another repeater or comparator;
   - -2: a repeater that is turning off;
   - -1: other repeaters, and comparators facing the back or side of another diode;
   - 0: everything else.
   Fluid ticks have no priority and run after block ticks. Java caps scheduled ticks at 65,536 per game tick.
4) **When pistons start.** A piston powered during the scheduled tick, random tick or block event phase starts in the same tick's block event phase. One powered during the entity or block entity phase, or by a player, starts in the next tick's block event phase. Pushed blocks arrive in the block entity phase, and a stroke takes 2 game ticks.

## Block updates

Java has three kinds of update, and builds depend on all of them.

1) **Neighbor changed (NC).** Sent to the six neighbors in the order west, east, down, up, north, south. Redstone components react to these.
2) **Post placement, or shape (PP).** Sent in the order west, east, north, south, down, up. Attached blocks check their support, connecting blocks (dust, fences) recalculate their shape, repeaters check locking, water schedules a flow tick, observers schedule a pulse.
3) **Comparator updates.** When a container's contents change, comparators next to it, or behind one solid block, recalculate. The order is north, east, south, west.
4) **Depth first.** If A updates B and C, and B updates D and E, the order is B, D, E, C.
5) **Extra reach.** Most updates reach only the six neighbors. Exceptions: redstone torches and dust update the neighbors of their neighbors; levers, buttons and pressure plates also update the block they hang on and its neighbors; repeaters, comparators and observers update the block they face and that block's neighbors.
6) **Silent changes.** Many state changes send no NC update: crop and plant growth, repeater and comparator state, lamp toggling, doors and trapdoors. This is exactly why observers exist, and why sugar cane farms need them.

Strata today has ad hoc support checks (`checkSupport`, `scheduleFluidAround`). Phase 0 replaces these with a single update system using the orders above.

## Power rules

1) **Signal strength** runs from 0 to 15. Dust loses 1 per block of dust, so it reaches at most 15 blocks. Dust-to-block and dust-to-device transfers don't lose strength.
2) **Strong and weak power.** An opaque block powered by a power component, repeater or comparator is strongly powered: it powers dust next to it (including above and below). An opaque block powered only by dust is weakly powered: it powers repeaters, comparators and mechanisms, but not dust. One opaque block can't power another directly. Transparent blocks are never powered.
3) **Dust.**
   - An isolated wire is a cross that points all four ways; using it toggles it to a dot that only powers the block under it.
   - It connects to wire one block higher or lower unless an opaque block cuts the corner.
   - It powers the block under it and the blocks it points into.
   - In Java it doesn't bend toward mechanisms on its own.
   - Power goes down through opaque blocks but not transparent ones.
4) **Activation.**
   - Edge-triggered blocks act on a rising edge: dispensers, droppers, note blocks.
   - Level-following blocks track their input: lamps, pistons, hoppers.
   - Doors, trapdoors and fence gates open on a rising edge and close on a falling edge.
5) **Quasi-connectivity (Java only).** Pistons, sticky pistons, dispensers and droppers also activate if the space above them would be activated, even if that space is air. Crafters and powered rails don't. If the power arrives without an update reaching the piston (the source can be up to three blocks away, but updates reach two), the piston waits in that state until something updates it. That is the block update detector (BUD) behavior many builds use.

## Components and their numbers

| Component | Behavior to reproduce |
|---|---|
| Lever | On and off instantly. Strongly powers the block it is on. |
| Stone button | On for 20 game ticks. |
| Wooden button | On for 30 game ticks; an arrow keeps it pressed while it stays in the button. |
| Wooden and stone pressure plates | Wooden plates detect all entities, stone plates only players and mobs. They release at the next multiple of 10 ticks after the last entity leaves, with at least 20 ticks on. |
| Weighted pressure plates | Output depends on entity count. Light and heavy weights use different scales. |
| Redstone torch | Lit unless its attachment block is strongly powered. Changes after 2 game ticks. Strongly powers the block above and weakly powers its other neighbors, but not the block it is on. Burns out if forced off more than 8 times in 60 ticks; it may relight after 160 ticks. |
| Redstone block | Always 15. Movable by pistons. |
| Repeater | Delay of 2, 4, 6 or 8 game ticks. Restores the signal to 15 and strongly powers the block in front. Extends short on-pulses to its delay and swallows short off-pulses. A powered repeater or comparator facing its side locks it. |
| Comparator | Compare mode outputs the rear signal unless a side is stronger. Subtract mode outputs rear minus the strongest side, with a floor of 0. Takes 2 game ticks and ignores 1-tick blips. Reads containers through one solid block: output = floor(1 + (sum of slot fullness / slots) x 14), where an empty container gives 0. |
| Observer | Detects any block state change in front (crop age, sugar cane and kelp growth, dust shape), but not container contents. Pulses 15 from its back for 2 game ticks after a 2-tick delay. Pulses again after being moved, which is how flying machines work. |
| Piston and sticky piston | Pushes up to 12 blocks. Some blocks are immovable (obsidian, bedrock, spawners, vaults, extended pistons); containers break when pushed in current Java (barrels, chests, furnaces, hoppers, dispensers). Attached blocks drop. A stroke takes 2 game ticks. A pulse under 3 game ticks makes a sticky piston drop its block. Slime and honey blocks drag neighbors (honey doesn't stick to slime). |
| Dispenser and dropper | Act 4 game ticks after a rising edge, ignoring input in between. They pick a random filled slot when firing, not when triggered. Droppers feed containers. Dispensers place and pick up water and lava, use bone meal, shoot arrows and equip armor. Quasi-connectivity applies. |
| Hopper | Moves 1 item, then waits 8 game ticks. Collects item entities in the full block above unless a solid block covers it. Pushes before it pulls in the same tick. Any redstone power locks it, and it waits 2 game ticks after unlocking. Comparators read it (1 item gives 1, and one unstackable item gives 3). |
| Rail | Connects to neighbouring rails into straights, curves and slopes, like Java. Plain rails can curve; the others are straight only. |
| Ember Rail (powered) | Powered rails pass power up to 8 rails along the line. When on, a cart speeds up by 0.06 blocks per tick up to 0.4; when off, it brakes and stops. A cart against a solid block on a powered rail is pushed away from it. |
| Sensor Rail (detector) | Gives 15 while a cart is on it, checked every 20 ticks, and powers the block below strongly. Comparators can read it. |
| Trigger Rail (activator) | When powered, lights a Keg Cart (80-tick fuse) and throws riders out. Passes power like an Ember Rail. |
| Redstone lamp | Turns on at once and off after a short delay. |
| Daylight detector | Updates once a second from sky light and time; it can be inverted for night. |
| Target block | Output 1 to 15 by how close to the center it is hit. Arrows hold it for 20 ticks, other projectiles 8. |
| Sculk sensor | Detects vibrations within 8 blocks, travelling 1 block per tick. Output strength falls with distance. Active for 30 ticks, then a 10-tick cooldown. A comparator reads a frequency of 1 to 15 by event type (block place 13, block destroy 12, container open 10). Wool blocks it. |
| Calibrated sculk sensor | Active for 10 ticks and has twice the range. Filters by frequency. |

## Wireless redstone

Java players use three kinds of wireless:

1) **Sculk sensors.** Calibrated sensors listen for one vibration frequency, and amethyst can relay vibrations. This needs the game event system (phase 4).
2) **Item-order wireless.** Java ticks entities in one global list, sorted by when they were created. Builds drop two items in the same tick and check whether a third item from a far-away transmitter landed between them in that order. Strata's entity map already keeps insertion order, so this works if:
   - entities are always ticked in creation order;
   - items created in the same tick keep that order;
   - block events and scheduled ticks happen in Java order.
   The tick phase work in phase 0 is what makes this reliable.
3) **Chunk-based tricks** such as ender pearl loaders, which depend on chunk loading. Strata only simulates near players, so these are out of scope.

## Farms this unlocks

1) **Sugar cane.** An observer watches the cane; when it grows, the observer fires a piston that breaks the cane, and hoppers or a water stream collect it. Cane grows one block every 16 random ticks (about 18 minutes on average), up to 3 tall. This needs observers that see silent growth, pistons, breaking with drops, and hoppers.
2) **Wheat, carrots, potatoes.** Water dispensers flush the field: flowing water breaks crops and carries the items to hoppers. Farmer villagers can harvest and replant on their own. This needs dispensers placing and picking up water, water breaking crops (already true), items carried by flowing water, and hoppers.
3) **Kelp.** Observers watch the kelp grow and pistons cut it (v15 adds kelp).
4) **Cactus, bamboo, pumpkins and melons.** Pistons or flying machines harvest them. These need the plants, slime blocks and observers.
5) **Cobblestone.** Lava next to water. v15 fixes lava and water updates so generators work reliably.

## Phases

### Phase 0: engine

1) Reorder `WorldSim.tick()` into the Java phases above, and tick entities in creation order.
2) Add one scheduled tick queue with priorities (replacing the fluid-only queue) and a block event queue.
3) Add one update system with NC, PP and comparator updates in Java order, depth first. Port support checks, fluids and falling blocks onto it.
4) **Block IDs.** Strata stores an 8-bit ID and 8 bits of state per block, and IDs 179 to 255 are free. That's enough for phases 1 and 2 (about 40 blocks). Later phases need a chunk format with 16-bit IDs, migrated on load, so this is designed now.
5) **Saving:**
   - pending scheduled ticks and block events are saved with the world (Java saves tile ticks per chunk);
   - single player saves them through `WorldState`, and servers through the DO's SQLite store.
6) **Budget:** a per-tick update and scheduled-tick budget (initially 20,000 updates). Work beyond the budget is deferred and logged for operators, so a lag machine slows only itself.
7) **Simulation distance.** Redstone only runs in ticking chunks. Updates that reach an unloaded chunk are dropped, as in Java.
8) **Anti-xray.** Pistons and observers must call `revealAround` when they move or expose blocks, so they can't be used to find hidden ores.

### Phase 1: signals

1) Dust, using a network solver like Alternate Current: compute the whole network's power first, then send updates once per changed wire in a fixed order.
   - The order follows Java's Redstone Experiments: segments nearer the source first, with ties going left first.
   - This keeps behavior close to Java while being up to 20 to 30 times cheaper than recursive dust.
2) Redstone torch with burnout, lever, buttons, pressure plates, redstone block, lamp.
3) Repeater, with delay, locking and priorities.
4) Comparator, with both modes and container reading.
5) Iron door, iron trapdoor, and redstone on wooden doors, trapdoors and fence gates.
6) Recipes and textures. Original Strata textures, and pack textures when a pack is active.
7) Mesher work: dust shapes and colors by power, the diode models, and torch sides.

### Phase 2: motion and items

1) Piston and sticky piston:
   - block events and the moving-block entity, rendered as smooth motion on the client;
   - the 12-block limit, the immovable and break-on-push lists, short pulses and quasi-connectivity;
   - entities pushed along.
2) Observer.
3) Dispenser and dropper, with their item behaviors.
4) Hopper, with the timing above.
5) Slime and honey blocks.
6) Daylight detector and target block.
7) Items carried by flowing water at Java speeds, which farms need.

### Phase 3: farms and villagers

1) Farmer villagers harvest and replant.
2) Pumpkins and melons, cactus farms and bamboo.
3) Test farms built from well-known tutorial designs, measuring output per hour against Java numbers.

### Phase 4: advanced

1) Sculk sensors, calibrated sensors, the vibration frequency table, and amethyst relays.
2) Minecarts and rails: powered, detector and activator rails, hopper and chest minecarts.
3) TNT, the crafter, and copper bulbs (Strata's copper lamp becomes a toggling bulb).
4) Item-order wireless verified with a test build.

## Testing

1) **Golden circuits.** Each circuit is built in a unit test and stepped tick by tick, checking power levels against Java behavior: repeater clock, observer clock, hopper clock, RS NOR latch, T flip-flop, 2x2 piston door, BUD, torch burnout, comparator subtraction, and a QC piston that only fires on update.
2) **Determinism.** The same build run twice, and on client and server code paths, gives identical tick-by-tick traces.
3) **Performance.** A 1,000-dust network and a 64-piston flying machine are timed against the DO tick budget.
4) **Farms.** Output per simulated hour for the sugar cane and wheat farms matches the expected rates within tolerance.

## Sources

1) https://minecraft.wiki/w/Redstone, https://minecraft.wiki/w/Redstone_circuits (could not be fetched; the same articles were read from the November 2025 mirror at wiki.ronlab.site)
2) https://minecraft.fandom.com/wiki/Redstone_mechanics
3) https://redstone.build/chapter1
4) https://minecraft-archive.fandom.com/wiki/Redstone (could not be fetched)
5) Minecraft Wiki (fandom): Tick, Block update, Piston, Observer, Redstone Comparator, Redstone Repeater, Redstone Dust, Hopper, Sculk Sensor, Tutorials/Sugar cane farming
6) Minecraft Wiki mirror (wiki.ronlab.site, November 2025): Redstone torch, Redstone circuits, Quasi-connectivity, Redstone Experiments, Redstone components, Piston, Dispenser, Tutorial:Crop farming, Lava, Water
7) Alternate Current (SpaceWalkerRS), an efficient non-locational dust algorithm: https://modrinth.com/mod/alternate-current
8) r/redstone discussion of Java item-order wireless redstone
9) Minecraft Wiki mirror (wiki.ronlab.site, November 2025), read for v109: Piston, Redstone Comparator, Observer, Redstone Repeater, Quasi-connectivity, Crafter, Sculk Sensor, Hopper, Dispenser, Redstone Torch, Pressure Plate, Target, Daylight Detector, Jukebox, Composter, Sea Lantern, and the conductivity lists
