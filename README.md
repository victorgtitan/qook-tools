# Qook Tools

Ferramentas desenvolvidas pela Qook Consultoria para a Cloudfy.

## Instalar com Tampermonkey

Abra um link da tabela e confirme a instalação. Escolha um canal por ferramenta. Se já usa uma cópia manual, desative a cópia antiga antes de ativar a nova.

| Ferramenta | Produção | Beta |
| --- | --- | --- |
| Auditor de Praça | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/cloudfy-auditoria-praca.user.js) | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-auditoria-praca.user.js) |
| Clientes em lote | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/cloudfy-clientes-lote.user.js) | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-clientes-lote.user.js) |
| Conciliador bancário | Em validação | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-conciliador-bancario.user.js) |
| Linhas por página | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/cloudfy-linhas-por-pagina.user.js) | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-linhas-por-pagina.user.js) |

## Trocar de canal

Desative a versão atual no painel do Tampermonkey e instale ou ative a outra versão. Recarregue a Cloudfy. Mantenha somente um canal ativo por ferramenta. Cada computador pode escolher seu próprio canal.

## Publicar atualizações

A branch main contém os dois canais. A pasta beta reúne as versões em teste e scripts reúne as versões de produção. As versões iniciais das ferramentas disponíveis nos dois canais têm a mesma lógica.

1. Edite o arquivo do canal desejado e aumente o valor de `@version`.
2. Confira as alterações no GitHub Desktop e publique com **Commit to main** e **Push origin**.
3. Para promover uma alteração já testada, copie o corpo após `// ==/UserScript==` para o arquivo de produção. Preserve o cabeçalho do canal de destino e aumente sua versão.
4. O Tampermonkey verifica atualizações conforme as configurações de cada instalação. Para testar, solicite a verificação manual e recarregue a tela.

O conciliador está em teste e tem apenas a versão beta. Os links são públicos.
