export const WIDTH = 850;
export const HEIGHT = WIDTH * 2 / 3;

// Outlines use coordinates in the reference illustration, from the rear cards to the front.
export const bookOutline = `
  M 0 550 L 0 338 Q 27 329 34 312
  Q 22 298 33 285 Q 17 273 32 259 Q 14 245 38 230
  Q 30 223 40 211 Q 31 202 44 185 Q 34 182 41 172
  Q 20 166 31 144 Q 32 133 43 128 Q 26 113 38 94
  Q 43 82 57 80 Q 69 60 82 69 Q 88 63 95 62
  Q 86 46 105 38 Q 113 33 124 36 Q 123 29 130 29
  Q 124 19 137 12 Q 153 3 166 9 Q 169 2 180 -3
  L 282 -3 Q 300 1 299 14 Q 310 6 323 17
  Q 330 19 332 24 Q 345 14 354 30
  Q 387 5 422 3 Q 455 0 479 14 Q 488 8 495 12
  L 495 -2 L 506 -2 L 512 9 Q 518 10 520 14
  Q 537 -4 564 -2 Q 586 0 598 22 Q 609 13 622 26
  Q 634 19 647 21 Q 683 5 710 9 Q 719 9 713 14
  Q 691 12 674 34 Q 690 32 698 39 Q 712 15 740 14
  Q 769 10 785 33 Q 800 49 793 77 Q 797 84 785 94
  Q 802 102 798 123 Q 811 126 811 138 Q 820 137 823 150
  Q 828 164 807 170 Q 817 186 805 198 Q 816 213 805 225
  Q 812 234 808 246 Q 829 258 819 277 Q 816 284 807 288
  L 850 338 L 850 550 Z`;

export const cards = [
  { name: '月瀑城堡', sprite: 'castle', box: [394, 4, 582, 149], foot: 313, lift: .79, tab: [487, 138], suspended: true },
  { name: '火龙', sprite: 'dragon', box: [570, 3, 748, 127], foot: 314, lift: .88, tab: [633, 94], suspended: true },
  { name: '热气球', sprite: 'balloon', box: [720, 8, 842, 150], foot: 315, lift: 1, tab: [776, 67], suspended: true },
  { name: '古树与树屋', sprite: 'treehouse', box: [35, 0, 413, 350], foot: 350, lift: .14, tab: [172, 305] },
  { name: '猫头鹰', sprite: 'owl', box: [111, 54, 170, 116], tab: [144, 113], host: '古树与树屋' },
  { name: '松鼠', sprite: 'squirrel', box: [71, 74, 112, 121], tab: [94, 118], host: '古树与树屋' },
  { name: '仙子', sprite: 'fairy', box: [231, 79, 334, 191], foot: 349, lift: .48, tab: [287, 150], suspended: true },
  { name: '拱桥', sprite: 'bridge', box: [374, 239, 543, 337], foot: 342, lift: .18, tab: [390, 306] },
  { name: '魔镜', sprite: 'portal', box: [621, 130, 819, 362], foot: 363, lift: .4, tab: [734, 291] },
  { name: '独角兽', sprite: 'unicorn', box: [509, 203, 711, 354], foot: 365, lift: .58, tab: [619, 328] },
  { name: '小鹿', sprite: 'deer', box: [58, 253, 151, 380], foot: 382, lift: .08, tab: [112, 345] },
  { name: '提灯女孩', sprite: 'girl', box: [194, 210, 378, 389], foot: 391, lift: .10, tab: [287, 333] },
  { name: '书堆', sprite: 'books', box: [728, 325, 831, 400], foot: 405, lift: .16, tab: [774, 369] },
  { name: '书堆提灯', sprite: 'lantern', box: [751, 255, 811, 336], host: '书堆', mount: 'top' },
  { name: '垂耳兔', sprite: 'rabbit', box: [138, 321, 216, 418], foot: 419, lift: .09, tab: [180, 397] },
  { name: '水晶与宝箱', sprite: 'crystals', box: [545, 355, 744, 449], foot: 449, lift: .12, tab: [690, 407] },
  { name: '小狐狸', sprite: 'fox', box: [178, 382, 270, 455], foot: 456, lift: .08, tab: [220, 429] },
  { name: '前景蘑菇', sprite: 'mushrooms', box: [702, 398, 835, 511], foot: 510, lift: .09, tab: [770, 486] },
];
