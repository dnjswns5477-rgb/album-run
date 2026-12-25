import { getRelativeDateISO } from '../utils/format.js';

/**
 * 5 initial sample albums (25–35 min energetic Korean hip-hop style)
 * 3 completed (완주 완료), 2 planned (뛸 예정)
 * Relative dates ensure "이번 달 러닝 횟수" is immediately vivid whenever opened.
 */
export function createSampleAlbums() {
  const now = Date.now();
  const today = new Date();
  const dayOfMonth = today.getDate();

  // Keep at least two sample dates inside the current calendar month
  const d1 = getRelativeDateISO(Math.min(1, Math.max(0, dayOfMonth - 1)));
  const d2 = getRelativeDateISO(Math.min(4, Math.max(0, dayOfMonth - 1)));
  const d3 = getRelativeDateISO(Math.min(9, Math.max(0, dayOfMonth - 1)));

  return [
    {
      id: 'sample-beenzino-2426',
      artist: '빈지노 (Beenzino)',
      title: '2 4 : 2 6',
      durationMin: 25,
      status: 'completed',
      tags: ['에너지', '리듬감', '힙합', '드라이브'],
      coverUrl: './covers/beenzino.jpg',
      coverPalette: 'cobalt',
      runDate: d1,
      distanceKm: 5.1,
      note: 'Boogie On & On 나올 때 발걸음이 저절로 가벼워졌다. 5km 빌드업에 딱 좋은 길이.',
      createdAt: now - 50000
    },
    {
      id: 'sample-changmo-boyhood',
      artist: '창모 (CHANGMO)',
      title: 'Boyhood',
      durationMin: 31,
      status: 'completed',
      tags: ['타격감', '에너지', '부스트', '힙합'],
      coverUrl: './covers/changmo.jpg',
      coverPalette: 'ember',
      runDate: d2,
      distanceKm: 6.2,
      note: 'METEOR 구간에서 스퍼트 올리니 호흡이 탁 트였다. 야간 러닝에 최고.',
      createdAt: now - 40000
    },
    {
      id: 'sample-kidmilli-mv3',
      artist: '키드밀리 (Kid Milli)',
      title: 'MAIDEN VOYAGE III',
      durationMin: 28,
      status: 'completed',
      tags: ['빠른템포', '타격감', '힙합', '집중'],
      coverUrl: './covers/kidmilli.jpg',
      coverPalette: 'asphalt',
      runDate: d3,
      distanceKm: 5.6,
      note: '타이트한 비트 덕에 케이던스가 흐트러지지 않고 28분이 순식간에 지나갔다.',
      createdAt: now - 30000
    },
    {
      id: 'sample-bewhy-moviestar',
      artist: '비와이 (BewhY)',
      title: 'The Movie Star',
      durationMin: 33,
      status: 'planned',
      tags: ['타격감', '에너지', '부스트', '힙합'],
      coverUrl: './covers/bewhy.jpg',
      coverPalette: 'amber',
      runDate: '',
      distanceKm: null,
      note: '',
      createdAt: now - 20000
    },
    {
      id: 'sample-esens-anecdote',
      artist: '이센스 (E SENS)',
      title: 'The Anecdote',
      durationMin: 35,
      status: 'planned',
      tags: ['집중', '힙합', '리듬감', '타격감'],
      coverUrl: './covers/esens.jpg',
      coverPalette: 'asphalt',
      runDate: '',
      distanceKm: null,
      note: '',
      createdAt: now - 10000
    }
  ];
}
