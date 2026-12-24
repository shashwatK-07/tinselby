/**
 * Hand-drawn sprites. One character is one pixel; see palette.ts for colours.
 * "." is transparent, "1" and "2" are the villager's scarf colours.
 * A `mirror` sprite stores only its left half.
 */
type Raw = { rows: string; mirror?: boolean; /** row dropped on the idle "breath" frame */ squash?: number };

const villagers = {
  penguin: { squash: 12, rows: `
.....kkkkkk.....
....knnnnnnk....
...knnnnnnnnk...
...knwwnnwwnk...
...kwwwwwwwwk...
...kwkwwwwkwk...
...kwwwoowwwk...
...knwwwwwwnk...
...k11111111k...
..kn11222211nk..
.knnwwwww11wnnk.
.knkwwwww12wknk.
..kkwwwwwwwwkk..
...kwwwwwwwwk...
....kookkook....
....kkk..kkk....` },
  snowman: { squash: 11, rows: `
.....kkkkkk.....
.....kNNNNk.....
.....k1111k.....
...kkkkkkkkkk...
....kwwwwwwk....
....kwkwwkwk....
....kwwoowwk....
....kwwwwWWk....
...k11111111k...
..kwwww11wwWWk..
.CkwwwwkwwwwWkC.
..kwwwwwwwwwWk..
..kwwwwkwwwWWk..
..kwwwwwwwwWWk..
...kWWWWWWWWk...
....kkkkkkkk....` },
  gingerbread: { squash: 10, rows: `
.....kkkkkk.....
....kqqqqqqk....
...kqwqqqqwqk...
...kqkqqqqkqk...
...kqqqqqqqqk...
...kqpwwwwpqk...
....kqqqqqqk....
..kk11111111kk..
.kqqqq2112qqqqk.
.kwqqqqrrqqqqwk.
..kkqqqqqqqqkk..
...kqqqrrqqqk...
...kqqqqqqqqk...
...kqqkkkkqqk...
...kwwk..kwwk...
....kk....kk....` },
  fox: { squash: 12, rows: `
..kk........kk..
.kOok......koOk.
.koook....koook.
.koooookkoooook.
.kooooooooooook.
.kookooooookook.
.kwwoooooooowwk.
.kwwwwokkowwwwk.
..kwwwwwwwwwwk..
...k11111111k...
..koo112211ook..
..koowww11wook..
..kkowww12wokk..
...koowwwwook...
...kTTkkkkTTk...
....kk....kk....` },
  bear: { squash: 13, rows: `
..kkk......kkk..
.kttTk....kTttk.
.ktTkkkkkkkkTtk.
..kttttttttttk..
..kttttttttttk..
..kttkttttkttk..
..kttccccccttk..
..kttcckkccttk..
...ktcccccctk...
...k11111111k...
..ktt112211ttk..
.kttttttt11tttk.
.kTktccct12tkTk.
..kktcccccctkk..
...ktttkktttk...
...kkkk..kkkk...` },
  cat: { squash: 12, rows: `
..k..........k..
.kxk........kxk.
.kxpkkkkkkkkpxk.
.kxxxxXxxXxxxxk.
.kxxxxxxxxxxxxk.
.kxxlkxxxxklxxk.
.kxxlkxxxxklxxk.
.kxwwwwppwwwwxk.
..kxwwwwwwwwxk..
...k11111111k...
..kxx112211xxk..
..kxxxwww11xxk..
..kxkwwww12kxk..
..kkxwwwwwwxkk..
...kwwkkkkwwk...
....kk....kk....` },
  reindeer: { squash: 12, rows: `
.t.t........t.t.
.ttt........ttt.
..tt........tt..
...tkkkkkkkkt...
.kkkCCCCCCCCkkk.
.kCkCCCCCCCCkCk.
..kkCkCCCCkCkk..
...kCCCCCCCCk...
...kCccrrccCk...
...kCccrrccCk...
...k11111111k...
..kCC112211CCk..
..kCCCccc11CCk..
..ktkcccc12ktk..
...kCCkkkkCCk...
...kttk..kttk...` },
  robin: { squash: 11, rows: `
................
.....kkkkkk.....
....kttttttk....
...kttttttttk...
..kttkttttkttk..
..kttttyyttttk..
..ktrrryyrrrtk..
..k1111111111k..
.ktr11122111rtk.
.kTtrrrrr11rtTk.
.kTtrrrrr12rtTk.
.kTTwrrrrrrwTTk.
..kTwwwwwwwwTk..
...kkwwwwwwkk...
.....YkkkkY.....
....YYY..YYY....` },
} satisfies Record<string, Raw>;

const keepers = {
  elephant: { mirror: true, squash: 21, rows: `
.............kkk
............krrr
...........krrrr
...........kyyyy
....kkkkk.kkwwww
..kkwwwwwkkwwwww
.kwwwwwwwwkwwwww
kwwpppppwwkwwwww
kwppppppPwkwwkww
kwppppppPwkwwkww
kwppppppPwkwwwww
kwwpppppPwkwPwww
.kwwppppwwkwwkww
.kWwwwwwwkkwwkww
..kWWWWWkk.kkkWW
...kkkkk.k111kww
........k1111kWW
........k2222kww
.......kwwwwwkWW
......kwwwwwwkww
......kwwkwwwkpp
......kwwkwwwwkk
......kWWkwwwwww
.......kkkwwwwww
.........kWwwwww
.........kWWWWkk
.........kyyyyk.
.........kkkkkk.` },
  postmaster: { mirror: true, squash: 21, rows: `
......kkkkkk
....kkRrrrrr
...kRrrrrryy
...kRrrrrryy
..kkkkkkkkkk
..kyyyyyyyyy
...kkkkkkkkk
...knnwwwwnn
...knwwwwwwn
...knwwkwwww
...knwwkwwww
...knpwwwwoo
...knwwwwwoo
....knwwwwww
...kkrrrrrrr
..knnRRRRRRR
.knnnkwwwwww
.knnkwwwwwww
knnnkwwwwwww
knnnkwwwwwww
knNkwwwwwwww
.kk.kwwwwwww
....kWwwwwww
.....kkWWWWW
....kooookkk
....kkkkkk..` },
} satisfies Record<string, Raw>;

/** 12x12 icons for gift categories. */
const categories = {
  tech: { rows: `
.kkkkkkkkkk.
kbbbbbbbbbbk
kbNNNNNNNNbk
kbNsNNNNNNbk
kbNNsNNNNNbk
kbNsNNsssNbk
kbNNNNNNNNbk
kbbbbbbbbbbk
.kkkkkkkkkk.
....kBBk....
..kkBBBBkk..
..kkkkkkkk..` },
  books: { rows: `
............
.kkkkkkkkkk.
krrrrrrrrrrk
krRyyyyyRrrk
krrrrrrrrrrk
kkkkkkkkkkk.
keeeeeeeeEk.
kkkkkkkkkkkk
kGGGGGGGGGGk
kGgyyyyygGGk
kGGGGGGGGGGk
.kkkkkkkkkk.` },
  clothing: { rows: `
...kk..kk...
..krrkkrrk..
.krrrpprrrk.
krrrrrrrrrrk
kryrryyrryrk
krkyrrrrykrk
krkrrrrrrkrk
krkryrryrkrk
kkkrryyrrkkk
..krrrrrrk..
..kwwwwwwk..
..kkkkkkkk..` },
  food: { rows: `
...kkkkkk...
..kqqqqqqk..
.kqqTqqqqqk.
kqqqqqqrqqqk
kqqqqTqqqqqk
kqrqqqqqqTqk
kqqqqqqqqqqk
kqqTqqrqqqqk
kQqqqqqqqTqk
.kQqqqTqqqk.
..kQQQQQQk..
...kkkkkk...` },
  coffee: { rows: `
...b..b.....
..b..b......
...b..b.....
.kkkkkkkk...
kTTTTTTTTk..
kGGGGGGGGkkk
kGGwwwwGGk.k
kGwwwwwwGk.k
kGGwwwwGGkkk
kgGGGGGGGk..
.kggggggk...
..kkkkkk....` },
  gaming: { rows: `
............
.kk......kk.
kBBkkkkkkBBk
kBBBBBBBBBBk
kBBwBBBBrBBk
kBwwwBByByBk
kBBwBBBBsBBk
knBBBkkBBBnk
knBBkkkkBBnk
knnk....knnk
.kk......kk.
............` },
  art: { rows: `
.........kk.
........kppk
.......kxppk
......kyxxk.
.....kyyYk..
....kyyYk...
...kyyYk....
..kyyYk.....
.kceYk......
.kTck.......
.kkk........
............` },
  home: { rows: `
.....kk.....
....krrk.kk.
...krrrrkrk.
..krrrrrrrk.
.krrrrrrrrk.
kkkkkkkkkkkk
.keeeeeeeek.
.keyyekkkek.
.keyyekTkek.
.keeeekTkek.
.kkkkkkkkkk.
............` },
  experiences: { rows: `
............
............
kkkkkkkkkkkk
kyyyyyykyyyk
kyyryyyyyYyk
.krrryykyYk.
.kyrryyyyYk.
kyyyyyykyYyk
kyyyyyyyyyyk
kkkkkkkkkkkk
............
............` },
  sports: { rows: `
.....k......
.....krr....
.....krrr...
.....kk.....
....kwwk....
...kwwwwk...
..kBwwwBnk..
.kBBBwBBnnk.
.kBBBBBBnnk.
kBBBBBBnnnnk
kkkkkkkkkkkk
............` },
  beauty: { rows: `
....kkkk....
....kyyk....
....kyYk....
...kkkkkk...
..kPppppPk..
.kPpppppprk.
.kpeeeeeerk.
.kpeRReRerk.
.kpeeeeeerk.
.kpppppprrk.
..krrrrrrk..
...kkkkkk...` },
  misc: { rows: `
.kkkkkkkkkk.
kyyyyyyyyyyk
kyyykkkkyyyk
kyykkyykkyyk
kyyyyyykkyyk
kyyyyykkyyyk
kyyyyykyyyyk
kyyyyyyyyyyk
kyyyyykyyyyk
kYYYYYYYYYYk
.kkkkkkkkkk.
............` },
} satisfies Record<string, Raw>;

/** Decorations and props. */
const props = {
  envelope: { rows: `
kkkkkkkkkkkkkkkk
kEeeeeeeeeeeeeEk
keEeeeeeeeeeeEek
keeEeeeeeeeeEeek
keeeEeekkeeEeeek
keeeeEkrrkEeeeek
keeeeekrrkeeeeek
keeeEekkkkeEeeek
keeEeeeeeeeeEeek
keEeeeeeeeeeeEek
kEEEEEEEEEEEEEEk
kkkkkkkkkkkkkkkk` },
  candycane: { rows: `
....kkkk....
...kwwrrk...
..kwwkkrrk..
..krrk.kwwk.
..krrk.kwwk.
...kk..krrk.
.......krrk.
.......kwwk.
.......kwwk.
.......krrk.
.......krrk.
........kk..` },
  star: { rows: `
.....kk.....
.....kk.....
....kllk....
kkkkkllkkkkk
kylllllllyYk
.kylllllyYk.
..kylllyYk..
..kylllyYk..
.kyylyyyyYk.
.kyYkkkkYYk.
.kkk....kkk.
............` },
  bell: { rows: `
.....kk.....
....kyyk....
...kkkkkk...
..kyllyyYk..
..kyllyyYk..
..kylyyyYk..
..kyyyyyYk..
.kyyyyyyyYk.
kkkkkkkkkkkk
kYYYYYYYYYYk
.kkkkTTkkkk.
.....kk.....` },
  ornament: { rows: `
....kYYk....
....kYYk....
...kkkkkk...
..krprrrRk..
.krprrrrrRk.
.krrrrrrrRk.
.kyyyyyyyYk.
.krrrrrrrRk.
.krrrrrrRRk.
..kRrrrRRk..
...kkkkkk...
............` },
  stocking: { rows: `
..kkkkkkkk..
..kwwwwwwk..
..kwwwwwWk..
..kkkkkkkk..
...krrrrk...
...krrrrk...
...krrrrkkk.
..krrrrrrrwk
.kwrrrrrrwwk
.kwwrrrRwwk.
..kkkkkkkk..
............` },
  mittens: { rows: `
..kkk.......
.kgGGk.kkk..
.kGGGkkgGGk.
.kGwGGkGGGk.
kkGGGGkGwGkk
kGkGGGkGGGGk
kGGGGGkGGkGk
.kGGGgkGGGGk
.kkkkkkgGGk.
.kwwwwkkkkk.
.kkkkkkwwwk.
......kkkkk.` },
  lantern: { rows: `
....kkkk....
...k....k...
...kkkkkk...
..kYYYYYYk..
.kkkkkkkkkk.
.kylllllyYk.
.kyllwllyYk.
.kylwwwlyYk.
.kyllwllyYk.
.kkkkkkkkkk.
..kYYYYYYk..
...kkkkkk...` },
  coin: { rows: `
...kkkkkk...
..kyyyyyyk..
.kylyyyyyYk.
kylyyYYyyyYk
kyyyYllYyyYk
kyyyYyyYyyYk
kyyyyYYyyyYk
kyyyYyyYyyYk
kyyyyyyyyyYk
.kyyyyyyyYk.
..kYYYYYYk..
...kkkkkk...` },
  crown: { rows: `
............
............
.k...kk...k.
kyk.kyyk.kyk
kyykyyyykyyk
kylyylyyyyYk
kylyyyyyyyYk
kyryygyyryYk
kyyyyyyyyyYk
kYYYYYYYYYYk
.kkkkkkkkkk.
............` },
  frost: { rows: `
.....bb.....
..b..bb..b..
...b.bb.b...
.b..bbbb..b.
..b.bwwb.b..
bbbbwwwwbbbb
bbbbwwwwbbbb
..b.bwwb.b..
.b..bbbb..b.
...b.bb.b...
..b..bb..b..
.....bb.....` },
  tree: { mirror: true, rows: `
.........k
........kl
.......kll
........kl
........kG
.......kGG
......kGGG
.....kGGGr
....kgGGGG
.....kkGGG
.....kGGyG
....kGGGGG
...kGGGGGG
..kGrGGGGG
.kgGGGGGyG
..kkgGGGGG
...kGGGGGG
..kGGGGrGG
.kGGyGGGGG
kgGGGGGGGG
.kkgggGGGG
...kkkkkgg
.......kTT
.......ktT
.......kkk` },
} satisfies Record<string, Raw>;

export const RAW = { ...villagers, ...keepers, ...categories, ...props } as Record<SpriteName, Raw>;

export type VillagerName = keyof typeof villagers;
export type CategoryIcon = keyof typeof categories;
export type SpriteName = VillagerName | CategoryIcon | keyof typeof keepers | keyof typeof props;
export const VILLAGERS = Object.keys(villagers) as VillagerName[];

/** Expands a sprite to full rows. */
export function grid(name: SpriteName): string[] {
  const { rows, mirror } = RAW[name];
  const lines = rows.trim().split('\n');
  return mirror ? lines.map((l) => l + [...l].reverse().join('')) : lines;
}

/** Second idle frame: one row vanishes and the body above it settles by a pixel. */
export function breath(name: SpriteName): string[] {
  const g = grid(name);
  const drop = RAW[name].squash;
  if (drop === undefined) return g;
  return ['.'.repeat(g[0].length), ...g.slice(0, drop), ...g.slice(drop + 1)];
}

/** One-bit glyphs, tinted with the current text colour. 10x10. */
export const GLYPHS = {
  check: '.........#|........##|.......##.|#.....##..|##...##...|.##.##....|..###.....|...#......|..........|..........',
  cross: '##......##|.##....##.|..##..##..|...####...|....##....|...####...|..##..##..|.##....##.|##......##|..........',
  plus: '....##....|....##....|....##....|....##....|##########|##########|....##....|....##....|....##....|....##....',
  minus: '..........|..........|..........|..........|##########|##########|..........|..........|..........|..........',
  right: '....#.....|....##....|....###...|########..|#########.|########..|....###...|....##....|....#.....|..........',
  left: '.....#....|....##....|...###....|..########|.#########|..########|...###....|....##....|.....#....|..........',
  up: '....##....|...####...|..######..|.########.|....##....|....##....|....##....|....##....|....##....|..........',
  down: '....##....|....##....|....##....|....##....|....##....|.########.|..######..|...####...|....##....|..........',
  copy: '######....|#....#....|#..######.|#..#....#.|#..#....#.|####....#.|...#....#.|...#....#.|...######.|..........',
  link: '.....####.|....##..##|...##...##|..##...##.|.##...##..|##...##...|##..##....|.####.....|..........|..........',
  eye: '..........|...####...|.##....##.|#...##...#|#..####..#|#...##...#|.##....##.|...####...|..........|..........',
  closed: '#.........|.#.####...|..#....##.|.#.#.....#|#...#....#|#....#...#|.#....#.#.|..####..#.|.........#|..........',
  lock: '...####...|..#....#..|..#....#..|.########.|.########.|.###..###.|.###..###.|.########.|.########.|..........',
  key: '..........|.###......|#...#.....|#...######|#...######|#...#..#.#|.###...#.#|..........|..........|..........',
  search: '..####....|.#....#...|#......#..|#......#..|#......#..|.#....##..|..######..|......###.|.......###|........##',
  shuffle: '.......#..|###..#####|...#.#.#..|....#.....|....#.....|...#.#.#..|###..#####|.......#..|..........|..........',
  people: '..##......|.####..##.|.####.####|..##..####|.####..##.|######.###|######.###|######.###|######.###|..........',
  clock: '..######..|.#......#.|#...#....#|#...#....#|#...###..#|#........#|#........#|.#......#.|..######..|..........',
  trash: '...####...|##########|..........|.########.|.#.#..#.#.|.#.#..#.#.|.#.#..#.#.|.#.#..#.#.|.########.|..........',
  pencil: '.......##.|......####|.....##.##|....##.##.|...##.##..|..##.##...|.##.##....|.#.##.....|.###......|..........',
  hand: '...#......|..#.##....|..#.#.#...|..#.#.###.|#.#.#.#.##|##......##|.#.......#|.#.......#|..#.....#.|...#####..',
  gift: '..##..##..|...####...|##########|#...##...#|##########|.#..##..#.|.#..##..#.|.#..##..#.|.########.|..........',
  snow: '....##....|.#..##..#.|..#.##.#..|...####...|##########|##########|...####...|..#.##.#..|.#..##..#.|....##....',
  sound: '....#.....|...##..#..|.####...#.|#####.#..#|#####..#.#|#####..#.#|#####.#..#|.####...#.|...##..#..|....#.....',
  music: '...#######|...#######|...#.....#|...#.....#|...#.....#|...#.....#|.###...###|####..####|####..####|.##....##.',
  mute: '....#.....|...##.....|.####.....|#####.#.#.|#####..#..|#####..#..|#####.#.#.|.####.....|...##.....|....#.....',
  door: '.#######..|.#.....#..|.#.....#..|.#.....#..|.#....##..|.#....##..|.#.....#..|.#.....#..|.#.....#..|##########',
  heart: '.##...##..|####.####.|#########.|#########.|#########.|.#######..|..#####...|...###....|....#.....|..........',
  star: '....##....|....##....|...####...|##########|.########.|..######..|..######..|.###..###.|.#......#.|..........',
  flag: '.#........|.#######..|.########.|.#########|.########.|.#######..|.#........|.#........|.#........|.#........',
} as const;
export type GlyphName = keyof typeof GLYPHS;
