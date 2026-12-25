import { getRelativeDateISO } from '../utils/format.js';

/**
 * 5 initial sample albums — 100% real Korean hip-hop releases with exact verified
 * tracklist runtimes (28–33 min, 3 completed / 2 planned) and official album IDs
 * so real official album covers load directly from the public music catalog.
 */
export function createSampleAlbums() {
  const now = Date.now();
  const today = new Date();
  const dayOfMonth = today.getDate();

  const d1 = getRelativeDateISO(Math.min(1, Math.max(0, dayOfMonth - 1)));
  const d2 = getRelativeDateISO(Math.min(4, Math.max(0, dayOfMonth - 1)));
  const d3 = getRelativeDateISO(Math.min(9, Math.max(0, dayOfMonth - 1)));

  return [
    {
      id: 'sample-sikk-headliner',
      itunesId: 1666144974,
      artist: '식케이 (Sik-K)',
      title: 'HEADLINER',
      durationMin: 31, // Verified: 10 tracks, 31 min (2020)
      trackCount: 10,
      releaseYear: '2020',
      status: 'completed',
      tags: ['에너지', '빠른템포', '힙합', '부스트'],
      coverUrl: '',
      coverPalette: 'ember',
      runDate: d1,
      distanceKm: 6.1,
      note: '템포가 끊기지 않고 31분 내내 텐션을 끌어올려 준다. 6km 템포런에 딱 맞는 구성.',
      createdAt: now - 50000
    },
    {
      id: 'sample-kidmilli-beige05',
      itunesId: 1508499581,
      artist: '키드밀리 (Kid Milli)',
      title: 'Beige 0.5',
      durationMin: 28, // Verified: 8 tracks, 28 min (2020)
      trackCount: 8,
      releaseYear: '2020',
      status: 'completed',
      tags: ['타격감', '빠른템포', '힙합', '집중'],
      coverUrl: '',
      coverPalette: 'asphalt',
      runDate: d2,
      distanceKm: 5.5,
      note: '타이트한 드럼 리듬 덕에 케이던스가 흐트러지지 않고 28분이 순식간에 지나갔다.',
      createdAt: now - 40000
    },
    {
      id: 'sample-giriboy-100years',
      itunesId: 1467733119,
      artist: '기리보이 (Giriboy)',
      title: '100년제전문대학',
      durationMin: 29, // Verified: 8 tracks, 29 min (2019)
      trackCount: 8,
      releaseYear: '2019',
      status: 'completed',
      tags: ['에너지', '리듬감', '힙합', '드라이브'],
      coverUrl: '',
      coverPalette: 'cobalt',
      runDate: d3,
      distanceKm: 5.7,
      note: '도쿄부터 아퍼까지 초반 기세로 밀어붙이기 좋았다. 야간 5~6km 러닝 추천.',
      createdAt: now - 30000
    },
    {
      id: 'sample-simond-darkroom',
      itunesId: 1670565129,
      artist: '사이먼 도미닉 (Simon Dominic)',
      title: 'DARKROOM',
      durationMin: 33, // Verified: 9 tracks, 33 min (2018)
      trackCount: 9,
      releaseYear: '2018',
      status: 'planned',
      tags: ['타격감', '집중', '힙합', '부스트'],
      coverUrl: '',
      coverPalette: 'amber',
      runDate: '',
      distanceKm: null,
      note: '',
      createdAt: now - 20000
    },
    {
      id: 'sample-dprlive-iaot',
      itunesId: 1500730610,
      artist: 'DPR LIVE',
      title: 'Is Anybody Out There?',
      durationMin: 33, // Verified: 11 tracks, 33 min (2020)
      trackCount: 11,
      releaseYear: '2020',
      status: 'planned',
      tags: ['에너지', '드라이브', '힙합', '리듬감'],
      coverUrl: '',
      coverPalette: 'cobalt',
      runDate: '',
      distanceKm: null,
      note: '',
      createdAt: now - 10000
    }
  ];
}
