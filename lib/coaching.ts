import type { ScoutMap } from "./maps.ts";
import { type Ability, type Side } from "./scouting.ts";

type Callout = keyof ScoutMap["zones"];

const approaches: Record<string, Partial<Record<Callout, string>>> = {
  Ascent: { aEntry: "A Lobby", aSite: "A Main", mid: "Mid Tiles", bSite: "B Main", bEntry: "B Lobby", aHold: "Tree", midHold: "Mid Bottom", bHold: "Defender Spawn" },
  Haven: { aEntry: "A Lobby", aSite: "A Short", mid: "B Window", bSite: "Mid Courtyard", cSite: "C Long", bEntry: "C Cubby", aHold: "A Link", midHold: "C Link", bHold: "C Long" },
  Bind: { aEntry: "A Lobby", aSite: "Showers", mid: "Showers", bSite: "B Long", bEntry: "B Short", aHold: "Showers", midHold: "A Short", bHold: "B Hall" },
};

export function counterplay(map: ScoutMap, zone: Callout, ability: Ability, side: Side, own: boolean) {
  const spot = (map.zones[zone] ?? map.zones.mid).name;
  const approach = approaches[map.name]?.[zone] ?? "a covered approach";
  const site = zone.endsWith("Site");
  if (own) {
    switch (ability) {
      case "trapwire": return side === "attack" ?
        `Move the ${spot} flank trip to the ${approach} approach. Keep a teammate watching the uncovered route until the wire is live.` :
        `Change which edge of ${spot} the trip catches; keep a defender able to swing the contact instead of leaving the lane uncovered.`;
      case "spycam": return side === "attack" ?
        `Hold the ${spot} camera for the post-plant and have the flank player watch ${approach} until it is placed.` :
        `Move the camera off the usual ${spot} mount and make the ${approach} anchor call the first contact if the camera is cleared.`;
      case "turret": return side === "attack" ?
        `Delay the ${spot} turret until the group takes space, then angle it back toward ${approach} to watch the flank.` :
        `Aim the ${spot} turret across the ${approach} lane rather than down it; have the anchor play off the shot cue.`;
      case "alarmbot": return side === "attack" ?
        `Use the Alarmbot to cover the ${approach} flank after taking ${spot}. Assign a player to that route before the bot is active.` :
        `Move the ${spot} Alarmbot deeper toward cover and pair the activation with a teammate's swing, not an isolated duel.`;
      case "nanoswarm": return side === "attack" ?
        `Keep one Nanoswarm for the ${approach} retake route instead of placing both at ${spot}; coordinate the trigger with the player holding the cross.` :
        `Split the ${spot} swarms between the usual trigger and the ${approach} route. Confirm contact before committing the second charge.`;
    }
  }
  switch (ability) {
    case "trapwire": return side === "attack" ?
      `Check the ${spot} wire anchors from ${approach}. Clear the wire with a Shock Bolt or Paint Shells before the entry crosses; if neither is available, shoot an exposed anchor from cover.` :
      `Before reclaiming ${spot}, have the retake lead check for a flank trip from ${approach}. Shoot it from cover while the second player holds the swing.`;
    case "spycam": return side === "attack" ?
      `Use the ${approach} angle to check high surfaces at ${spot}. Shoot the camera before the second player shows; if no mount is visible, break its sightline and clear as a pair.` :
      `Before the retake through ${approach}, check for a camera watching ${spot}. Let a single covered player clear it so the retake group doesn't reveal its route.`;
    case "turret": return side === "attack" ?
      `Smoke the ${spot} turret's view of ${approach}, or flash and trade past its contact; don't dry-swing into the supporting angle.` :
      `Have a covered player take the turret's first contact at ${spot}. The retake partner holds the ${approach} swing until the turret is disabled.`;
    case "alarmbot": return side === "attack" ?
      `Shock or nade the close corner at ${spot} before crossing from ${approach}. If anyone is tagged Vulnerable, let the second player take first contact.` :
      `On the ${approach} retake route, check the close edge of ${spot} for a bot. If triggered, pause the vulnerable player's swing and keep a teammate on the trade.`;
    case "nanoswarm": return side === "attack" ?
      site ? `From ${approach}, check the plant path at ${spot} for a swarm. If the usual spot is denied, wait out the activation or plant in another covered spot.` :
      `Treat the swarm at ${spot} as lane denial before crossing from ${approach}. Clear a visible grenade or pause outside its radius; this placement doesn't establish plant denial.` :
      site ? `If the spike is down at ${spot}, check for post-plant swarms from ${approach}. Bait an activation before a committed defuse and have a teammate cover the tap.` :
      `On the retake from ${approach}, sweep ${spot} for a lane-denial swarm. If it activates, wait outside the radius or take a covered alternate route.`;
  }
}
