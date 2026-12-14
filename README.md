# Qook Tools

Ferramentas da Qook Consultoria para organizar praças de terminais, editar cadastros e conciliar lançamentos bancários.

[Instalar Qook Tools Manager](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/manager/qook-tools.user.js)

Confirme a instalação no Tampermonkey e recarregue a página. Clique no **Q branco** na barra superior, próximo a **Wiki**, ou escolha **Abrir Qook Tools** no menu do Tampermonkey.

## Ferramentas e versões

| Ferramenta | Produção | Beta |
| --- | --- | --- |
| Qook Tools Manager | 1.1.1 | — |
| Auditor de Praça | 1.5.1 | 1.5.1 |
| Linhas por página | 1.1.1 | 1.1.2 |
| Clientes em lote | — | 1.1.1 |
| Conciliador bancário | — | 1.5.2 |

### Qook Tools Manager

- Mostra as versões em uso e disponíveis por canal. Ao expandir uma ferramenta, você pode consultar o histórico ou reinstalá-la.
- Exibe um contador de atualizações no ícone. A consulta e a atualização das ferramentas detectadas ficam disponíveis sem senha.
- Solicita a senha do gerenciador para acessar o catálogo, instalar ferramentas e trocar de canal.
- Compartilha a consulta entre abas por 15 minutos. Em sessões contínuas, verifica novamente após 120 minutos. **Verificar atualizações** faz uma consulta imediata.

### Auditor de Praça

- Compara os produtos ativos de venda e de uso misto com os itens da praça. Mostra quais estão dentro e fora dela e sinaliza produtos sem vínculo com ilha de impressão.
- Permite pesquisar por coluna, conferir grupos e subgrupos e adicionar itens selecionados ao grupo aberto.
- Aceita listas de referências coladas em texto. Exibe uma prévia e sinaliza códigos repetidos, ambíguos ou ausentes.
- Move grupos inteiros ou produtos selecionados entre grupos. Ordena por nome, preço ou palavras-chave na sequência escolhida.
- Aplica uma sequência de cores em lote. Use **Salvar** na tela da praça para gravar as alterações.

### Linhas por página

- Inicia as tabelas compatíveis com 50 registros por página e permite escolher 75, 100, 200, 500, 1.000 ou 10.000.
- Inclui a seleção personalizada do Auditor de Praça e as grades configuradas de produtos, clientes, caixas, correção e emissão de NFC-e e entrada de mercadorias.

### Clientes em lote

- Consulta o cadastro, permite pesquisar por coluna e remover clientes da seleção antes de salvar.
- Edita individualmente ou em lote o tipo de cliente ou fornecedor e a categoria da pessoa.
- Configura venda a prazo, dia de vencimento, limite de saldo, negativação e motivo.

### Conciliador bancário

- Organiza o extrato por dia em seções recolhíveis. Pesquisa por trechos do histórico, documento, data ou valor e filtra créditos e débitos.
- Seleciona lançamentos individuais ou todos os resultados filtrados de um dia. Exibe o total líquido e alterna entre conciliação individual e agrupada.
- Destaca valores iguais e diferenças de até R$ 0,01. Sugere o ajuste e permite confirmar a conciliação diretamente quando há candidato elegível.
- Para créditos PIX selecionados no mesmo dia, busca um título ou uma combinação de títulos que corresponda ao total. Apresenta até cinco sugestões para conferência.

## Como trocar de canal

1. Abra o gerenciador com a senha e escolha **Produção** ou **Beta** na linha da ferramenta.
2. Se aparecer **Instalar**, confirme a instalação no Tampermonkey. Se as duas versões compatíveis já estiverem habilitadas, clique em **Trocar canal**.
3. Salve o trabalho em andamento e pressione **F5**. Confira a coluna **Em uso**.

Cada perfil do navegador guarda sua preferência por ferramenta. Cópias antigas ou desativadas podem aparecer como **Não detectada**.
