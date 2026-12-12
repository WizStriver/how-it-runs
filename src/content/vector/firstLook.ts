import type { FirstLook } from '../../knowledge/firstLook'

export const lessonLooks: Record<string, FirstLook> = {
  'vector-search': {
    prompt: ['You want a fruity, lightly roasted coffee. Two cups are equally fruity. Which would you try first?', '你想喝果香浓、烘焙浅的咖啡。两杯的果香一样浓，你会先试哪杯？'],
    choices: [['A light roast', '浅烘的'], ['A dark roast', '深烘的']],
    correct: 0,
    why: [
      'The fruit scores tie, so roast decides. On the map, move right for more fruit and up for more roast. A cup that fits both wishes lands close to your mark.',
      '果香打平，就看烘焙。图上越往右果香越浓，越往上烘焙越深。两个愿望都满足的那杯，就落在你想要的位置附近。',
    ],
  },
}

export const firstLooks: Record<string, FirstLook> = {
  'encoder-to-index': {
    prompt: ['A shop renumbers all its shelves but keeps an old list of where the bags go. Can a correct new shelf number lead to the wrong bag?', '店里重编了货架号，找货时却还在用旧清单。拿着正确的新编号，可能找错袋子吗？'],
    choices: [['Yes', '可能'], ['No', '不会']],
    correct: 0,
    why: [
      'The numbers changed on only one side. When the rule for placing words changes, try updating the stored coffee descriptions too and check who comes first.',
      '新编号和旧清单用的规则不同。下面给词换了位置以后，试着把存好的咖啡描述也更新一遍，看看第一名是谁。',
    ],
  },
  'encoder-initialization': {
    prompt: ['The first card in a box is always labeled “rich”. If you replace the numbers on that card, what changes?', '盒里第一张卡一直写着 rich。只把这张卡上的两个数擦掉重写，什么会变？'],
    choices: [['Which card you pick', '拿的是第几张卡'], ['The numbers you read', '读到的数']],
    correct: 1,
    why: [
      'The word still takes you to card one. Change the starting table below and watch the same word land in a new place.',
      '照着词找，拿的还是第一张卡。换一张起始表，看看同一个词会落到图上的什么位置。',
    ],
  },
  'vec-vocab': {
    prompt: ['A shopping robot only knows “milk” and “tea”. If it keeps every word it knows, what does it keep from “no milk”?', '购物机器人只认识“牛奶”和“茶”。听到“不要牛奶”，只留下认识的词，会留下什么？'],
    choices: [['Nothing', '什么也没留下'], ['Milk', '牛奶']],
    correct: 1,
    why: [
      'It lost the instruction “no”. Try the coffee request that says “no smoky” and check which flavor still gets counted.',
      '机器人漏了“不要”。下面试试带“不要烟熏”的那一句，看看烟熏有没有被算进去。',
    ],
  },
  'vec-doc-pooling': {
    prompt: ['Two children share eight apples. Two chairs are empty. If you count chairs as children too, what happens to the share you calculate?', '两人平分八个苹果，旁边还有两把空椅子。如果空位也算人，算出的每人份量会怎样？'],
    choices: [['It gets smaller', '变少'], ['It stays the same', '一样多']],
    correct: 0,
    why: [
      'Eight split two ways gives four each. Count all four places and you get two. Watch what happens when blank spaces are included in a sentence average.',
      '除以两个人，每人四个。把四个座位都算上，就只剩两个。下面看看把句子里的空位也算进去会怎样。',
    ],
  },
  'vec-embed-learn': {
    prompt: ['A pin marks your favorite taste. You just picked the orange cup over the smoky one. Which way should the pin move to fit that choice?', '用一枚图钉标出你喜欢的口味。你选了柑橘味，没选烟熏味。要记住这次选择，图钉该往哪边移？'],
    choices: [['Toward orange', '靠近柑橘'], ['Toward smoke', '靠近烟熏']],
    correct: 0,
    why: [
      'Bringing the pin closer makes the chosen cup easier to find. Try reversing the choice and check which distance shrinks.',
      '图钉靠近哪杯，按距离找时就更容易找到哪杯。下面把选择反过来，看哪段距离缩短。',
    ],
  },
  'vec-same-encoder': {
    prompt: ['A map says “right 8, up 2”. A friend reads it as “right 2, up 8”. Will you meet at the same spot?', '地图写着“向右 8 格、向上 2 格”，朋友却按“向右 2 格、向上 8 格”走。从同一起点能会合吗？'],
    choices: [['Yes', '能'], ['No', '不能']],
    correct: 1,
    why: [
      'Using the right numbers in the wrong order changes the destination. Swap only the query coordinates and see which coffee is now closest.',
      '两个数的位置一换，目的地就变了。下面只交换查询的两个坐标，看看最近的咖啡换成了哪杯。',
    ],
  },
  'vec-distance': {
    prompt: ['A kite is due east of you. Another is twice as far away, also due east. If you compare only direction, which fits better?', '两只风筝都在你正东方，一只远一只近。只比方向，哪只更符合“向东”？'],
    choices: [['They tie', '一样符合'], ['The closer one', '近的那只']],
    correct: 0,
    why: [
      'Both point the same way. Measuring the gap would separate them. Try changing what counts as a good match without moving a single point.',
      '两只都指向正东。换成量距离，才分出远近。下面保持所有点不动，只换比较规则，看看谁排第一。',
    ],
  },
  'vec-exact-vs-graph': {
    prompt: ['You see only eight of twelve boxes. Can you be sure those eight include the three closest to the door?', '仓库有十二箱货，你只看了八箱的位置。能确定离门最近的三箱都在看过的那八箱里吗？'],
    choices: [['Yes', '能确定'], ['No', '不能确定']],
    correct: 1,
    why: [
      'One unseen box could be right by the door. Compare the shorter route with a full search to see what it missed.',
      '没看的箱子可能就摆在门口。下面把抄近路找到的三箱和逐个看完的结果对照，找出漏掉的那一箱。',
    ],
  },
  'vec-ann-recall': {
    prompt: ['Your list says apple, pear and plum. You bring back pear, plum and peach. How many requested fruits did you find?', '清单上写着苹果、梨、李子。你带回梨、李子、桃，一共找对了几种？'],
    choices: [['Two of three', '三种里找对两种'], ['All three', '全对']],
    correct: 0,
    why: [
      'Count the fruits that appear on both lists. The search does the same with its three results and the three closest coffees.',
      '两张单子上都有的只有梨和李子。检索也用这个办法，数数返回的三杯里有几杯真的排在最近的前三名。',
    ],
  },
}
