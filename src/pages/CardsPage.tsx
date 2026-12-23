import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, type TheoryCardView } from '../api.ts';
import { SignalText } from '../components/SignalText.tsx';

/** 핵심 카드 / 이론 도감 (guide §5): 법령 근거 + 공식 문제은행 개념 태그 연결 */
export function CardsPage() {
  const { cardId } = useParams();
  const [data, setData] = useState<{ domains: { domain: string; cards: TheoryCardView[] }[]; note: string } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    api.cards().then(setData).catch(() => setError(true));
  }, []);
  if (error) return <p className="card warn">이론 도감을 불러오지 못했어요.</p>;
  if (!data) return <p className="muted">불러오는 중…</p>;
  const all = data.domains.flatMap((d) => d.cards);
  const one = cardId ? all.find((c) => c.id === cardId) : null;
  if (cardId && one) return <CardDetail card={one} />;
  return (
    <div className="cards-page">
      <div className="play-head">
        <Link to="/" className="back">
          ← 지도
        </Link>
        <h1>이론 도감</h1>
      </div>
      <p className="small muted">{data.note}</p>
      {data.domains.map((d) => (
        <section key={d.domain} aria-labelledby={`dom-${d.domain}`}>
          <h2 id={`dom-${d.domain}`}>{d.domain}</h2>
          <ul className="card-list">
            {d.cards.map((c) => (
              <li key={c.id}>
                <Link to={`/cards/${c.id}`} className="zone-link" data-testid={`card-${c.id}`}>
                  <span className="zone-main">
                    <span className="zone-title">
                      {c.title} {c.core && <span className="tag">핵심 카드</span>}
                    </span>
                    <span className="zone-sum">
                      <SignalText text={c.points[0] ?? ''} />
                    </span>
                    <span className="zone-meta">공식 문항 {c.bankCount}개 연결</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CardDetail({ card }: { card: TheoryCardView }) {
  return (
    <div className="cards-page">
      <div className="play-head">
        <Link to="/cards" className="back">
          ← 도감
        </Link>
        <h1>{card.title}</h1>
      </div>
      <section className="card" data-testid="card-detail">
        <p className="small muted">
          {card.domain}
          {card.core && ' · 핵심 카드'}
        </p>
        <ul className="points">
          {card.points.map((p) => (
            <li key={p}>
              <SignalText text={p} />
            </li>
          ))}
        </ul>
        <h3 className="small">근거</h3>
        <ul className="sources small">
          {card.sources.map((s) => (
            <li key={s.id}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
            </li>
          ))}
        </ul>
      </section>
      <div className="row">
        {card.bankCount > 0 && (
          <Link className="btn primary" to={`/play/bank?concept=${encodeURIComponent(card.bankConceptIds.join(','))}`} data-testid="card-bank">
            관련 공식 문항 풀기 ({card.bankCount})
          </Link>
        )}
      </div>
    </div>
  );
}
