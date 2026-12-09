'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { PageContainer } from '@/components/ui/PageContainer';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageContent } from '@/components/ui/PageContent';
import { ProjetoDetalhe } from '@/components/projetos/ProjetoDetalhe';
import { StatusProjetoModal } from '@/components/projetos/StatusProjetoModal';
import { useStatusProjeto } from '@/hooks/useStatusProjeto';
import { STATUS_LABEL, type Projeto, type StatusProjeto } from '@/types/projeto';
import { API_URL } from '@/lib/sessao';

interface HistoricoStatus {
  id?: number;
  status_anterior: string | null;
  status_novo: string;
  observacao: string | null;
  usuario_id: string | number | null;
  data_transicao: string;
}

interface LeiResumo {
  id: number;
  nome: string;
  esfera: string;
  status: string;
}

function nomeStatus(status: string | null): string {
  if (!status) return 'Não informado';
  return STATUS_LABEL[status as StatusProjeto] ?? status.replace(/_/g, ' ');
}

function dataHora(valor: string | null | undefined): string {
  if (!valor) return 'Não informado';
  const data = new Date(valor);
  return Number.isNaN(data.getTime())
    ? 'Não informado'
    : data.toLocaleString('pt-BR');
}

export default function ProjetoPorIdPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [projeto, setProjeto] = useState<Projeto | null>(null);
  const [leis, setLeis] = useState<LeiResumo[]>([]);
  const [historico, setHistorico] = useState<HistoricoStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [erroHistorico, setErroHistorico] = useState<string | null>(null);

  const carregarHistorico = useCallback(async () => {
    const token = localStorage.getItem('igam_token');
    const response = await fetch(`${API_URL}/projetos/${id}/historico`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(data?.error || 'Não foi possível carregar o histórico.');
    }
    if (!Array.isArray(data)) {
      throw new Error('A API retornou um histórico inválido.');
    }
    setHistorico(data);
    setErroHistorico(null);
  }, [id]);

  const statusProjeto = useStatusProjeto((atualizado) => {
    setProjeto(atualizado);
    carregarHistorico().catch((error: unknown) => {
      setErroHistorico(
        error instanceof Error ? error.message : 'Erro ao atualizar o histórico.'
      );
    });
  });

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const token = localStorage.getItem('igam_token');
      const headers = { Authorization: `Bearer ${token}` };
      const [resProjeto, resLeis] = await Promise.all([
        fetch(`${API_URL}/projetos/${id}`, { headers }),
        fetch(`${API_URL}/projetos/leis-incentivo`, { headers }),
      ]);

      if (resProjeto.status === 401 || resLeis.status === 401) {
        router.push('/login');
        return;
      }

      const dadosProjeto = await resProjeto.json().catch(() => ({}));
      if (!resProjeto.ok) {
        throw new Error(dadosProjeto.error || 'Não foi possível carregar o projeto.');
      }

      const dadosLeis = resLeis.ok ? await resLeis.json().catch(() => []) : [];
      setProjeto(dadosProjeto);
      setLeis(Array.isArray(dadosLeis) ? dadosLeis : []);

      try {
        await carregarHistorico();
      } catch (error) {
        setErroHistorico(
          error instanceof Error ? error.message : 'Erro ao carregar o histórico.'
        );
      }
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Erro ao carregar o projeto.');
    } finally {
      setLoading(false);
    }
  }, [id, carregarHistorico, router]);

  useEffect(() => {
    if (!localStorage.getItem('igam_token')) {
      router.push('/login');
      return;
    }
    // Load asynchronously; data state is updated after the API responses arrive.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void carregar();
  }, [carregar, router]);

  return (
    <PageContainer>
      <PageHeader
        title={projeto?.titulo ?? 'Detalhes do projeto'}
        actions={
          <button
            type="button"
            className="button button--secondary"
            onClick={() => router.push('/projetos')}
          >
            Voltar aos projetos
          </button>
        }
      />

      <PageContent>
        {loading && <p className="empty-state">Carregando projeto...</p>}

        {!loading && erro && (
          <div className="form-error" role="alert">
            <p>{erro}</p>
            <button type="button" className="button button--secondary" onClick={carregar}>
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !erro && projeto && (
          <>
            <ProjetoDetalhe
              projeto={projeto}
              leis={leis}
              onMudarStatus={statusProjeto.abrir}
            />

            <section className="page-content-box" aria-labelledby="historico-status-titulo">
              <h2 id="historico-status-titulo">Histórico de status</h2>
              {erroHistorico && (
                <div className="form-error" role="alert">
                  <span>{erroHistorico}</span>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => {
                      carregarHistorico().catch((error: unknown) => {
                        setErroHistorico(
                          error instanceof Error ? error.message : 'Erro ao carregar o histórico.'
                        );
                      });
                    }}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              {!erroHistorico && historico.length === 0 && (
                <p className="empty-state">Nenhuma mudança de status registrada.</p>
              )}
              {!erroHistorico && historico.length > 0 && (
                <div className="table-container">
                  <table className="table-standard">
                    <thead>
                      <tr>
                        <th>Data</th>
                        <th>Status anterior</th>
                        <th>Novo status</th>
                        <th>Observação</th>
                        <th>Usuário</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historico.map((item, index) => (
                        <tr key={item.id ?? `${item.data_transicao}-${index}`}>
                          <td>{dataHora(item.data_transicao)}</td>
                          <td>{nomeStatus(item.status_anterior)}</td>
                          <td>{nomeStatus(item.status_novo)}</td>
                          <td>{item.observacao || 'Não informado'}</td>
                          <td>{item.usuario_id ?? 'Não informado'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </PageContent>

      <StatusProjetoModal {...statusProjeto} />
    </PageContainer>
  );
}
