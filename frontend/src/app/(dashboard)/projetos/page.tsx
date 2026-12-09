'use client';

import { useEffect, useState, Suspense, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageContent } from '@/components/ui/PageContent';
import { ProjetoFiltros, FILTROS_INICIAIS, type FiltrosState } from '@/components/projetos/ProjetoFiltros';
import { ProjetoCard } from '@/components/projetos/ProjetoCard';
import { Modal } from '@/components/ui/Modal';
import ProjetoForm from '@/components/projetos/ProjetoForm';
import { ProjetoDetalhe } from '@/components/projetos/ProjetoDetalhe';
import {
  STATUS_LABEL,
  STATUS_PROJETO,
  type Projeto,
  type StatusProjeto,
} from '@/types/projeto';
import { API_URL } from '@/lib/sessao';

const STATUS_VALIDOS = new Set<string>(STATUS_PROJETO);

function ProjetosContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [filtros, setFiltros] = useState<FiltrosState>(() => ({
    ...FILTROS_INICIAIS,
    busca: searchParams.get('busca') ?? '',
  }));
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [leis, setLeis] = useState<{ id: number; nome: string; esfera: string; status: string }[]>([]);
  const [categorias, setCategorias] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [erroLeis, setErroLeis] = useState<string | null>(null);

  const [modalCriarAberto, setModalCriarAberto] = useState(
    () => searchParams.get('novo') === 'true'
  );
  const [projetoSelecionado, setProjetoSelecionado] = useState<Projeto | null>(null);
  const [projetoEditando, setProjetoEditando] = useState<Projeto | null>(null);
  const [projetoStatus, setProjetoStatus] = useState<Projeto | null>(null);
  const [transicoesPermitidas, setTransicoesPermitidas] = useState<StatusProjeto[]>([]);
  const [statusNovo, setStatusNovo] = useState<StatusProjeto | ''>('');
  const [observacaoStatus, setObservacaoStatus] = useState('');
  const [parecerTecnico, setParecerTecnico] = useState('');
  const [carregandoTransicoes, setCarregandoTransicoes] = useState(false);
  const [salvandoStatus, setSalvandoStatus] = useState(false);
  const [erroStatus, setErroStatus] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('igam_token');
    if (!token) {
      router.push('/login');
      return;
    }

    fetch(`${API_URL}/projetos/leis-incentivo`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Erro ao buscar leis');
        }
        return res.json();
      })
      .then((data) => setLeis(data))
      .catch((err) => setErroLeis(err.message));

    fetch(`${API_URL}/projetos/categorias`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setCategorias(data);
        else setCategorias([]);
      })
      .catch(() => setCategorias([]));
  }, [router]);

  useEffect(() => {
    if (searchParams.get('novo') === 'true') {
      router.replace('/projetos');
    }
  }, [searchParams, router]);

  const fetchProjetos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('igam_token');
      const params = new URLSearchParams();
      if (filtros.busca.trim()) params.set('busca', filtros.busca.trim());
      if (filtros.status !== 'todos') params.set('status', filtros.status);
      if (filtros.area.trim()) params.set('area', filtros.area.trim());
      if (filtros.leiId) params.set('lei_incentivo_id', filtros.leiId);

      const response = await fetch(`${API_URL}/projetos?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 401) {
        router.push('/login');
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Falha ao carregar os projetos.');
      }

      const data: Projeto[] = await response.json();
      setProjetos(data);

      if (categorias.length === 0 && data.length > 0) {
        const catsUnicas = Array.from(new Set(data.map((p) => p.area_atuacao).filter(Boolean))) as string[];
        setCategorias(catsUnicas);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar projetos.');
    } finally {
      setLoading(false);
    }
  }, [filtros, router, categorias.length]);

  useEffect(() => {
    const timer = setTimeout(fetchProjetos, 300);
    return () => clearTimeout(timer);
  }, [fetchProjetos]);

  const abrirModalStatus = async (projeto: Projeto) => {
    setProjetoStatus(projeto);
    setTransicoesPermitidas([]);
    setStatusNovo('');
    setObservacaoStatus('');
    setParecerTecnico('');
    setErroStatus(null);
    setCarregandoTransicoes(true);

    try {
      const token = localStorage.getItem('igam_token');
      const res = await fetch(`${API_URL}/projetos/${projeto.id}/status-transicoes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({})) as {
        error?: string;
        transicoes_permitidas?: unknown;
      };
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error(data.error || 'Não foi possível carregar as transições.');
      }

      if (!Array.isArray(data.transicoes_permitidas)) {
        throw new Error('A API retornou transições inválidas.');
      }

      const transicoes = data.transicoes_permitidas.filter(
        (status): status is StatusProjeto =>
          typeof status === 'string' && STATUS_VALIDOS.has(status)
      );
      setTransicoesPermitidas(transicoes);
      setStatusNovo(transicoes[0] ?? '');
    } catch (err) {
      setErroStatus(
        err instanceof Error ? err.message : 'Erro ao carregar as transições de status.'
      );
    } finally {
      setCarregandoTransicoes(false);
    }
  };

  const fecharModalStatus = () => {
    if (salvandoStatus) return;
    setProjetoStatus(null);
    setErroStatus(null);
  };

  const salvarStatus = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (!projetoStatus || !statusNovo) return;

    const observacao = observacaoStatus.trim();
    const parecer = parecerTecnico.trim();
    if (statusNovo === 'reprovado' && !observacao) {
      setErroStatus('Informe a observação para reprovar o projeto.');
      return;
    }
    if ((statusNovo === 'aprovado' || statusNovo === 'reprovado') && !parecer) {
      setErroStatus('Informe o parecer técnico para aprovar ou reprovar o projeto.');
      return;
    }

    setSalvandoStatus(true);
    setErroStatus(null);
    try {
      const token = localStorage.getItem('igam_token');
      const res = await fetch(`${API_URL}/projetos/${projetoStatus.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status_novo: statusNovo,
          observacao: observacao || null,
          parecer_tecnico: parecer || null,
        }),
      });
      const data = await res.json().catch(() => ({})) as {
        error?: string;
        data?: Projeto;
      };
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        throw new Error(data.error || 'Erro ao atualizar o status.');
      }

      const atualizado = data.data;
      setProjetos((prev) =>
        prev.map((projeto) =>
          projeto.id === projetoStatus.id
            ? {
                ...projeto,
                status: atualizado?.status ?? statusNovo,
                parecer_tecnico: atualizado?.parecer_tecnico ?? projeto.parecer_tecnico,
              }
            : projeto
        )
      );
      setProjetoSelecionado((prev) =>
        prev?.id === projetoStatus.id
          ? {
              ...prev,
              status: atualizado?.status ?? statusNovo,
              parecer_tecnico: atualizado?.parecer_tecnico ?? prev.parecer_tecnico,
            }
          : prev
      );
      setProjetoStatus(null);
    } catch (err) {
      setErroStatus(err instanceof Error ? err.message : 'Erro ao atualizar o status.');
    } finally {
      setSalvandoStatus(false);
    }
  };

  const excluirProjeto = async (projeto: Projeto) => {
    if (!confirm(`Tem certeza que deseja excluir o projeto "${projeto.titulo}"? Esta ação não pode ser desfeita.`)) {
      return;
    }

    try {
      const token = localStorage.getItem('igam_token');
      const res = await fetch(`${API_URL}/projetos/${projeto.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Erro ao excluir projeto.');
      }

      setProjetos((prev) => prev.filter((p) => p.id !== projeto.id));
      setProjetoSelecionado(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erro ao excluir projeto.');
    }
  };

  return (
    <div style={{ backgroundColor: '#E6ECF2', minHeight: '100vh' }}>
      <PageContainer>
        <PageHeader
          title="Explorar Projetos"
          actions={
            <button onClick={() => setModalCriarAberto(true)} className="button button--cyan">
              + Criar Projeto
            </button>
          }
        />

        {erroLeis && (
          <div className="form-error" style={{ marginBottom: '16px' }}>
            Erro ao carregar as leis: {erroLeis}
          </div>
        )}

        <div style={{ display: 'flex', gap: '32px', alignItems: 'flex-start', marginTop: '24px', width: '100%' }}>
          <ProjetoFiltros
            filtros={filtros}
            onChange={setFiltros}
            leis={leis}
            categorias={categorias}
          />

          <PageContent>
            {loading && <p className="empty-state">Carregando projetos...</p>}

            {error && (
              <div className="form-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{error}</span>
                <button type="button" className="button button--secondary" onClick={fetchProjetos}>
                  Tentar novamente
                </button>
              </div>
            )}

            {!loading && !error && projetos.length === 0 && (
              <p className="empty-state">Nenhum projeto encontrado com esses filtros.</p>
            )}

            {!loading && !error && projetos.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '24px', width: '100%' }}>
                {projetos.map((projeto) => (
                  <ProjetoCard
                    key={projeto.id}
                    projeto={projeto}
                    onVerDetalhes={setProjetoSelecionado}
                    onEditar={setProjetoEditando}
                    onMudarStatus={abrirModalStatus}
                  />
                ))}
              </div>
            )}
          </PageContent>
        </div>

        <Modal
          isOpen={!!projetoStatus}
          onClose={fecharModalStatus}
          title="Alterar status do projeto"
          maxWidth="560px"
        >
          {projetoStatus && (
            <form onSubmit={salvarStatus} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <p>
                Status atual: <strong>{STATUS_LABEL[projetoStatus.status as StatusProjeto] ?? projetoStatus.status ?? '—'}</strong>
              </p>

              {carregandoTransicoes && <p className="empty-state">Carregando transições permitidas...</p>}

              {erroStatus && (
                <div className="form-error" role="alert">
                  {erroStatus}
                </div>
              )}

              {!carregandoTransicoes && !erroStatus && transicoesPermitidas.length === 0 && (
                <p className="empty-state">Não há transições de status permitidas para este projeto.</p>
              )}

              {!carregandoTransicoes && transicoesPermitidas.length > 0 && (
                <>
                  <div className="form-group">
                    <label className="form-label" htmlFor="novo-status">Novo status</label>
                    <select
                      id="novo-status"
                      value={statusNovo}
                      onChange={(evento) => setStatusNovo(evento.target.value as StatusProjeto)}
                      required
                      disabled={salvandoStatus}
                    >
                      {transicoesPermitidas.map((status) => (
                        <option key={status} value={status}>{STATUS_LABEL[status]}</option>
                      ))}
                    </select>
                  </div>

                  {statusNovo === 'reprovado' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="observacao-status">Observação da reprovação</label>
                      <textarea
                        id="observacao-status"
                        value={observacaoStatus}
                        onChange={(evento) => setObservacaoStatus(evento.target.value)}
                        required
                        rows={4}
                        disabled={salvandoStatus}
                      />
                    </div>
                  )}

                  {(statusNovo === 'aprovado' || statusNovo === 'reprovado') && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="parecer-tecnico">Parecer técnico</label>
                      <textarea
                        id="parecer-tecnico"
                        value={parecerTecnico}
                        onChange={(evento) => setParecerTecnico(evento.target.value)}
                        required
                        rows={4}
                        disabled={salvandoStatus}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                    <button
                      type="button"
                      className="button button--secondary"
                      onClick={fecharModalStatus}
                      disabled={salvandoStatus}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="button button--cyan"
                      disabled={salvandoStatus || carregandoTransicoes}
                    >
                      {salvandoStatus ? 'Salvando...' : 'Salvar status'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </Modal>

        <Modal isOpen={modalCriarAberto} onClose={() => setModalCriarAberto(false)} title="Cadastrar Novo Projeto" maxWidth="700px">
          <ProjetoForm
            onSuccess={() => { setModalCriarAberto(false); fetchProjetos(); }}
            categorias={categorias}
          />
        </Modal>

        <Modal isOpen={!!projetoEditando} onClose={() => setProjetoEditando(null)} title="Editar Projeto" maxWidth="700px">
          {projetoEditando && (
            <ProjetoForm
              key={projetoEditando.id}
              projeto={projetoEditando}
              onSuccess={() => { setProjetoEditando(null); fetchProjetos(); }}
              categorias={categorias}
            />
          )}
        </Modal>

        <Modal isOpen={!!projetoSelecionado} onClose={() => setProjetoSelecionado(null)} title={projetoSelecionado?.titulo || 'Detalhes do Projeto'} maxWidth="800px">
          {projetoSelecionado && (
            <ProjetoDetalhe
              projeto={projetoSelecionado}
              leis={leis}
              onExcluir={excluirProjeto}
            />
          )}
        </Modal>
      </PageContainer>
    </div>
  );
}

export default function ProjetosPage() {
  return (
    <Suspense fallback={<p className="empty-state">Carregando...</p>}>
      <ProjetosContent />
    </Suspense>
  );
}