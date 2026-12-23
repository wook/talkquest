import type { BankSummary } from '../api.ts';

/** 동영상 문항 안내 (guide §2·§3): PDF 에 영상이 없어 '영상 문항 준비 중'. 텍스트 문제로 바꿔 내지 않는다. */
export function VideoPendingNote({ bank }: { bank?: BankSummary }) {
  if (!bank || !bank.videoPending?.length) return null;
  const nos = bank.videoPending;
  const range = nos.length > 2 ? `${nos[0]}~${nos[nos.length - 1]}번` : nos.join('·') + '번';
  return (
    <p className="small video-note" data-testid="video-pending">
      🎬 <strong>영상 문항 준비 중</strong>: 공식 문제은행의 동영상 문항 {nos.length}개({range})는 문제 PDF에 영상이 없어 아직 넣지 않았어요. 학습·연습 평가에는 나오지 않지만, 실제 시험에는 동영상 문항이 나올 수 있어요. 영상은 공단 안전운전 통합민원의 ‘동영상 문제’ 게시판에서 볼 수 있어요.
    </p>
  );
}
