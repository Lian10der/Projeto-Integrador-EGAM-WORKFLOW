'use client';

import { useEffect, useState } from 'react';
import type { Projeto, StatusProjeto } from '@/types/projeto';
import { STATUS_LABEL } from '@/types/projeto';
import { abrirRelatorio } from '@/lib/relatorio';
import { abrirDocumento, listarDocumentosDoProjeto, type Documento } from '@/lib/documentos';
import styles from './ProjetoDetalhe.module.css';

interface LeiResumo {
  id: number;
  nome: string;
}

interface ProjetoDetalheProps {
  projeto: Projeto;
  leis?: LeiResumo[];
  base?: string;
  onMudarStatus?: (projeto: Projeto) => void;
  onExcluir?: (projeto: Projeto) => void;
}

function moeda(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '—';
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function data(valor: string | null | undefined): string {
  if (!valor) return '—';
  const somenteData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (somenteData) {
    const [, ano, mes, dia] = somenteData;
    return `${dia}/${mes}/${ano}`;
  }
  const d = new Date(valor);
  return isNaN(d.getTime()) ? valor : d.toLocaleDateString('pt-BR');
}

function texto(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined || valor === '') return '—';
  return String(valor);
}

function tamanho(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProjetoDetalhe({
  projeto,
  leis = [],
  base = '/projetos',
  onMudarStatus,
  onExcluir,
}: ProjetoDetalheProps) {
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [erroDocs, setErroDocs] = useState<string | null>(null);
  const [erroAbertura, setErroAbertura] = useState<string | null>(null);
  const [abrindoId, setAbrindoId] = useState<number | null>(null);

  useEffect(() => {
    let ativo = true;
    listarDocumentosDoProjeto(projeto.id, base)
      .then((docs) => {
        if (ativo) setDocumentos(docs);
      })
      .catch((err: Error) => {
        if (ativo) setErroDocs(err.message);
      });
    return () => {
      ativo = false;
    };
  }, [projeto.id, base]);

  async function abrirDocumentoProjeto(documento: Documento) {
    setErroAbertura(null);
    setAbrindoId(documento.id);
    try {
      await abrirDocumento(projeto.id, documento.id, base);
    } catch (error) {
      setErroAbertura(error instanceof Error ? error.message : 'Erro ao abrir o documento.');
    } finally {
      setAbrindoId(null);
    }
  }

  const statusLabel = STATUS_LABEL[projeto.status as StatusProjeto] ?? projeto.status ?? '—';
  const lei = leis.find((l) => l.id === projeto.lei_incentivo_id);
  const leiTexto = lei
    ? lei.nome
    : projeto.lei_incentivo_id
      ? `ID ${projeto.lei_incentivo_id}`
      : '—';

  return (
    <div className={styles.detalheContainer}>
      <div className={styles.headerAcoes}>
        {onMudarStatus && base === '/projetos' && (
          <button
            type="button"
            className="button button--cyan"
            onClick={() => onMudarStatus(projeto)}
          >
            Alterar status
          </button>
        )}
        {onExcluir && base === '/projetos' && (
          <button
            type="button"
            className={styles.btnExcluir}
            onClick={() => onExcluir(projeto)}
          >
            Excluir Projeto
          </button>
        )}
        <button type="button" className="button button--cyan" onClick={() => abrirRelatorio(projeto, leis)}>
          Gerar relatório (PDF)
        </button>
      </div>

      <Secao titulo="1. Identificação">
        <Campo label="Status" valor={statusLabel} />
        <Campo label="Protocolo" valor={texto(projeto.protocolo)} />
        <Campo label="Área de atuação" valor={texto(projeto.area_atuacao)} />
        <Campo label="Lei de incentivo" valor={leiTexto} />
        <Campo label="Ranking" valor={projeto.classificacao_ranking !== null ? `${projeto.classificacao_ranking}/5` : '—'} />
        <Campo label="Tags" valor={texto(projeto.tags)} />
      </Secao>

      <Secao titulo="2. Descrição">
        <CampoLongo label="Resumo executivo" valor={projeto.objetivo} />
        <CampoLongo label="Finalidade e impacto" valor={projeto.impacto_social} />
        <CampoLongo label="Justificativa do pedido" valor={projeto.justificativa_pedido} />
      </Secao>

      <Secao titulo="3. Organização (OSC)">
        <Campo label="Razão social" valor={texto(projeto.razao_social)} />
        <Campo label="CNPJ" valor={texto(projeto.cnpj)} />
        <Campo label="Tipo de entidade" valor={texto(projeto.tipo_entidade)} />
        <Campo label="Cidade / UF" valor={`${texto(projeto.cidade)} / ${texto(projeto.estado)}`} />
        <Campo label="Responsável" valor={texto(projeto.nome_responsavel)} />
        <Campo label="E-mail de contato" valor={texto(projeto.email_contato)} />
        <Campo label="Telefone" valor={texto(projeto.telefone)} />
        <Campo label="Site" valor={texto(projeto.site_url)} />
        <CampoLongo label="Sobre a instituição" valor={projeto.sobre_instituicao} />
      </Secao>

      <Secao titulo="4. Financeiro">
        <Campo label="Valor total" valor={moeda(projeto.valor_total)} />
        <Campo label="Valor solicitado" valor={moeda(projeto.valor_solicitado)} />
        <Campo label="Valor aprovado" valor={moeda(projeto.valor_aprovado)} />
        <Campo label="Teto de captação" valor={moeda(projeto.teto_captacao)} />
      </Secao>

      <Secao titulo="5. Impacto">
        <Campo label="Vidas impactadas" valor={texto(projeto.vidas_impactadas ?? projeto.pessoas_alcancadas_estimativa)} />
        <Campo label="Pessoas alcançadas (estimativa)" valor={texto(projeto.pessoas_alcancadas_estimativa)} />
        <Campo label="Pessoas alcançadas (comprovadas)" valor={texto(projeto.pessoas_alcancadas_comprovadas)} />
      </Secao>

      <Secao titulo="6. Avaliação">
        <Campo label="Avaliador (ID)" valor={texto(projeto.avaliador_id)} />
        <CampoLongo label="Parecer técnico" valor={projeto.parecer_tecnico} />
      </Secao>

      <Secao titulo="7. Cronograma">
        <Campo label="Submissão" valor={data(projeto.data_submissao)} />
        <Campo label="Última atualização" valor={data(projeto.data_atualizacao)} />
        <Campo label="Início da análise" valor={data(projeto.data_inicio_analise)} />
        <Campo label="Fim da análise" valor={data(projeto.data_fim_analise)} />
        <Campo label="Início da execução" valor={data(projeto.data_inicio_execucao)} />
        <Campo label="Fim da execução" valor={data(projeto.data_fim_execucao)} />
      </Secao>

      <section className={styles.secao}>
        <h3 className={styles.tituloSecao}>8. Documentos</h3>

        {erroDocs && <p className={`form-error ${styles.erro}`}>{erroDocs}</p>}
        {erroAbertura && <p className={`form-error ${styles.erro}`}>{erroAbertura}</p>}

        {!erroDocs && documentos.length === 0 && (
          <p className={styles.aviso}>Nenhum documento anexado.</p>
        )}

        <div className={styles.docContainer}>
          {documentos.map((doc) => (
            <div key={doc.id} className={styles.docItem}>
              <span className={styles.docInfo}>
                {doc.nome_original}
                {doc.tamanho_bytes ? (
                  <span className={styles.docTamanho}>({tamanho(doc.tamanho_bytes)})</span>
                ) : null}
              </span>
              <div className={styles.docAcoes}>
                <button
                  type="button"
                  className="button button--secondary"
                  disabled={abrindoId === doc.id}
                  onClick={() => void abrirDocumentoProjeto(doc)}
                >
                  {abrindoId === doc.id ? 'Abrindo...' : 'Abrir'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className={styles.secao}>
      <h3 className={styles.tituloSecao}>{titulo}</h3>
      <div className={styles.grid}>{children}</div>
    </section>
  );
}

function Campo({ label, valor }: { label: string; valor: string }) {
  return (
    <div className={styles.campo}>
      <span className={styles.label}>{label}: </span>
      <span className={styles.valor}>{valor}</span>
    </div>
  );
}

function CampoLongo({ label, valor }: { label: string; valor: string | null }) {
  return (
    <div className={styles.campoLongo}>
      <span className={styles.label}>{label}: </span>
      <span className={styles.valor}>{texto(valor)}</span>
    </div>
  );
}