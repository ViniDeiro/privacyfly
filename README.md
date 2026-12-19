# Privacy Fly — Sua Privacidade, Sua Liberdade

Projeto responsivo, HTML/CSS/JavaScript, pronto para importação na Vercel como site estático. Os dados demonstrativos são fictícios. A versão real utiliza Supabase (Auth, Postgres e Storage). Não oferece intermediação de serviços sexuais, pagamentos automáticos ou reservas.

## Executar agora

Na pasta `privacy-fly`, execute `python3 -m http.server 8080 --directory public` e abra `http://localhost:8080`. Também é possível usar o Live Server do VS Code.

Sem credenciais do Supabase, o site funciona em modo demonstrativo, com persistência local. Na página Entrar, selecione Administrador, Profissional ou Cliente. Não há login real no modo de demonstração, e nunca deve ser usado com dados privados ou reais.

O projeto configurado em `public/config.js` já recebeu os dois scripts. Não os reaplique nesse banco. Execute `npm run dev` para testar em `http://localhost:3000`.

## Configurar outro projeto Supabase

1. Crie um projeto Supabase novo.
2. Execute `supabase/schema.sql` e depois `supabase/social.sql` no SQL Editor. Em instalações anteriores, verifique também se `lesson_progress` já existe antes de migrar. O script cria tabelas e políticas de acesso (RLS), cadastro automático, visão pública de perfis aprovados e bucket de mídia.
3. Edite `public/config.js` com a URL do projeto e a chave pública publishable/anon. **Nunca use a chave service_role no navegador.**
4. Ative confirmação de e-mail e configure Site URL e Redirect URLs nas configurações de Auth, inclusive a URL de produção e o redirecionamento de recuperação. Configure um provedor SMTP de produção.
5. Execute `supabase/admin_signup.sql` uma única vez em projetos novos após o esquema base. No projeto atual o cadastro administrativo por convite já está ativo. Para emitir outro convite, gere um código aleatório de 32 caracteres hexadecimais e insira apenas seu hash com `insert into public.admin_invites(digest) values(sha256(convert_to('CODIGO','UTF8')));` em uma conexão administrativa parametrizada. O convite vence em sete dias e é consumido na criação da conta, antes da confirmação do e-mail.
6. Cadastre uma conta profissional, crie o perfil, envie uma mídia de teste e valide aprovação e bloqueio no painel administrativo. Verifique que uma conta cliente não pode ler transações ou alterar funções.

## Publicar na Vercel

1. Faça upload do conteúdo desta pasta para um repositório Git privado (não inclua senhas ou chaves privadas).
2. Importe o repositório na Vercel. Framework Preset: Other. Root Directory: pasta que contém `vercel.json`. Output Directory: `public`. Build Command: vazio.
3. Configure e-mail e URL de produção no Supabase. Faça deploy e teste fluxos de cadastro, verificação, login, recuperação, aprovação, favoritos e upload.

## Funcionalidades

- Catálogo público com busca, categoria, cidade, perfil individual e favoritos.
- Área profissional com edição, status de moderação, foto principal, galeria de imagens e vídeos.
- Administração com receitas, despesas, lucro líquido, clientes habilitados, ativos/inativos, perfis e aprovação.
- Autenticação real por e-mail e senha quando configurada; roles protegidas por RLS.
- Lançamentos financeiros manuais, não conectados a um gateway; lucro calculado por receita menos despesa cadastrada.

## Limitações e checklist antes de produção

- O banco configurado foi testado com contas temporárias. Antes de publicar, valide a entrega dos e-mails, o fluxo de recuperação e o envio de mídia no domínio final.
- Arquivos são armazenados em bucket privado, com leitura autorizada para o dono, administrador ou perfil aprovado e URLs temporárias. Links já emitidos permanecem válidos por até 10 minutos. Implemente limpeza de arquivos órfãos e rotina de retenção antes de produção. O teste de upload pelo navegador da prévia não foi concluído; valide fotos e vídeos no Supabase antes do lançamento.
- Os seis retratos dos perfis fictícios foram gerados para a demonstração. Eles não representam prestadoras reais.
- Visualizações são estimativas, sem deduplicação ou proteção antifraude. Clientes ativos significa contas habilitadas, não usuários online.
- Após revisão de segurança, adicione CSP, monitoramento, limites de requisições, auditoria, termos e política de privacidade revisados.
- Confirme consentimento e direitos autorais de portfólio e proíba conteúdo ilícito/sexual explícito.

## Vitrine

O painel controla o destaque, sem cobrança automática. A página inicial distribui stories da seleção entre as linhas de destaques e depois mostra os cartões comuns. Ambos levam ao mesmo perfil. Sem anúncios reais, três exemplos ilustram cada formato.

Após configurar o portfólio, execute `supabase/voice.sql` para habilitar a apresentação opcional por áudio. A mídia segue a revisão do portfólio.

## Horários e filtros

Aplique `supabase/availability.sql` após `discovery.sql` em projetos novos. O banco atual já recebeu a migração. Em Minha área → Meu cartão, cada profissional define o fuso e, por dia, escolhe entre fechado, 24 horas ou um intervalo, inclusive pela madrugada. A pausa de retorno prevalece sobre a agenda. Perfis sem agenda não aparecem no filtro Disponível agora.

O catálogo soma perfis aprovados que passam pelos filtros e separa os exemplos da contagem. O preço e a duração precisam coincidir na mesma linha da tabela. Stories seguem a cidade e a categoria da busca, sem restrição de preço ou agenda.

## Busca por cidade e categoria

Aplique `supabase/discovery.sql` após `cards.sql` em projetos novos. O banco configurado já recebeu a migração. A busca usa a lista local de municípios e UFs do [IBGE](https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome) em `public/cidades.json`. Em Administração → Profissionais → Cidades em destaque, é possível priorizar municípios nas sugestões. Retirar o destaque mantém a cidade pesquisável.

A pessoa escolhe a aba do anúncio em Meu perfil. Um perfil sem categoria continua visível na busca geral. Selecionar pela segunda vez uma aba ativa limpa a categoria, mantendo a cidade e os outros filtros.

## Cartão da profissional

Em bancos novos, aplique `supabase/cards.sql` após `directory.sql`. O projeto atual já recebeu essa migração. Em Minha área → Meu cartão, a profissional pode definir a ordem e a seleção de fotos, chamada, idade opcional, selo de cidade, local e até dez preços por duração. Fotos exclusivas usam o mesmo armazenamento privado e limite de mídias, sem aparecer no portfólio interno. A equipe revisa o cartão com o perfil. O horário de retorno é salvo separadamente, no horário local do dispositivo, e pode ser atualizado sem mudar a aprovação.

## Administração e moderação

Aplique `supabase/moderation.sql` uma única vez após as migrações anteriores, em transação. O projeto atual já recebeu essa migração. O painel em `#/admin` usa a função da conta autenticada. Receitas e despesas vêm dos lançamentos manuais no financeiro, com data de Brasília. Não há integração com cobranças.

Contas de cliente entram direto. A profissional completa os dados antes da revisão e só aparece no catálogo após aprovação. O bloqueio impede o uso da conta. A suspensão limita o envio de mensagens e termina pelo relógio do banco. Avisos aparecem no site até serem reconhecidos.

A consulta de conversas registra administrador, participantes, data e justificativa. A retirada de uma mensagem substitui seu conteúdo no chat público dos participantes e mantém o original no histórico restrito. A exclusão de conta é lógica, remove o perfil, favoritos, avaliações e progresso, anonimiza o registro da aplicação e impede reativação pelo painel. O registro no Auth, arquivos, mensagens e histórico administrativo são preservados. Defina prazos de retenção e processos de eliminação definitiva antes de operar com dados sensíveis.

## Catálogo e avaliações

Após os scripts de base, aplique `supabase/directory.sql` uma vez em novos projetos. O banco atual já recebeu essa migração. A área administrativa de revisão do perfil permite marcar um vídeo como revisado e publicar ou ocultar comentários. A marca indica revisão humana do vídeo, sem comprovar identidade. O indicador de atividade usa os últimos dois minutos. Cada cliente pode avaliar uma vez por perfil após uma conversa com resposta.

As imagens de exemplo vêm de `public/assets`. Os seis perfis ilustrativos de `samples` são separados das contas reais e os stories de amostra expiram 24 horas após o horário fixado em `created_at`. Para retirar os exemplos do catálogo, remova a inclusão de `samples` em `directory()`.

## Stories e conversas

Na demonstração, use somente dados fictícios. As mensagens e os stories ficam no armazenamento local do navegador e podem ser lidos por quem tiver acesso a ele. Alterne entre as contas de demonstração usando Sair e Entrar.

- No painel profissional, abra Stories e publique uma foto ou vídeo do portfólio aprovado. O story aparece no catálogo e no perfil por 24 horas. Para removê-lo antes, abra o story e toque em Excluir. A expiração oculta o registro sem apagar a mídia original ou excluir a linha no Supabase.
- Entre como cliente, abra o perfil e toque em Conversar. A profissional pode abrir Chat no painel e responder. A caixa de entrada e a conversa aberta consultam novidades a cada quatro segundos. O histórico carrega 50 mensagens por vez.
- Em homologação, confirme com duas contas e um terceiro usuário que somente os participantes conseguem ler a conversa, que a profissional só responde após o primeiro contato e que perfis bloqueados não podem publicar ou receber novas mensagens. Verifique também a expiração e a remoção da mídia do portfólio.
