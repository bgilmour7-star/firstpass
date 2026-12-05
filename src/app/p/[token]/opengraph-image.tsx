import { ImageResponse } from 'next/og';
import { describeShared } from './shared';

// The card a chat shows under the link: team, day and time, what the practice is. Text only, in the brand
// colours (an image can't read the CSS tokens, so the light theme's values are written here).
export const alt = 'Practice plan';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const dynamic = 'force-dynamic';

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const d = await describeShared((await params).token);
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', background: '#F3F6F7', color: '#0E1B1E', padding: 72 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 40, fontWeight: 800, color: '#0C6E8F' }}>Firstpass</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', fontSize: 84, fontWeight: 800, lineHeight: 1.05 }}>{d?.team ?? 'Practice plan'}</div>
          {d && <div style={{ display: 'flex', fontSize: 44, color: '#51646A' }}>{d.day} · {d.time}</div>}
          {d && <div style={{ display: 'flex', fontSize: 38, fontWeight: 700 }}>{d.what}</div>}
        </div>
        <div style={{ display: 'flex', fontSize: 32, color: '#51646A' }}>The full plan, with diagrams, on your phone.</div>
      </div>
    ),
    size,
  );
}
