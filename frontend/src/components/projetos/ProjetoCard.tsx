import type { Projeto, StatusProjeto } from '@/types/projeto';
import { STATUS_LABEL } from '@/types/projeto';
import styles from './ProjetoCard.module.css';

interface ProjetoCardProps {
  projeto: Projeto;
  onVerDetalhes: (projeto: Projeto) => void;
  onEditar?: (projeto: Projeto) => void;
  onMudarStatus?: (projeto: Projeto) => void;
}

const formatarMoeda = (valor: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);

export function ProjetoCard({ projeto, onVerDetalhes, onEditar, onMudarStatus }: ProjetoCardProps) {
  const valorArrecadado = Number(projeto.valor_solicitado) || 0;
  const meta = Number(projeto.teto_captacao) || Number(projeto.valor_total) || 0;
  const publico = projeto.pessoas_alcancadas_estimativa || projeto.vidas_impactadas || 0;

  const porcentagem = meta > 0 ? Math.min(100, (valorArrecadado / meta) * 100) : 0;

  const statusAtual = (projeto.status ?? 'rascunho') as StatusProjeto;

  const statusClass = {
    aprovado: styles.statusAprovado,
    em_analise: styles.statusEmAnalise,
    rascunho: styles.statusRascunho,
    reprovado: styles.statusReprovado,
    submetido: styles.statusSubmetido,
  }[statusAtual] || styles.statusRascunho;

  return (
    <article className={styles.projectCard}>
      <header className={styles.header}>
        <div className={styles.titleWrapper}>
          <h3 className={styles.title}>{projeto.titulo}</h3>
          <span className={styles.category}>{projeto.area_atuacao || 'Sem categoria'}</span>
        </div>

        <div className={styles.headerActions}>
          <span className={`${styles.statusBadge} ${statusClass}`}>
            {STATUS_LABEL[statusAtual] || statusAtual.replace(/_/g, ' ')}
          </span>
          {onMudarStatus && (
            <button
              type="button"
              className={styles.btnStatus}
              onClick={() => onMudarStatus(projeto)}
              aria-label={`Alterar status do projeto ${projeto.titulo}`}
            >
              Alterar status
            </button>
          )}

          {onEditar && (
            <button
              type="button"
              className={styles.btnEditIcon}
              onClick={() => onEditar(projeto)}
              title="Editar projeto"
              aria-label="Editar projeto"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
            </button>
          )}
        </div>
      </header>

      <p className={styles.metaInfo}>
        {projeto.cidade || 'Cidade'}, {projeto.estado || 'UF'}
        {publico > 0 && ` · ${publico.toLocaleString('pt-BR')} pessoas`}
      </p>

      <section className={styles.progressSection}>
        <div
          className={styles.progressBarWrapper}
          role="progressbar"
          aria-valuenow={Math.round(porcentagem)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${Math.round(porcentagem)}% da meta alcançada`}
        >
          <div
            className={styles.progressBarFill}
            style={{ width: `${porcentagem}%` }}
          />
        </div>
        <div className={styles.progressLabels}>
          <span><strong>{formatarMoeda(valorArrecadado)}</strong> arrecadados</span>
          <span>Meta: {formatarMoeda(meta)}</span>
        </div>
      </section>

      <button
        type="button"
        className={styles.btnDetails}
        onClick={() => onVerDetalhes(projeto)}
      >
        Ver detalhes
      </button>
    </article>
  );
}