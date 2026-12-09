import { Link, useRouteError } from 'react-router';

export function ErrorPage() {
  const err = useRouteError() as Error | undefined;
  return (
    <div className="card">
      <h1 className="title">화면을 열지 못했어요</h1>
      <p>기록은 기기에 그대로 있어요.</p>
      {err?.message ? <p className="small muted">{err.message}</p> : null}
      <Link className="btn btn-primary" to="/">홈으로</Link>
    </div>
  );
}
