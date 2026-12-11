import { Album, State } from './types';

const BASE = `${import.meta.env.BASE_URL}book/`;

/** One sample album so a first visit is not empty. Its photos ship with the app. */
export const sampleAlbum = (): Album => ({
  id: 'a-sample',
  title: '海岬徒步',
  place: '北岬小径',
  date: '2026-11-08',
  createdAt: 0,
  photos: [
    { id: 's1', src: `${BASE}cliff.jpg`, caption: '雨前的悬崖', type: 'image/jpeg', bytes: 186015, width: 1400, height: 933 },
    { id: 's2', src: `${BASE}waves.jpg`, caption: 'Kai 和海浪赛跑，输了', type: 'image/jpeg', bytes: 250805, width: 933, height: 1400 },
    { id: 's3', src: `${BASE}lighthouse.jpg`, caption: '终于到了', type: 'image/jpeg', bytes: 167894, width: 1400, height: 933 },
    { id: 's4', src: `${BASE}stacks.jpg`, caption: '海蚀柱下吃午饭', type: 'image/jpeg', bytes: 143514, width: 1400, height: 933 },
    { id: 's5', src: `${BASE}headland.jpg`, caption: '绕远路回家', type: 'image/jpeg', bytes: 199890, width: 1400, height: 933 },
  ],
});

export const createInitialState = (): State => ({ albums: [sampleAlbum()], openAlbumId: null });
