import {
  DemoConversation,
  DemoGroup,
  DemoMessage,
  DemoNotification,
  DemoPerson,
  DemoPost,
  DemoState,
} from './types';

export const DEMO_USER: DemoPerson = {
  id: 'lin-zhou',
  name: '林舟',
  handle: '@linzhou',
  initials: 'LZ',
  role: '计算机科学 · 2027',
  tone: 'lime',
};

export const PEOPLE: Record<string, DemoPerson> = {
  zhou: DEMO_USER,
  yua: {
    id: 'zhou-yuan',
    name: '周予安',
    handle: '@yuan.codes',
    initials: 'ZY',
    role: '软件工程 · 2026',
    tone: 'sky',
  },
  gu: {
    id: 'gu-yao',
    name: '顾遥',
    handle: '@yao.outside',
    initials: 'GY',
    role: '工业设计 · 2027',
    tone: 'coral',
  },
  chen: {
    id: 'chen-mohan',
    name: '陈墨涵',
    handle: '@mohan',
    initials: 'CM',
    role: '数据科学 · 2026',
    tone: 'sand',
  },
  tang: {
    id: 'tang-ning',
    name: '唐宁',
    handle: '@ning.fm',
    initials: 'TN',
    role: '新闻传播 · 2028',
    tone: 'ink',
  },
};

export const INITIAL_POSTS: DemoPost[] = [
  {
    id: 'post-1',
    author: PEOPLE.yua,
    topic: '开源工坊',
    time: '12 分钟前',
    content: 'Hack Night #14 今晚把报名页的无障碍问题清完了。键盘导航、错误提示和 reduced-motion 都已覆盖，欢迎来做最后一轮走查。',
    likes: 37,
    comments: 8,
    liked: false,
    attachment: {
      eyebrow: '今晚 19:30 · 图书馆 B204',
      title: 'Ship small, learn fast.',
      detail: '23 人已参加 · 还剩 7 个位置',
    },
  },
  {
    id: 'post-2',
    author: PEOPLE.gu,
    topic: '周末攀岩',
    time: '48 分钟前',
    content: '旧体育馆新开了两条 V3，周六上午约一次新手友好局。没有鞋也没关系，社团仓库还能借 4 双。',
    likes: 24,
    comments: 11,
    liked: true,
  },
  {
    id: 'post-3',
    author: DEMO_USER,
    topic: '产品开发',
    time: '1 小时前',
    content: 'Together 的消息列表刚接上乐观更新：发送后立即显示，失败再回滚。弱网下的等待感少了很多，接下来补离线队列。',
    likes: 19,
    comments: 5,
    liked: false,
  },
];

export const INITIAL_GROUPS: DemoGroup[] = [
  {
    id: 'open-source',
    name: '开源工坊',
    mark: 'OS',
    category: '技术与创造',
    description: '每周一起维护真实项目，从 issue 到 release 完成一次完整协作。',
    memberCount: 286,
    activeNow: 18,
    joined: true,
    channels: [
      { id: 'os-general', name: '大厅', unread: 3 },
      { id: 'os-review', name: '代码走查' },
      { id: 'os-shipping', name: '本周发布' },
    ],
  },
  {
    id: 'algorithm-night',
    name: '算法夜校',
    mark: 'AN',
    category: '学习小组',
    description: '不刷题打卡，只讨论一道题背后的建模方法和工程取舍。',
    memberCount: 164,
    activeNow: 9,
    joined: true,
    channels: [
      { id: 'an-lounge', name: '讨论区' },
      { id: 'an-weekly', name: '本周一题', unread: 2 },
    ],
  },
  {
    id: 'climbing',
    name: '周末攀岩',
    mark: 'CL',
    category: '运动与户外',
    description: '新手友好、装备共享，每周发布场地与拼车信息。',
    memberCount: 93,
    activeNow: 6,
    joined: true,
    channels: [
      { id: 'cl-weekend', name: '本周约爬' },
      { id: 'cl-gear', name: '装备交换' },
    ],
  },
  {
    id: 'campus-radio',
    name: '校园电台',
    mark: 'FM',
    category: '媒体与表达',
    description: '采访校园里认真做事的人，也记录普通的一天。',
    memberCount: 118,
    activeNow: 4,
    joined: false,
    private: true,
    channels: [
      { id: 'fm-pitch', name: '选题提案' },
      { id: 'fm-edit', name: '后期制作' },
    ],
  },
  {
    id: 'maker-lab',
    name: '原型实验室',
    mark: 'ML',
    category: '技术与创造',
    description: '用一周把想法做成可测试的原型，每月一次公开 Demo Day。',
    memberCount: 207,
    activeNow: 12,
    joined: false,
    channels: [
      { id: 'ml-ideas', name: '想法池' },
      { id: 'ml-demo', name: 'Demo Day' },
    ],
  },
];

const GROUP_MESSAGES: Record<string, DemoMessage[]> = {
  'os-general': [
    {
      id: 'gm-1',
      author: PEOPLE.yua,
      content: '今晚的走查顺序改一下，先过键盘路径，再看移动端 375px。相关 checklist 已放到置顶。',
      time: '18:42',
    },
    {
      id: 'gm-2',
      author: PEOPLE.chen,
      content: '我补了一组边界数据。空列表、超长昵称和 2G 网络都能复现，review 时直接用这份 fixture。',
      time: '18:47',
      code: 'fixtures/review-edge-cases.json',
    },
    {
      id: 'gm-3',
      author: DEMO_USER,
      content: '收到。我会带性能面板，顺便确认 optimistic update 失败时有没有把焦点弄丢。',
      time: '18:51',
      mine: true,
    },
  ],
  'os-review': [
    {
      id: 'gm-4',
      author: PEOPLE.yua,
      content: 'PR #48 的数据请求已经拆到 repository 层，组件里只保留交互状态。',
      time: '昨天',
      code: 'refactor: isolate social data access',
    },
  ],
  'os-shipping': [
    {
      id: 'gm-5',
      author: PEOPLE.chen,
      content: '本周候选版本 1.4.0：免登录演示、消息乐观更新、无障碍修复。',
      time: '周一',
    },
  ],
  'an-lounge': [
    {
      id: 'gm-6',
      author: PEOPLE.chen,
      content: '今晚不讲标准答案，先比较 BFS 和双向搜索在真实数据分布下的内存差异。',
      time: '17:20',
    },
  ],
  'an-weekly': [
    {
      id: 'gm-7',
      author: PEOPLE.yua,
      content: '本周题目：为校园拼车设计一个能解释结果的匹配策略。',
      time: '周二',
    },
  ],
  'cl-weekend': [
    {
      id: 'gm-8',
      author: PEOPLE.gu,
      content: '周六 09:10 东门集合，目前两辆车还有 3 个位置。',
      time: '16:08',
    },
  ],
  'cl-gear': [],
};

const CONVERSATIONS: DemoConversation[] = [
  {
    id: 'dm-yuan',
    person: PEOPLE.yua,
    preview: '最后一轮我来记问题。',
    time: '18:56',
    unread: 2,
    online: true,
    messages: [
      { id: 'dm-1', author: PEOPLE.yua, content: '今晚能提前十分钟到吗？想先校准一下性能基线。', time: '18:54' },
      { id: 'dm-2', author: DEMO_USER, content: '可以，我把上个版本的 trace 也带上。', time: '18:55', mine: true },
      { id: 'dm-3', author: PEOPLE.yua, content: '好，最后一轮我来记问题。', time: '18:56' },
    ],
  },
  {
    id: 'dm-gu',
    person: PEOPLE.gu,
    preview: '鞋码发我，晚上帮你留。',
    time: '15:22',
    unread: 0,
    online: false,
    messages: [
      { id: 'dm-4', author: PEOPLE.gu, content: '周六来吗？第一次的话我可以带你熟悉抱石区。', time: '15:18' },
      { id: 'dm-5', author: DEMO_USER, content: '来，我还需要借一双鞋。', time: '15:20', mine: true },
      { id: 'dm-6', author: PEOPLE.gu, content: '鞋码发我，晚上帮你留。', time: '15:22' },
    ],
  },
  {
    id: 'dm-tang',
    person: PEOPLE.tang,
    preview: '采访提纲已经共享。',
    time: '昨天',
    unread: 0,
    online: true,
    messages: [
      { id: 'dm-7', author: PEOPLE.tang, content: '采访提纲已经共享，重点聊你为什么给 Together 做免登录演示。', time: '昨天' },
    ],
  },
];

const NOTIFICATIONS: DemoNotification[] = [
  {
    id: 'note-1',
    person: PEOPLE.yua,
    text: '在「开源工坊」提到了你',
    detail: '今晚的体验走查可以由你负责移动端吗？',
    time: '8 分钟前',
    unread: true,
    actionLabel: '查看讨论',
  },
  {
    id: 'note-2',
    person: PEOPLE.gu,
    text: '赞了你的动态',
    detail: 'Together 的消息列表刚接上乐观更新…',
    time: '31 分钟前',
    unread: true,
  },
  {
    id: 'note-3',
    person: PEOPLE.tang,
    text: '邀请你加入「校园电台」',
    detail: '下期想聊学生开发者如何找到真实用户。',
    time: '2 小时前',
    unread: false,
    actionLabel: '查看邀请',
  },
];

export const createInitialDemoState = (): DemoState => ({
  view: 'feed',
  posts: structuredClone(INITIAL_POSTS),
  groups: structuredClone(INITIAL_GROUPS),
  activeGroupId: 'open-source',
  activeChannelId: 'os-general',
  groupMessages: structuredClone(GROUP_MESSAGES),
  conversations: structuredClone(CONVERSATIONS),
  activeConversationId: 'dm-yuan',
  notifications: structuredClone(NOTIFICATIONS),
});
