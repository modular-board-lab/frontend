import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  RefreshCcw,
  Search,
  Server,
} from 'lucide-react';
import './styles.css';

type RequestState<T> = {
  loading: boolean;
  status?: number;
  data?: T;
  error?: string;
  elapsedMs?: number;
};

type BoardPost = {
  id: number;
  boardId: number;
  title: string;
  content: string;
  writerName: string;
  attachmentFileIds: number[];
  createdAt: string;
  updatedAt: string;
};

type Attachment = {
  fileId: number;
  originalName: string;
  contentType: string;
  size: number;
  downloadUrl: string;
};

type BffPost = Omit<BoardPost, 'attachmentFileIds'> & {
  attachments: Attachment[];
};

const defaultGatewayUrl = '';

function App() {
  const [gatewayUrl, setGatewayUrl] = React.useState(defaultGatewayUrl);
  const [postId, setPostId] = React.useState('1');
  const [bffState, setBffState] = React.useState<RequestState<BffPost>>({ loading: false });
  const [rawState, setRawState] = React.useState<RequestState<BoardPost>>({ loading: false });

  const normalizedBaseUrl = gatewayUrl.trim().replace(/\/$/, '');
  const resolveUrl = (path: string) => `${normalizedBaseUrl}${path}`;

  async function requestJson<T>(path: string): Promise<{ status: number; data: T; elapsedMs: number }> {
    const startedAt = performance.now();
    const response = await fetch(resolveUrl(path), {
      headers: { Accept: 'application/json' },
    });
    const text = await response.text();
    const elapsedMs = Math.round(performance.now() - startedAt);
    const body = text ? JSON.parse(text) : null;

    if (!response.ok) {
      throw Object.assign(new Error(body?.message ?? response.statusText), {
        status: response.status,
        data: body,
        elapsedMs,
      });
    }

    return { status: response.status, data: body as T, elapsedMs };
  }

  async function loadBff() {
    setBffState({ loading: true });
    try {
      const result = await requestJson<BffPost>(`/bff/posts/${postId}`);
      setBffState({ loading: false, ...result });
    } catch (error) {
      setBffState(toErrorState(error));
    }
  }

  async function loadRawPost() {
    setRawState({ loading: true });
    try {
      const result = await requestJson<BoardPost>(`/posts/${postId}`);
      setRawState({ loading: false, ...result });
    } catch (error) {
      setRawState(toErrorState(error));
    }
  }

  async function loadAll() {
    await Promise.all([loadBff(), loadRawPost()]);
  }

  React.useEffect(() => {
    void loadAll();
  }, []);

  const attachments = bffState.data?.attachments ?? [];
  const rawFileIds = rawState.data?.attachmentFileIds ?? [];

  return (
    <main className="app-shell">
      <section className="topbar">
        <div>
          <h1>Board BFF Tester</h1>
          <p>Gateway를 통해 게시글과 첨부파일 메타데이터 조합 응답을 확인합니다.</p>
        </div>
        <div className="endpoint-chip">
          <Server size={16} />
          <span>{gatewayUrl.trim() || 'Vite proxy -> localhost:8080'}</span>
        </div>
      </section>

      <section className="controls">
        <label>
          Gateway URL
          <input
            value={gatewayUrl}
            onChange={(event) => setGatewayUrl(event.target.value)}
            placeholder="비워두면 Vite proxy 사용"
          />
        </label>
        <label className="post-id-field">
          Post ID
          <input value={postId} onChange={(event) => setPostId(event.target.value)} />
        </label>
        <button type="button" onClick={loadAll} disabled={bffState.loading || rawState.loading}>
          {bffState.loading || rawState.loading ? <Loader2 className="spin" size={17} /> : <RefreshCcw size={17} />}
          새로고침
        </button>
      </section>

      <section className="flow">
        <FlowNode label="React" caption="localhost:5173" />
        <ArrowRight size={18} />
        <FlowNode label="API Gateway" caption=":8080" />
        <ArrowRight size={18} />
        <FlowNode label="board-query-service" caption="/bff/posts/{id}" />
        <ArrowRight size={18} />
        <div className="split-nodes">
          <FlowNode label="board-service" caption="/posts/{id}" />
          <FlowNode label="file-service" caption="/files/{fileId}" />
        </div>
      </section>

      <section className="dashboard-grid">
        <Panel
          title="조합 응답"
          subtitle="GET /bff/posts/{postId}"
          state={bffState}
          onReload={loadBff}
        >
          {bffState.data && (
            <article className="post-detail">
              <div className="post-header">
                <span>#{bffState.data.id}</span>
                <h2>{bffState.data.title}</h2>
                <p>{bffState.data.writerName} · Board {bffState.data.boardId}</p>
              </div>
              <p className="post-content">{bffState.data.content}</p>
              <div className="meta-row">
                <span>Created {formatDate(bffState.data.createdAt)}</span>
                <span>Updated {formatDate(bffState.data.updatedAt)}</span>
              </div>
            </article>
          )}
        </Panel>

        <Panel
          title="원본 게시글"
          subtitle="GET /posts/{postId}"
          state={rawState}
          onReload={loadRawPost}
        >
          {rawState.data && (
            <div className="raw-card">
              <div className="raw-line">
                <span>title</span>
                <strong>{rawState.data.title}</strong>
              </div>
              <div className="raw-line">
                <span>attachmentFileIds</span>
                <strong>{rawFileIds.length ? rawFileIds.join(', ') : 'none'}</strong>
              </div>
              <pre>{JSON.stringify(rawState.data, null, 2)}</pre>
            </div>
          )}
        </Panel>
      </section>

      <section className="attachments-section">
        <div className="section-title">
          <div>
            <h2>첨부파일</h2>
            <p>BFF가 file-service에서 조회한 파일 메타데이터입니다.</p>
          </div>
          <span>{attachments.length} files</span>
        </div>

        {attachments.length === 0 ? (
          <div className="empty-state">
            <FileText size={24} />
            <span>첨부파일 메타데이터가 없습니다.</span>
          </div>
        ) : (
          <div className="attachment-table">
            {attachments.map((file) => (
              <div className="attachment-row" key={file.fileId}>
                <div className="file-icon">
                  <FileText size={18} />
                </div>
                <div>
                  <strong>{file.originalName}</strong>
                  <span>
                    #{file.fileId} · {file.contentType} · {formatBytes(file.size)}
                  </span>
                </div>
                <a href={resolveUrl(file.downloadUrl)} target="_blank" rel="noreferrer">
                  <Download size={16} />
                  다운로드
                </a>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Panel<T>({
  title,
  subtitle,
  state,
  onReload,
  children,
}: {
  title: string;
  subtitle: string;
  state: RequestState<T>;
  onReload: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <button type="button" className="icon-button" onClick={onReload} aria-label={`${title} 조회`}>
          {state.loading ? <Loader2 className="spin" size={17} /> : <Search size={17} />}
        </button>
      </div>
      <StatusLine state={state} />
      {state.error ? (
        <div className="error-box">
          <AlertCircle size={18} />
          <span>{state.error}</span>
        </div>
      ) : (
        children
      )}
    </section>
  );
}

function StatusLine<T>({ state }: { state: RequestState<T> }) {
  if (state.loading) {
    return (
      <div className="status-line muted">
        <Loader2 className="spin" size={15} />
        요청 중
      </div>
    );
  }
  if (!state.status) {
    return <div className="status-line muted">대기 중</div>;
  }
  return (
    <div className="status-line ok">
      <CheckCircle2 size={15} />
      HTTP {state.status} · {state.elapsedMs}ms
    </div>
  );
}

function FlowNode({ label, caption }: { label: string; caption: string }) {
  return (
    <div className="flow-node">
      <strong>{label}</strong>
      <span>{caption}</span>
    </div>
  );
}

function toErrorState(error: unknown): RequestState<never> {
  const typed = error as { message?: string; status?: number; elapsedMs?: number; data?: unknown };
  return {
    loading: false,
    status: typed.status,
    error: typed.message ?? 'Request failed',
    elapsedMs: typed.elapsedMs,
    data: typed.data as never,
  };
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
