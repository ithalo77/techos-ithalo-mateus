# Sistema TechOS — Gestão de Ordens de Serviço

- **Estudante:** Ithalo Mateus Santos Bezerra
- **Turma:** Técnico em Desenvolvimento de Sistemas — SENAI Belo Jardim
- **Docente:** Ryan Oliveira

## Arquitetura

O **TechOS** utiliza uma arquitetura cliente-servidor em três camadas:

1. **Frontend:** HTML5, CSS3 e JavaScript modular, com interface responsiva e comunicação assíncrona pela API.
2. **Backend:** Node.js e Express, autenticação JWT, senhas protegidas com bcryptjs e validação das requisições.
3. **Banco de dados:** MySQL, acessado por meio de `mysql2` e configurado em `database/schema.sql`.

![Arquitetura do Sistema TechOS](docs/arquitetura-techos.drawio.png)

## Funcionalidades

- Login de operador com token JWT.
- Cadastro de clientes.
- Cadastro de equipamentos vinculados a clientes.
- Abertura e acompanhamento de ordens de serviço.
- Atualização de status: aberta, em andamento e concluída.
- Indicadores e filtro de ordens por status.

## Configuração e execução local

1. Instale Node.js e MySQL (por exemplo, usando XAMPP).
2. Copie `.env.example` para `.env` na raiz do projeto e configure o acesso ao MySQL e uma chave JWT própria.
3. Execute `database/schema.sql` no MySQL para criar o banco `techos_db), tabelas e registros iniciais de demonstração.
4. Instale as dependências: `npm install`.
5. Execute os testes automatizados: `npm test`.
6. Inicie a aplicação: `npm start`.
7. Acesse [http://localhost:3000](http://localhost:3000).

### Acesso de demonstração

O backend disponibiliza usuários de demonstração para apresentação local:

| Perfil | E-mail | Senha |
|---|---|---|
| Técnico | tecnico@techos.com | TechOS@123 |
| Atendente | atendente@techos.com | TechOS@123 |

Essas credenciais são exclusivas para demonstração acadêmica. Configure autenticação e segredos próprios antes de qualquer uso real.

Para orientações adicionais, consulte `docs/DEPLOY_E_OPERACAO.md`.
