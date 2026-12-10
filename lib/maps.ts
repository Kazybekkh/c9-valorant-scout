type Point = { x: number; y: number };
export type Zone = Point & { name: string; label?: Point };
export type ScoutMap = {
  name: string;
  outline: string;
  rooms: string[];
  zones: Record<"aEntry" | "aSite" | "mid" | "bSite" | "bEntry" | "aHold" | "midHold" | "bHold", Zone> & { cSite?: Zone };
  landmarks?: Zone[];
};

export const mapViewBox = { width: 560, height: 350 };

export function groupMapLocations<T extends Point>(points: T[]) {
  const groups: (Point & { setups: T[] })[] = [];
  for (const point of points) {
    let closest: (typeof groups)[number] | undefined;
    let distance = 42;
    for (const group of groups) {
      const offset = Math.hypot(point.x - group.x, point.y - group.y);
      if (offset > distance) continue;
      closest = group;
      distance = offset;
    }
    if (closest) closest.setups.push(point);
    else groups.push({ x: point.x, y: point.y, setups: [point] });
  }
  return groups;
}

export const maps: ScoutMap[] = [
  {
    name: "Ascent",
    outline: "M86 41H236V76H337V43H480V65H530V122H503V155H465V205H509V253H487V309H365V275H324V318H216V279H168V313H72V279H37V201H70V164H115V124H86Z",
    rooms: ["M99 52H223V111H194V140H127V114H99Z", "M348 54H469V75H518V111H490V143H416V121H348Z", "M134 151H216V117H267V146H343V114H405V154H453V202H403V222H339V201H289V246H223V206H134Z", "M50 213H112V176H161V236H197V268H155V300H84V267H50Z", "M351 235H415V211H453V218H495V242H475V296H378V265H351Z", "M228 258H276V215H311V307H228Z"],
    zones: {
      aEntry: { name: "A Main", x: 431, y: 193 }, aSite: { name: "A Site", x: 464, y: 104 },
      mid: { name: "Mid Courtyard", x: 290, y: 170 }, bSite: { name: "B Site", x: 155, y: 91 },
      bEntry: { name: "B Main", x: 129, y: 176, label: { x: 122, y: 211 } }, aHold: { name: "A Rafters", x: 389, y: 85 },
      midHold: { name: "Mid Top", x: 302, y: 108 }, bHold: { name: "B Market", x: 209, y: 149 },
    },
  },
  {
    name: "Haven",
    outline: "M47 63H195V41H372V62H526V151H495V226H519V296H398V273H352V314H204V272H152V297H49V226H75V141H47Z",
    rooms: ["M58 74H148V132H124V202H86V130H58Z", "M164 74H207V52H361V73H398V125H322V110H247V132H164Z", "M408 75H515V140H483V196H442V127H408Z", "M137 146H224V122H246V172H318V123H339V145H426V198H380V231H332V204H235V230H188V200H137Z", "M60 238H88V211H130V229H185V261H141V286H60Z", "M215 241H347V265H341V303H215Z", "M389 238H438V211H485V236H508V285H410V262H389Z"],
    zones: {
      aEntry: { name: "A Long", x: 459, y: 200 }, aSite: { name: "A Site", x: 470, y: 105 },
      mid: { name: "Mid Courtyard", x: 283, y: 193 }, bSite: { name: "B Site", x: 285, y: 84 },
      cSite: { name: "C Site", x: 111, y: 120 },
      bEntry: { name: "Garage", x: 181, y: 175 }, aHold: { name: "A Tower", x: 416, y: 112, label: { x: 435, y: 84 } },
      midHold: { name: "B Back Site", x: 317, y: 65, label: { x: 344, y: 77 } },
      bHold: { name: "C Platform", x: 97, y: 103, label: { x: 111, y: 88 } },
    },
    landmarks: [{ name: "A Short", x: 393, y: 178 }, { name: "C Long", x: 101, y: 177 }, { name: "C Cubby", x: 122, y: 210 }, { name: "B Window", x: 267, y: 220 }],
  },
  {
    name: "Bind",
    outline: "M45 100H83V60H222V83H276V54H460V88H515V161H490V209H514V277H434V307H317V278H277V312H145V291H65V240H32V163H45Z",
    rooms: ["M94 71H211V111H235V145H157V124H94Z", "M287 65H449V99H504V150H443V128H382V112H287Z", "M56 111H82V137H144V189H112V229H43V174H56Z", "M160 156H249V124H291V151H366V189H318V223H265V200H160Z", "M383 142H435V162H479V221H503V266H431V226H381Z", "M76 242H124V202H151V213H248V251H266V301H156V280H76Z", "M329 234H369V201H389V237H421V295H328Z"],
    zones: {
      aEntry: { name: "A Short", x: 391, y: 179, label: { x: 407, y: 216 } }, aSite: { name: "A Site", x: 426, y: 105 },
      mid: { name: "A Lobby", x: 339, y: 183 }, bSite: { name: "B Site", x: 148, y: 104 },
      bEntry: { name: "Hookah", x: 190, y: 168 }, aHold: { name: "A Tower", x: 361, y: 87 },
      midHold: { name: "Lamps / U-Hall", x: 450, y: 164, label: { x: 450, y: 193 } }, bHold: { name: "B Elbow", x: 112, y: 103 },
    },
    landmarks: [{ name: "Showers", x: 462, y: 252 }, { name: "B Long", x: 89, y: 190 },
      { name: "A Teleporter", x: 344, y: 257 }, { name: "B Teleporter", x: 185, y: 254 }],
  },
];
