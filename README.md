# FinanceFlow

Sistema web SPA para controle de fluxo financeiro com foco em produtividade. Totalmente local (IndexedDB + LocalStorage), sem dependências externas e pronto para uso offline.

## Como rodar

- Abra o `index.html` diretamente no navegador.
- Ou use uma extensão tipo Live Server (VS Code) para melhor experiência com rotas e PWA.

## Recursos principais

- Dashboard com cards, gráficos e insights.
- Contas/carteiras e transferências.
- Transações com recorrência, parcelas, anexos e filtros avançados.
- Categorias, subcategorias e orçamento com alertas.
- Metas e planejamento.
- Relatórios avançados e projeções.
- Backup/restore em JSON e exportação CSV.
- Modo escuro, modo privado, senha local.

## Backup / Restore

- **Exportar JSON:** Configurações → Exportar backup JSON.
- **Importar JSON:** Configurações → Importar backup JSON.

## Exportar CSV

- Acesse **Relatórios** e use os botões de exportação.

## Importar CSV

- Configurações → Importar CSV.
- Informe as colunas de valor, data e descrição para mapeamento.

## Observações

- Os dados ficam no navegador (IndexedDB e LocalStorage). Limpar o cache remove os dados.
- O tema e o nome do app são salvos automaticamente.
