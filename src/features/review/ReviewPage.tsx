import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Card } from '../../components/ui';
import { APP_CONFIG } from '../../domain/game-config';
import { dueCards } from '../../domain/review';
import type { ReviewCard } from '../../domain/types';
import { uuid } from '../../services/ids';
import { getDB } from '../../services/storage/db';
import { requestSync } from '../../services/sync/client';
import { ReviewRunner } from './ReviewRunner';

/** 2~3 minute review mode: up to 3 due cards, never starts a new lesson. */
export function ReviewPage() {
  const [cards, setCards] = useState<ReviewCard[] | null>(null);
  const [reached, setReached] = useState<Set<string>>(new Set());
  const [sessionId] = useState(() => uuid());
  const [summary, setSummary] = useState<{ done: number; xp: number } | null>(null);
  useEffect(() => {
    (async () => {
      const db = getDB();
      setCards(dueCards(await db.cards.toArray(), new Date().toISOString(), APP_CONFIG.quickReviewLimit));
      setReached(new Set((await db.progress.toArray()).map((p) => p.missionId)));
    })();
  }, []);
  if (!cards) return <p aria-busy="true">불러오는 중…</p>;
  if (summary) {
    return (
      <Card title="복습 완료">
        <p>
          완료한 예정 복습 {summary.done}개 · +{summary.xp} XP
        </p>
        <p className="small muted">새 수업은 시작하지 않았어요. 원하면 홈에서 오늘의 사건을 해요.</p>
        <Link className="btn btn-primary" to="/">홈으로</Link>
      </Card>
    );
  }
  if (!cards.length) {
    return (
      <Card title="2~3분 복습">
        <p>지금 예정된 복습이 없어요. 미션을 하면 다음 날부터 복습 카드가 생겨요.</p>
        <Link className="btn btn-secondary" to="/">홈으로</Link>
      </Card>
    );
  }
  return <ReviewRunner title="2~3분 복습" cards={cards} reachedMissionIds={reached} sessionId={sessionId} onDone={(s) => { setSummary(s); requestSync(); }} />;
}
